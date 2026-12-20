/* ------------------------------------------------------------------ *
 * Liste des sites à filmer, lue dans la source unique de la page.
 *
 * src/data/demo-sites.ts est du TypeScript que Node ne sait pas
 * charger. On n'y lit que des littéraux : les extraire au regex évite
 * d'ajouter une étape de compilation à un script d'outillage.
 * ------------------------------------------------------------------ */
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export async function readSites() {
  const source = await readFile(
    resolve(ROOT, "src/data/demo-sites.ts"),
    "utf8",
  );

  const sites = [];
  const blocks = source.split(/\n\s*\{\s*\n(?=\s*slug:)/).slice(1);
  for (const block of blocks) {
    const slug = block.match(/slug:\s*"([^"]+)"/)?.[1];
    const name = block.match(/name:\s*"([^"]+)"/)?.[1];
    const url = block.match(/\n\s*url:\s*"([^"]+)"/)?.[1];
    const captureUrl = block.match(/captureUrl:\s*"([^"]+)"/)?.[1];
    const visible = !/visible:\s*false/.test(block);
    if (slug && url) {
      sites.push({ slug, name, url, captureUrl: captureUrl ?? url, visible });
    }
  }
  return sites.filter((site) => site.visible);
}
