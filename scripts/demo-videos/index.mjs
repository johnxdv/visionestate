/* ------------------------------------------------------------------ *
 * Boucles de fin d'introduction, pour les cartes de /demo.
 *
 *   npm run demo:videos                tous les sites
 *   npm run demo:videos -- xl-immo     un seul
 *
 * On ne filme rien : on reprend le fichier que le site client joue en
 * boucle à la fin de son introduction, et on le réencode léger. Le
 * dépôt du site n'est ouvert qu'en lecture ; rien n'y est écrit.
 *
 * Sortie dans public/demo/<slug>/ : desktop.mp4, desktop.webm,
 * mobile.mp4, mobile.webm, et leurs images d'attente en WebP.
 * ------------------------------------------------------------------ */
import { execFile } from "node:child_process";
import { access, mkdir, stat, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";
import { SOURCES } from "./sources.mjs";

const run = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const WIDTH = { desktop: 960, mobile: 480 };
const CRF = { desktop: 28, mobile: 28 };
/** VP9 juge la qualité sur une autre échelle que x264. */
const VP9_CRF = { desktop: 36, mobile: 36 };
/** Plafond par fichier servi, en kilo-octets. */
const BUDGET_KB = { desktop: 1200, mobile: 700 };
/** Marches de repli, puis coupe, si le plafond résiste. */
const STEP = 5;
const TRIES = 4;
/** Longueur de la coupe de dernier recours, en secondes. */
const TRIM_S = 4;
const FPS = 24;
/** Format de l'écran du téléphone. */
const PORTRAIT = 9 / 19.5;

async function ffmpeg(args) {
  await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    maxBuffer: 1 << 26,
  });
}

async function kb(file) {
  return Math.round((await stat(file)).size / 1024);
}

async function shape(file) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    file,
  ]);
  const [width, height] = stdout.trim().split(",").map(Number);
  return { width, height };
}

async function duration(file) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=nw=1:nk=1",
    file,
  ]);
  return Number.parseFloat(stdout.trim()) || 0;
}

/**
 * Chaîne de filtres. En portrait sans vidéo dédiée, on taille la
 * colonne centrale de l'image, ce que le site lui-même affiche sur un
 * téléphone, plutôt que de laisser des bandes noires.
 */
function chain(profile, crop) {
  const width = WIDTH[profile];
  const cut = crop ? `crop='min(iw,ih*${PORTRAIT})':ih,` : "";
  return `${cut}scale=${width}:-2:flags=lanczos,fps=${FPS},setsar=1`;
}

/**
 * Une boucle trop lourde descend d'un cran de qualité, quatre fois au
 * plus. Si le plafond résiste encore, on la raccourcit en
 * aller-retour : la fin redevient le début, donc la boucle ne saute
 * pas davantage qu'avant la coupe.
 */
async function fit(file, budget, build) {
  let size = 0;
  for (let step = 0; step <= TRIES; step += 1) {
    await build(step * STEP, false);
    size = await kb(file);
    if (size <= budget) return { size, trimmed: false };
  }
  await build(TRIES * STEP, true);
  return { size: await kb(file), trimmed: true };
}

function boomerang(filters) {
  return `[0:v]${filters},split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]`;
}

async function encodeOne({ source, outDir, profile, crop }) {
  const base = resolve(outDir, profile);
  const budget = BUDGET_KB[profile];

  const shape = (trim) =>
    trim
      ? ["-t", String(TRIM_S / 2), "-i", source, "-filter_complex", boomerang(chain(profile, crop)), "-map", "[v]"]
      : ["-i", source, "-vf", chain(profile, crop)];

  const mp4 = await fit(`${base}.mp4`, budget, (extra, trim) =>
    ffmpeg([
      ...shape(trim),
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

  const webm = await fit(`${base}.webm`, budget, (extra, trim) =>
    ffmpeg([
      ...shape(trim),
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

  // L'image d'attente est la première image de la boucle : la carte à
  // l'arrêt et la carte en lecture montrent la même chose.
  const png = `${base}-poster.png`;
  await ffmpeg(["-i", `${base}.mp4`, "-frames:v", "1", png]);
  await sharp(png).webp({ quality: 74 }).toFile(`${base}-poster.webp`);
  await unlink(png).catch(() => {});

  return {
    mp4: mp4.size,
    webm: webm.size,
    trimmed: mp4.trimmed || webm.trimmed,
    poster: await kb(`${base}-poster.webp`),
    seconds: Math.round((await duration(`${base}.mp4`)) * 10) / 10,
  };
}

async function main() {
  const wanted = process.argv.slice(2);
  const slugs = wanted.length ? wanted : Object.keys(SOURCES);
  const missing = [];

  for (const slug of slugs) {
    const source = SOURCES[slug];
    if (!source) {
      console.error(`Site inconnu : ${slug}. Ajoutez-le dans sources.mjs.`);
      process.exitCode = 1;
      continue;
    }

    const outDir = resolve(ROOT, "public/demo", slug);
    await mkdir(outDir, { recursive: true });

    for (const profile of ["desktop", "mobile"]) {
      const file = source[profile] ?? source.desktop;
      process.stdout.write(`→ ${slug} ${profile} … `);

      try {
        await access(file);
      } catch {
        console.log("ÉCHEC — fichier introuvable");
        missing.push({ slug, profile });
        continue;
      }

      // Le recadrage ne dépend pas de la liste mais de l'image : toute
      // source qui n'est pas déjà en portrait est taillée sur sa
      // colonne centrale, sinon l'écran du téléphone ne recevrait
      // qu'une bande étirée.
      const size = await shape(file);
      const crop = profile === "mobile" && size.width / size.height > 0.75;

      try {
        const out = await encodeOne({ source: file, outDir, profile, crop });
        console.log(
          `ok — ${out.webm} Ko webm, ${out.mp4} Ko mp4, ${out.poster} Ko aperçu, ` +
            `${out.seconds} s${crop ? ", recadrée en portrait" : ""}` +
            `${out.trimmed ? ", raccourcie" : ""}`,
        );
      } catch (error) {
        console.log(`ÉCHEC — ${error.message.split("\n")[0]}`);
        missing.push({ slug, profile });
      }
    }
  }

  if (missing.length) {
    console.log("\nSans boucle, à laisser en capture fixe :");
    for (const m of missing) console.log(`  - ${m.slug} ${m.profile}`);
    process.exitCode = 1;
  }
}

await main();
