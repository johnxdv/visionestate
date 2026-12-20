/* ------------------------------------------------------------------ *
 * Encodage des films de cartes.
 *
 * Le rush de Playwright est coupé à l'instant où le défilement a
 * commencé, puis monté en aller-retour : la fin redevient le début,
 * donc la boucle ne saute jamais, sans fondu ni raccord à truquer.
 *
 * Deux formats sortent de la même source, WebM d'abord et MP4
 * ensuite : les navigateurs prennent le premier qu'ils savent lire.
 * Une image d'aperçu en WebP accompagne chaque film, pour que la
 * carte ne soit jamais vide avant la première image décodée.
 * ------------------------------------------------------------------ */
import { execFile } from "node:child_process";
import { stat, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);

/** Moitié de la boucle : l'aller-retour double cette durée. */
const HALF_S = 3.1;
const FPS = 24;
const WIDTH = { desktop: 960, mobile: 480 };
const CRF = { desktop: 28, mobile: 30 };
/** VP9 juge la qualité sur une autre échelle que x264. */
const VP9_CRF = { desktop: 36, mobile: 38 };
/** Plafond de poids par fichier servi, en kilo-octets. */
const BUDGET_KB = { desktop: 1200, mobile: 700 };
/** Marches de repli quand un plan chargé dépasse le plafond. */
const STEP = 6;
const TRIES = 3;

function chain(width) {
  return (
    `[0:v]scale=${width}:-2:flags=lanczos,fps=${FPS},setsar=1,split[a][b];` +
    `[b]reverse[r];[a][r]concat=n=2:v=1[v]`
  );
}

async function ffmpeg(args) {
  await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    maxBuffer: 1 << 26,
  });
}

async function kb(file) {
  return Math.round((await stat(file)).size / 1024);
}

/**
 * Un plan très détaillé dépasse parfois le plafond. Plutôt que de
 * livrer un fichier lourd, on redescend d'un cran de qualité et on
 * recommence, trois fois au plus.
 */
async function underBudget(file, budget, build) {
  let size = 0;
  for (let step = 0; step <= TRIES; step += 1) {
    await build(step * STEP);
    size = await kb(file);
    if (size <= budget) break;
  }
  return size;
}

/**
 * Un film source vers ses quatre fichiers servis.
 * `from` est l'instant de départ dans le rush, en secondes.
 */
export async function encode({ source, from, outDir, profile }) {
  const width = WIDTH[profile];
  const base = resolve(outDir, profile);
  const cut = ["-ss", String(from), "-t", String(HALF_S), "-i", source];

  const budget = BUDGET_KB[profile];

  const mp4 = await underBudget(`${base}.mp4`, budget, (extra) =>
    ffmpeg([
      ...cut,
      "-filter_complex",
      chain(width),
      "-map",
      "[v]",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      String(CRF[profile] + extra),
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      `${base}.mp4`,
    ]),
  );

  const webm = await underBudget(`${base}.webm`, budget, (extra) =>
    ffmpeg([
      ...cut,
      "-filter_complex",
      chain(width),
      "-map",
      "[v]",
      "-an",
      "-c:v",
      "libvpx-vp9",
      "-b:v",
      "0",
      "-crf",
      String(VP9_CRF[profile] + extra),
      "-row-mt",
      "1",
      "-cpu-used",
      "4",
      "-pix_fmt",
      "yuv420p",
      `${base}.webm`,
    ]),
  );

  // L'aperçu est la première image du film : la carte à l'arrêt et la
  // carte en lecture montrent la même chose.
  const png = `${base}-poster.png`;
  await ffmpeg([
    "-ss",
    String(from),
    "-i",
    source,
    "-frames:v",
    "1",
    "-vf",
    `scale=${width}:-2:flags=lanczos`,
    png,
  ]);
  await sharp(png).webp({ quality: 72 }).toFile(`${base}-poster.webp`);
  await unlink(png).catch(() => {});

  return { mp4, webm, poster: await kb(`${base}-poster.webp`) };
}
