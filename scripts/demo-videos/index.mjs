/* ------------------------------------------------------------------ *
 * Films des cartes de /demo : le hero complet de chaque site, tel
 * qu'il se présente une fois l'introduction défilée jusqu'au bout.
 *
 *   npm run demo:videos                   tous les sites
 *   npm run demo:videos -- xl-immo        un seul
 *   npm run demo:videos -- --only mobile  un seul format
 *
 * Sortie dans public/demo/<slug>/ : desktop.mp4, desktop.webm,
 * mobile.mp4, mobile.webm, et leurs images d'attente en WebP.
 *
 * Pour ajouter un client : il suffit qu'il soit dans
 * src/data/demo-sites.ts, la liste est lue ici.
 * ------------------------------------------------------------------ */
import { mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROFILES, record } from "./record.mjs";
import { encode } from "./encode.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const WORK = resolve(tmpdir(), "visionestate-demo-videos");

/**
 * src/data/demo-sites.ts est du TypeScript que Node ne sait pas
 * charger. On n'y lit que des littéraux : les extraire au regex évite
 * d'ajouter une étape de compilation à un outil de développement.
 */
async function readSites() {
  const source = await readFile(resolve(ROOT, "src/data/demo-sites.ts"), "utf8");
  const sites = [];
  for (const block of source.split(/\n\s*\{\s*\n(?=\s*slug:)/).slice(1)) {
    const slug = block.match(/slug:\s*"([^"]+)"/)?.[1];
    const url = block.match(/\n\s*url:\s*"([^"]+)"/)?.[1];
    const captureUrl = block.match(/captureUrl:\s*"([^"]+)"/)?.[1];
    if (slug && url && !/visible:\s*false/.test(block)) {
      sites.push({ slug, url, captureUrl: captureUrl ?? url });
    }
  }
  return sites;
}

async function main() {
  const args = process.argv.slice(2);
  const only = [];
  const slugs = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--only") {
      only.push(args[i + 1]);
      i += 1;
    } else {
      slugs.push(args[i]);
    }
  }

  const profiles = only.length ? only : Object.keys(PROFILES);
  for (const profile of profiles) {
    if (!PROFILES[profile]) {
      console.error(`Format inconnu : ${profile}`);
      process.exit(1);
    }
  }

  const all = await readSites();
  const sites = slugs.length ? all.filter((s) => slugs.includes(s.slug)) : all;
  if (!sites.length) {
    console.error("Aucun site à filmer.");
    process.exit(1);
  }

  await mkdir(WORK, { recursive: true });
  const failures = [];

  for (const site of sites) {
    const outDir = resolve(ROOT, "public/demo", site.slug);
    await mkdir(outDir, { recursive: true });

    for (const profile of profiles) {
      process.stdout.write(`→ ${site.slug} ${profile} … `);
      const shot = await record(site, profile, WORK);
      if (!shot.ok) {
        console.log(`ÉCHEC — ${shot.reason}`);
        failures.push({ slug: site.slug, profile, reason: shot.reason });
        continue;
      }

      try {
        const out = await encode({
          source: shot.file,
          from: shot.from,
          outDir,
          profile,
        });
        console.log(
          `ok — ${out.webm} Ko webm, ${out.mp4} Ko mp4, ${out.poster} Ko aperçu` +
            `${shot.playing ? "" : ", boucle non détectée"}`,
        );
      } catch (error) {
        const reason = error.message.split("\n")[0];
        console.log(`ÉCHEC encodage — ${reason}`);
        failures.push({ slug: site.slug, profile, reason });
      }
    }
  }

  await rm(WORK, { recursive: true, force: true });

  console.log("\n--- Bilan ---");
  const total = sites.length * profiles.length;
  console.log(`${total - failures.length}/${total} films produits.`);
  if (failures.length) {
    console.log("Restés sans film :");
    for (const f of failures) console.log(`  - ${f.slug} ${f.profile} : ${f.reason}`);
    process.exitCode = 1;
  }
}

await main();
