/* ------------------------------------------------------------------ *
 * Films des cartes de /demo : capture puis encodage.
 *
 *   npm run demo:capture                 tous les sites, les deux formats
 *   npm run demo:capture -- xl-immo      un seul site
 *   npm run demo:capture -- --only mobile    un seul format
 *
 * Les fichiers servis vont dans public/demo/<slug>/ ; les rushes
 * restent dans un dossier de travail hors du dépôt.
 * ------------------------------------------------------------------ */
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { ROOT, readSites } from "./sites.mjs";
import { PROFILES, record } from "./record.mjs";
import { encode } from "./encode.mjs";

const WORK = resolve(tmpdir(), "visionestate-demo-capture");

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
  const sites = slugs.length
    ? all.filter((site) => slugs.includes(site.slug))
    : all;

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
        const sizes = await encode({
          source: shot.file,
          from: shot.from,
          outDir,
          profile,
        });
        console.log(
          `ok — ${sizes.webm} Ko webm, ${sizes.mp4} Ko mp4, ` +
            `${sizes.poster} Ko aperçu, course ${shot.span} px`,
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
    for (const f of failures) {
      console.log(`  - ${f.slug} ${f.profile} : ${f.reason}`);
    }
    process.exitCode = 1;
  }
}

await main();
