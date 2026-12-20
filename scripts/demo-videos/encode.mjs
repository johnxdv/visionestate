/* ------------------------------------------------------------------ *
 * Encodage des films de cartes.
 *
 * Le rush est coupé à l'instant où le hero complet était en place :
 * le film s'ouvre donc directement sur l'écran voulu, texte compris.
 * Il est ensuite monté en aller-retour, la fin redevenant le début,
 * donc la boucle ne saute jamais, sans fondu à truquer.
 * ------------------------------------------------------------------ */
import { execFile } from "node:child_process";
import { stat, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);

/** Moitié de la boucle : l'aller-retour double cette durée. */
const HALF_S = 3.5;
const FPS = 25;
const WIDTH = { desktop: 1280, mobile: 480 };
const CRF = { desktop: 27, mobile: 27 };
/** VP9 juge la qualité sur une autre échelle que x264. */
const VP9_CRF = { desktop: 35, mobile: 35 };
/** Plafond par fichier servi, en kilo-octets. */
const BUDGET_KB = { desktop: 1500, mobile: 800 };
const STEP = 5;
const TRIES = 4;

async function ffmpeg(args) {
  await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    maxBuffer: 1 << 26,
  });
}

async function kb(file) {
  return Math.round((await stat(file)).size / 1024);
}

function chain(width) {
  return (
    `[0:v]scale=${width}:-2:flags=lanczos,fps=${FPS},setsar=1,split[a][b];` +
    `[b]reverse[r];[a][r]concat=n=2:v=1[v]`
  );
}

/** Trop lourd : on redescend d'un cran de qualité, quatre fois au plus. */
async function fit(file, budget, build) {
  let size = 0;
  for (let step = 0; step <= TRIES; step += 1) {
    await build(step * STEP);
    size = await kb(file);
    if (size <= budget) break;
  }
  return size;
}

export async function encode({ source, from, outDir, profile }) {
  const width = WIDTH[profile];
  const base = resolve(outDir, profile);
  const budget = BUDGET_KB[profile];
  const cut = ["-ss", String(from), "-t", String(HALF_S), "-i", source];

  const mp4 = await fit(`${base}.mp4`, budget, (extra) =>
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

  const webm = await fit(`${base}.webm`, budget, (extra) =>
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

  // L'image d'attente est la première image du film, donc déjà le
  // hero complet : la carte à l'arrêt montre ce que montre la carte
  // en lecture.
  const png = `${base}-poster.png`;
  await ffmpeg(["-i", `${base}.mp4`, "-frames:v", "1", png]);
  await sharp(png).webp({ quality: 74 }).toFile(`${base}-poster.webp`);
  await unlink(png).catch(() => {});

  return { mp4, webm, poster: await kb(`${base}-poster.webp`) };
}
