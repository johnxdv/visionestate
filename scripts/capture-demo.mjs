/* ------------------------------------------------------------------ *
 * Captures des sites affichés sur /demo.
 *
 *   node scripts/capture-demo.mjs            tous les sites
 *   node scripts/capture-demo.mjs ami xl-immo   seulement ceux-là
 *
 * Pour chaque site : on charge la page d'accueil, on passe l'intro
 * animée si elle en a une, on masque bandeaux cookies et widgets, on
 * laisse le hero finir de s'animer, puis on photographie la partie
 * visible (1440x900, pas la page entière) et on écrit un WebP de
 * 1600 px de large dans public/demo.
 *
 * Le script refuse d'écrire une capture inexploitable — page de
 * connexion Vercel, 404, écran vide ou noir. Dans ce cas il le dit, ne
 * touche pas au fichier existant, et c'est à l'appelant de passer le
 * site à `visible: false` dans src/data/demo-sites.ts.
 * ------------------------------------------------------------------ */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = resolve(ROOT, "public/demo");

const VIEWPORT = { width: 1440, height: 900 };
/** Rendu en densité 2 puis réduit à 1600 px : le texte reste net. */
const SCALE = 2;
const OUT_WIDTH = 1600;
const WEBP_QUALITY = 80;
const TARGET_MAX_BYTES = 250 * 1024;

/** Laisse au hero le temps de finir son animation d'entrée. */
const SETTLE_MS = 2500;

/* -- Lecture de la liste de sites ---------------------------------- *
 * demo-sites.ts est du TypeScript que Node ne sait pas charger. On n'y
 * lit que des littéraux : les extraire au regex évite d'ajouter une
 * étape de compilation au script.
 * ------------------------------------------------------------------ */
async function readSites() {
  const source = await import("node:fs/promises").then((fs) =>
    fs.readFile(resolve(ROOT, "src/data/demo-sites.ts"), "utf8"),
  );

  const sites = [];
  // Chaque entrée va de `slug:` au `slug:` suivant — on y cherche
  // ensuite `url` et l'éventuel `captureUrl`, dans n'importe quel ordre.
  const blocks = source.split(/\n\s*\{\s*\n(?=\s*slug:)/).slice(1);
  for (const block of blocks) {
    const slug = block.match(/slug:\s*"([^"]+)"/)?.[1];
    const url = block.match(/\n\s*url:\s*"([^"]+)"/)?.[1];
    const captureUrl = block.match(/captureUrl:\s*"([^"]+)"/)?.[1];
    if (slug && url) sites.push({ slug, url, captureUrl: captureUrl ?? url });
  }
  return sites;
}

/* -- Intro animée --------------------------------------------------- *
 * Plusieurs sites ouvrent sur une séquence qu'on peut passer. Le
 * libellé varie, on tente les formulations connues puis on retombe sur
 * un balayage des boutons dont le texte parle d'intro.
 * ------------------------------------------------------------------ */
const SKIP_LABELS = [
  /passer l.(introduction|intro|animation)/i,
  /passer cette (introduction|intro|animation)/i,
  /skip (intro|animation|the intro)/i,
  /^\s*skip\s*$/i,
  /^\s*ignorer\s*$/i,
  /^\s*entrer\s*$/i,
];

/**
 * Garde-fou : un `/passer/` nu attrapait « Passer en mode nuit » chez
 * IMMOVIA et photographiait le site dans un état que le visiteur ne
 * voit pas. Ces libellés ne sont jamais un saut d'intro.
 */
const NEVER_SKIP = /mode (nuit|sombre|jour|clair)|dark mode|light mode|langue|language|cookie/i;

async function skipIntro(page) {
  const clickable = await page
    .locator('button, a[role="button"], [class*="skip" i], [id*="skip" i]')
    .all()
    .catch(() => []);

  for (const el of clickable) {
    let label = "";
    try {
      if (!(await el.isVisible())) continue;
      label = ((await el.textContent()) ?? "").trim();
      const aria = (await el.getAttribute("aria-label")) ?? "";
      label = `${label} ${aria}`.trim();
    } catch {
      continue;
    }
    if (!label) continue;
    if (NEVER_SKIP.test(label)) continue;
    if (!SKIP_LABELS.some((re) => re.test(label))) continue;

    try {
      await el.click({ timeout: 2500 });
      return label;
    } catch {
      /* bouton recouvert ou déjà parti : on continue */
    }
  }
  return null;
}

/* -- Nettoyage de l'écran ------------------------------------------- *
 * Bandeaux cookies, chats et autres surcouches : masqués en CSS plutôt
 * que fermés au clic, qui déclencherait des animations de sortie.
 * ------------------------------------------------------------------ */
const HIDE_CSS = `
  [id*="cookie" i], [class*="cookie" i],
  [id*="consent" i], [class*="consent" i],
  [id*="gdpr" i], [class*="gdpr" i],
  [aria-label*="cookie" i],
  #axeptio_overlay, #tarteaucitronRoot, #didomi-host, #onetrust-consent-sdk,
  [id*="crisp" i], [class*="crisp" i],
  [id*="intercom" i], [class*="intercom" i],
  [id*="tawk" i], [class*="tawk" i],
  [class*="chat-widget" i], [id*="chat-widget" i] {
    display: none !important;
  }
`;

/**
 * Deuxième passe, par le texte : la bannière de consentement d'ami ne
 * porte ni « cookie » ni « consent » dans ses classes. On balaie donc
 * les éléments fixés ou collants dont le texte visible parle de
 * consentement, en écartant ceux qui couvrent une large part de
 * l'écran — un hero en `position: fixed` ne doit pas disparaître.
 */
async function sweepOverlays(page) {
  return page
    .evaluate(() => {
      const WORDS =
        /\b(cookies?|traceurs?|consentement|accepter|refuser|tout accepter|accept all|decline|rgpd|gdpr)\b/i;
      const area = window.innerWidth * window.innerHeight;
      const hidden = [];

      for (const el of document.body.querySelectorAll("*")) {
        const style = getComputedStyle(el);
        if (style.position !== "fixed" && style.position !== "sticky") continue;
        if (style.display === "none" || style.visibility === "hidden") continue;

        const box = el.getBoundingClientRect();
        if (box.width < 40 || box.height < 30) continue;
        if (box.width * box.height > area * 0.45) continue;

        const text = (el.innerText || "").trim();
        if (text.length > 600 || !WORDS.test(text)) continue;

        el.style.setProperty("display", "none", "important");
        hidden.push(text.replace(/\s+/g, " ").slice(0, 48));
      }
      return hidden;
    })
    .catch(() => []);
}

/* -- Contrôle de la capture ----------------------------------------- *
 * Une capture est rejetée si la page n'est pas le site attendu, ou si
 * l'image est quasi unie : page blanche, écran noir, hero qui n'a pas
 * fini de charger.
 * ------------------------------------------------------------------ */
const REJECT_TEXT = [
  /log in to vercel/i,
  /continue with github/i,
  /this page could not be found/i,
  /404[^0-9]{0,12}(not found|page)/i,
  /deployment not found/i,
  /application error/i,
];

async function pageLooksBroken(page) {
  const url = page.url();
  if (/vercel\.com\/(login|sso)/i.test(url)) return "redirigé vers la connexion Vercel";

  const status = page.__lastStatus;
  if (status && status >= 400) return `réponse HTTP ${status}`;

  // `innerText` et non `textContent` : le bundle de Carré Dubouchage
  // embarque un gabarit 404 masqué, que le visiteur ne voit jamais.
  // Juger sur le texte réellement affiché évite ce faux positif.
  const body =
    (await page
      .evaluate(() => document.body.innerText)
      .catch(() => "")) ?? "";
  for (const re of REJECT_TEXT) {
    if (re.test(body)) return `page d’erreur ou de connexion (« ${re.source} »)`;
  }
  if (body.trim().length < 40) return "page sans contenu textuel";
  return null;
}

/** Écart-type des canaux : près de zéro, l'image est unie. */
async function imageLooksBlank(buffer) {
  const { channels } = await sharp(buffer).stats();
  const spread = Math.max(...channels.map((c) => c.stdev));
  const mean = channels.reduce((sum, c) => sum + c.mean, 0) / channels.length;
  if (spread < 6) {
    return `image quasi unie (écart-type ${spread.toFixed(1)}, luminance ${mean.toFixed(0)})`;
  }
  return null;
}

/* -- Encodage ------------------------------------------------------- */
async function toWebp(png) {
  let quality = WEBP_QUALITY;
  let out = await sharp(png)
    .resize({ width: OUT_WIDTH, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  // Un hero photographique dépasse parfois la cible : on redescend par
  // paliers plutôt que de livrer une image lourde.
  while (out.byteLength > TARGET_MAX_BYTES && quality > 55) {
    quality -= 8;
    out = await sharp(png)
      .resize({ width: OUT_WIDTH, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }
  return { out, quality };
}

/* -- Un site -------------------------------------------------------- */
async function captureSite(context, site) {
  const page = await context.newPage();
  page.on("response", (res) => {
    if (res.url() === page.url() || res.request().isNavigationRequest()) {
      page.__lastStatus = res.status();
    }
  });

  try {
    await page.goto(site.captureUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page
      .waitForLoadState("networkidle", { timeout: 30_000 })
      .catch(() => {
        /* fonds animés et sondages : le réseau ne se tait jamais */
      });

    const skipped = await skipIntro(page);
    await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
    const swept = await sweepOverlays(page);

    // Carré Dubouchage redirige vers /fr et ouvre sur une vidéo : on
    // attend qu'une image de fond soit réellement peinte.
    await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll("img")].some(
            (img) => img.complete && img.naturalWidth > 300,
          ) ||
          [...document.querySelectorAll("video")].some((v) => v.readyState >= 2),
        { timeout: 12_000 },
      )
      .catch(() => {});

    await page.waitForTimeout(SETTLE_MS);

    const broken = await pageLooksBroken(page);
    if (broken) return { ok: false, reason: broken, skipped, swept };

    const png = await page.screenshot({ type: "png" });
    const blank = await imageLooksBlank(png);
    if (blank) return { ok: false, reason: blank, skipped, swept };

    const { out, quality } = await toWebp(png);
    await writeFile(resolve(OUT_DIR, `${site.slug}.webp`), out);

    return {
      ok: true,
      skipped,
      swept,
      quality,
      kb: Math.round(out.byteLength / 1024),
      finalUrl: page.url(),
    };
  } catch (error) {
    return { ok: false, reason: error.message.split("\n")[0] };
  } finally {
    await page.close().catch(() => {});
  }
}

/* -- Entrée --------------------------------------------------------- */
async function main() {
  const only = process.argv.slice(2);
  const all = await readSites();
  const sites = only.length ? all.filter((s) => only.includes(s.slug)) : all;

  if (!sites.length) {
    console.error("Aucun site à capturer.");
    process.exit(1);
  }

  await mkdir(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    // Certains hébergeurs servent une page dégradée aux navigateurs
    // sans identité : on se présente comme un Chrome de bureau.
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });

  const failures = [];

  for (const site of sites) {
    process.stdout.write(`→ ${site.slug} … `);
    const result = await captureSite(context, site);

    if (result.ok) {
      const notes = [
        `${result.kb} Ko`,
        `q${result.quality}`,
        result.skipped ? `intro passée (« ${result.skipped} »)` : null,
        result.swept?.length
          ? `${result.swept.length} surcouche(s) masquée(s)`
          : null,
      ].filter(Boolean);
      console.log(`ok — ${notes.join(", ")}`);
    } else {
      console.log(`ÉCHEC — ${result.reason}`);
      failures.push({ slug: site.slug, reason: result.reason });
    }
  }

  await browser.close();

  console.log("\n--- Bilan ---");
  console.log(`${sites.length - failures.length}/${sites.length} capturés.`);
  if (failures.length) {
    console.log("À passer en visible: false dans src/data/demo-sites.ts :");
    for (const f of failures) console.log(`  - ${f.slug} : ${f.reason}`);
    process.exitCode = 1;
  }
}

await main();
