/* ------------------------------------------------------------------ *
 * Films d'introduction des sites clients, par navigateur piloté.
 *
 * Pour chaque site et chaque format, on charge la page d'accueil, on
 * masque bandeaux de consentement et widgets, on laisse la scène se
 * poser, puis on descend lentement et régulièrement : c'est ce
 * défilement qui joue l'intro de ces sites, dont la scène est fixée en
 * haut de l'écran et avance au fil du scroll.
 *
 * Playwright ne sert qu'à produire l'image. Il ne vérifie rien.
 * ------------------------------------------------------------------ */
import { mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

/** Les deux formats demandés : fenêtre d'ordinateur et téléphone. */
export const PROFILES = {
  desktop: { width: 1440, height: 900, isMobile: false },
  mobile: { width: 390, height: 844, isMobile: true },
};

/** Temps laissé à la page avant de commencer à descendre. */
const SETTLE_MS = 2600;
/** Durée du défilement filmé. */
const SCROLL_MS = 5200;
/** Nombre de paliers : au delà, le pas est plus petit qu'un pixel. */
const STEPS = 150;
/** Repos en bas de course, pour finir sur une image stable. */
const TAIL_MS = 900;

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
 * Deuxième passe, par le texte : certaines bannières ne portent ni
 * « cookie » ni « consent » dans leurs classes. On écarte les blocs
 * qui couvrent une large part de l'écran, pour ne pas faire
 * disparaître une scène posée en `position: fixed`.
 */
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
 * Hauteur à parcourir : celle de la section d'introduction quand on
 * sait la reconnaître, sinon trois écrans, ce qui suffit à dérouler
 * une scène fixée en haut.
 */
async function scrollSpan(page) {
  return page
    .evaluate(() => {
      const intro =
        document.querySelector("#hero-intro") ??
        document.querySelector("[data-intro]") ??
        document.querySelector("main > section:first-of-type") ??
        document.querySelector("section");

      const wanted = intro
        ? Math.max(intro.getBoundingClientRect().height, window.innerHeight * 1.6)
        : window.innerHeight * 3;

      const room =
        document.documentElement.scrollHeight - window.innerHeight;
      return Math.max(0, Math.min(wanted, room));
    })
    .catch(() => 0);
}

/**
 * Descente régulière, pilotée depuis la page : un `scrollTo` par
 * palier, cadencé sur l'horloge d'animation du navigateur. Les sites
 * dont le défilement est lissé par une bibliothèque suivent de
 * eux-mêmes.
 */
async function glide(page, span, ms) {
  await page.evaluate(
    async ([span, ms, steps]) => {
      const start = window.scrollY;
      const wait = ms / steps;
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        window.scrollTo(0, start + span * t);
        await new Promise((r) => setTimeout(r, wait));
      }
    },
    [span, ms, STEPS],
  );
}

/**
 * Un film brut par site et par format. Renvoie le chemin du webm de
 * Playwright et le moment, en secondes, où le défilement a commencé :
 * l'encodage part de là, le chargement de la page n'intéresse
 * personne.
 */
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
      .catch(() => {
        /* fonds animés : le réseau ne se tait jamais tout à fait */
      });

    await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
    await sweepOverlays(page);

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

    const span = await scrollSpan(page);
    const from = (Date.now() - born) / 1000;

    await glide(page, span, SCROLL_MS);
    await page.waitForTimeout(TAIL_MS);

    const video = page.video();
    await context.close();
    await browser.close();

    return { ok: true, file: await video.path(), from, span: Math.round(span) };
  } catch (error) {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    return { ok: false, reason: error.message.split("\n")[0] };
  }
}
