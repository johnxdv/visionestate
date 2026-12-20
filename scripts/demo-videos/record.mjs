/* ------------------------------------------------------------------ *
 * Le hero complet de chaque site, tel qu'on le voit une fois
 * l'introduction défilée jusqu'au bout.
 *
 * La vidéo seule ne suffit pas : ce qui fait la page, c'est la boucle
 * de fin avec tout ce qui se pose dessus, le menu, le logo,
 * l'accroche et les boutons. On amène donc la page à cet état en
 * défilant comme un visiteur, à la molette, puis on tient la pose et
 * on filme.
 *
 * Tout ce qui précède est coupé à l'encodage : le film commence
 * directement sur le hero complet.
 * ------------------------------------------------------------------ */
import { mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

export const PROFILES = {
  desktop: { width: 1440, height: 900, isMobile: false },
  mobile: { width: 390, height: 844, isMobile: true },
};

/** Temps laissé à la page avant de commencer à descendre. */
const SETTLE_MS = 2400;
/** Descente : paliers de molette, assez lents pour un défilement lissé. */
const WHEEL_STEPS = 46;
const WHEEL_WAIT_MS = 85;
/** Repos après la descente, le temps que la boucle parte et que le texte se pose. */
const HOLD_MS = 2600;
/** Longueur filmée une fois la pose tenue. */
const SHOT_MS = 7400;

/**
 * Bandeaux de consentement, bulles d'outils, indicateurs de
 * développement, curseur : rien de tout cela n'appartient au site.
 */
const HIDE_CSS = `
  [id*="cookie" i], [class*="cookie" i],
  [id*="consent" i], [class*="consent" i],
  [id*="gdpr" i], [class*="gdpr" i],
  [aria-label*="cookie" i],
  #axeptio_overlay, #tarteaucitronRoot, #didomi-host, #onetrust-consent-sdk,
  [id*="crisp" i], [class*="crisp" i],
  [id*="intercom" i], [class*="intercom" i],
  [id*="tawk" i], [class*="tawk" i],
  [class*="chat-widget" i], [id*="chat-widget" i],
  vercel-live-feedback, [data-vercel-toolbar], #vercel-toolbar,
  [class*="vercel-toolbar" i], [id*="__next-build-watcher"],
  [data-nextjs-toast], nextjs-portal {
    display: none !important;
  }
  *, *::before, *::after { cursor: none !important; }
`;

async function sweepOverlays(page) {
  return page
    .evaluate(() => {
      const WORDS =
        /\b(cookies?|traceurs?|consentement|accepter|refuser|tout accepter|accept all|decline|rgpd|gdpr)\b/i;
      const area = window.innerWidth * window.innerHeight;
      let hidden = 0;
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
        hidden += 1;
      }
      return hidden;
    })
    .catch(() => 0);
}

/**
 * Position de défilement où la scène fixée est à sa dernière image.
 *
 * Ce n'est pas le bas de la section d'introduction : une scène
 * `sticky` reste collée tant que le bas de sa section n'a pas
 * rejoint le bas de l'écran. Ce point précis, et non un pixel de
 * plus, est celui où la séquence atteint sa fin, où la boucle prend
 * le relais, et où le menu et l'accroche sont revenus.
 *
 * Les sites dont l'accueil n'est pas une séquence défilée rendent
 * zéro : leur hero est déjà à l'écran au chargement.
 */
async function introTarget(page) {
  return page
    .evaluate(() => {
      const intro =
        document.querySelector("#hero-intro") ??
        document.querySelector("[data-intro]") ??
        document.querySelector("main > section:first-of-type") ??
        document.querySelector("section");
      if (!intro) return 0;

      const box = intro.getBoundingClientRect();
      const bottom = box.top + window.scrollY + intro.offsetHeight;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      // Huit pixels en deçà : on reste à l'intérieur de la fixation.
      const target = bottom - window.innerHeight - 8;
      return Math.max(0, Math.min(target, room));
    })
    .catch(() => 0);
}

/**
 * La molette, et non `scrollTo` : les sites au défilement lissé
 * écoutent la molette et animent eux-mêmes la position. Un saut
 * direct les laisserait en arrière, ou passerait leur séquence sans
 * la jouer.
 */
async function wheelTo(page, target) {
  const from = await page.evaluate(() => window.scrollY);
  const span = target - from;
  if (span <= 0) return;
  const step = Math.ceil(span / WHEEL_STEPS);
  for (let i = 0; i < WHEEL_STEPS; i += 1) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(WHEEL_WAIT_MS);
  }
}

/**
 * La boucle de fin tourne-t-elle ? Une vidéo en lecture, assez
 * grande pour être le fond du hero, est le signe que la séquence est
 * terminée. Certains sites finissent sur une image fixe : on
 * n'attend alors pas indéfiniment.
 */
async function loopRunning(page) {
  return page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("video")].some(
          (v) =>
            !v.paused &&
            v.readyState >= 3 &&
            v.getBoundingClientRect().width > window.innerWidth * 0.5,
        ),
      { timeout: 9000 },
    )
    .then(() => true)
    .catch(() => false);
}

export async function record(site, profileName, outDir) {
  const profile = PROFILES[profileName];
  const dir = resolve(outDir, `${site.slug}-${profileName}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
    isMobile: profile.isMobile,
    hasTouch: profile.isMobile,
    deviceScaleFactor: 1,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    reducedMotion: "no-preference",
    recordVideo: {
      dir,
      size: { width: profile.width, height: profile.height },
    },
    userAgent: profile.isMobile
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 " +
        "(KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1"
      : "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();
  const born = Date.now();

  try {
    await page.goto(site.captureUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page
      .waitForLoadState("networkidle", { timeout: 25_000 })
      .catch(() => {});

    await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
    await sweepOverlays(page);
    await page.waitForTimeout(SETTLE_MS);

    // La molette doit partir d'un point de la page, sinon certains
    // sites ne la reçoivent pas.
    await page.mouse.move(profile.width / 2, profile.height / 2);

    await wheelTo(page, await introTarget(page));

    // Deuxième passe : un défilement lissé arrive après la dernière
    // impulsion, et quelques sites rallongent leur section en cours
    // de route. La cible est donc relue, puis rejointe.
    await page.waitForTimeout(600);
    await wheelTo(page, await introTarget(page));

    const playing = await loopRunning(page);
    await page.waitForTimeout(HOLD_MS);

    // Le film commence ici : tout ce qui précède sera coupé.
    const from = (Date.now() - born) / 1000;
    await page.waitForTimeout(SHOT_MS);

    const video = page.video();
    await context.close();
    await browser.close();

    return { ok: true, file: await video.path(), from, playing };
  } catch (error) {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    return { ok: false, reason: error.message.split("\n")[0] };
  }
}
