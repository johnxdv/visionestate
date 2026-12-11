/* ------------------------------------------------------------------ *
 * Séquence d'images de l'intro de /demo.
 *
 *   node scripts/demo-intro-frames.mjs
 *
 * La source est en HEVC : aucun navigateur ne la lit de façon fiable,
 * et scruber une <video> à la molette saccade. On la découpe donc en
 * images que le canvas dessine une par une, comme le héro de XL Immo.
 *
 * Sortie : public/demo-intro/frame-001.webp … frame-NNN.webp, à
 * 12 images par seconde, suivies de la toute dernière image de la
 * vidéo — le plan blanc au V doit fermer la séquence exactement.
 *
 * ffmpeg décode, recadre et échantillonne ; sharp encode en WebP.
 * Le ffmpeg de Homebrew est livré sans libwebp (il a le conteneur,
 * pas l'encodeur), et sharp est déjà là pour les captures de /demo.
 * Faire porter l'encodage à sharp a un second avantage : baisser la
 * qualité d'un palier ne relance pas le décodage de la vidéo.
 *
 * La source vit dans hero-source/, qui n'est ni versionné ni servi.
 * ------------------------------------------------------------------ */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const run = promisify(execFile);

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = resolve(ROOT, "hero-source/scrolll.mov");
const OUT_DIR = resolve(ROOT, "public/demo-intro");
const TMP_DIR = resolve(ROOT, "node_modules/.cache/demo-intro-frames");

const FPS = 12;
/**
 * Retire le liseré sombre d'écran qui subsiste en fin de plan.
 *
 * Le cadre de l'ordinateur termine sur un zoom : la largeur du liseré
 * change d'une image à l'autre sur la dernière demi-seconde (39 px à
 * droite à 7,6 s, 3 px à 7,9 s). Aucun recadrage fixe ne les nettoie
 * toutes sans amputer les 97 images de 6 % de leur largeur.
 *
 * La valeur est donc mesurée sur l'image finale au V — celle qu'on
 * tient le plus longtemps à l'écran, de p=0,80 à p=0,86 : son contenu
 * commence à x=19 et finit à x=1268. Deux ou trois images de
 * transition gardent quelques pixels sombres, le temps d'un seizième
 * de seconde.
 */
const CROP = "crop=1250:720:19:0";
const START_QUALITY = 78;
const QUALITY_STEP = 6;
const MIN_QUALITY = 40;
const MAX_TOTAL_BYTES = 4.5 * 1024 * 1024;

/** ffmpeg du système, sinon le binaire de ffmpeg-static. */
async function resolveFfmpeg() {
  try {
    await run("ffmpeg", ["-version"]);
    return "ffmpeg";
  } catch {
    const mod = await import("ffmpeg-static").catch(() => null);
    const bin = mod?.default;
    if (!bin) {
      throw new Error(
        "ffmpeg introuvable. Installez-le (brew install ffmpeg) ou " +
          "ajoutez ffmpeg-static en devDependency.",
      );
    }
    return bin;
  }
}

/** Décodage, recadrage et échantillonnage à 12 i/s, en PNG. */
async function decodeFrames(ffmpeg) {
  await rm(TMP_DIR, { recursive: true, force: true });
  await mkdir(TMP_DIR, { recursive: true });

  await run(ffmpeg, [
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    SOURCE,
    "-an",
    "-vf",
    `${CROP},fps=${FPS}`,
    join(TMP_DIR, "s-%03d.png"),
  ]);

  // `fps=12` échantillonne sur une grille régulière et laisse tomber
  // ce qui suit le dernier pas : sans cette passe, rien ne garantit
  // que le plan final au V soit la dernière image rendue.
  await run(ffmpeg, [
    "-hide_banner",
    "-loglevel",
    "error",
    "-sseof",
    "-0.2",
    "-i",
    SOURCE,
    "-an",
    "-vf",
    CROP,
    "-update",
    "1",
    "-frames:v",
    "1",
    join(TMP_DIR, "zz-last.png"),
  ]);

  const sampled = (await readdir(TMP_DIR))
    .filter((f) => f.startsWith("s-"))
    .sort();

  return [...sampled, "zz-last.png"];
}

/** Encodage WebP de la séquence entière, à une qualité donnée. */
async function encodeAt(frames, quality) {
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });

  let total = 0;
  for (const [index, file] of frames.entries()) {
    const out = await sharp(join(TMP_DIR, file))
      .webp({ quality, effort: 5 })
      .toBuffer();

    const name = `frame-${String(index + 1).padStart(3, "0")}.webp`;
    await writeFile(join(OUT_DIR, name), out);
    total += out.byteLength;
  }
  return total;
}

async function main() {
  if (!existsSync(SOURCE)) {
    console.error(`Source absente : ${SOURCE}`);
    process.exit(1);
  }

  const ffmpeg = await resolveFfmpeg();
  const frames = await decodeFrames(ffmpeg);

  let quality = START_QUALITY;
  for (;;) {
    const total = await encodeAt(frames, quality);
    const mb = (total / 1024 / 1024).toFixed(2);
    console.log(`q${quality} — ${frames.length} images, ${mb} Mo`);

    if (total <= MAX_TOTAL_BYTES || quality - QUALITY_STEP < MIN_QUALITY) {
      if (total > MAX_TOTAL_BYTES) {
        console.warn(
          `Toujours au-dessus de 4,5 Mo à la qualité plancher (q${quality}).`,
        );
      }
      await rm(TMP_DIR, { recursive: true, force: true });
      const last = `frame-${String(frames.length).padStart(3, "0")}.webp`;
      console.log(
        `\npublic/demo-intro : ${frames.length} images, ${mb} Mo, q${quality}.`,
      );
      console.log(`Dernière image (plan au V) : ${last}`);
      return;
    }

    quality -= QUALITY_STEP;
  }
}

await main();
