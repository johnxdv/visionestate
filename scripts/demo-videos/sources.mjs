/* ------------------------------------------------------------------ *
 * Où trouver, pour chaque site, la boucle de fin d'introduction.
 *
 * Ce sont les vraies vidéos des sites clients, pas des captures : le
 * fichier que chaque site lit en boucle une fois son animation de
 * défilement terminée. Les dépôts voisins ne sont ouverts qu'en
 * lecture, et seulement par cet outil de développement.
 *
 * `mobile: null` : le site n'a pas de version portrait. La vidéo
 * d'ordinateur est alors recadrée en portrait, centrée, comme le fait
 * le site lui-même sur un téléphone.
 * ------------------------------------------------------------------ */
import { homedir } from "node:os";
import { resolve } from "node:path";

const home = (...parts) => resolve(homedir(), ...parts);

export const SOURCES = {
  "domi-nice": {
    desktop: home("dominice/public/intro/loop-desktop.mp4"),
    mobile: home("dominice/public/intro/domtelvid-mobile.mp4"),
  },
  "xl-immo": {
    desktop: home("xlimmo/public/hero/loop-desktop.mp4"),
    mobile: home("xlimmo/public/hero/xltelvid-mobile.mp4"),
  },
  "proprio-access": {
    desktop: home("proprioaccess1/public/intro/piece.mp4"),
    mobile: null,
  },
  immovia: {
    desktop: home("imovia/public/videos/accueil-drone.mp4"),
    mobile: home("imovia/public/videos/accueil-drone-telephone.mp4"),
  },
  ami: {
    desktop: home("agence-ami/public/videos/amipcvid-desktop.mp4"),
    mobile: home("agence-ami/public/videos/hero-boucle.mp4"),
  },
  "carre-dubouchage": {
    desktop: home("avis de valeur carré/public/videos/carpcfin.mp4"),
    mobile: home("avis de valeur carré/public/videos/cartelvidanim-mobile.mp4"),
  },
  "chabal-immo": {
    desktop: home("chabalimmo/public/videos/hero-boucle-pc.mp4"),
    mobile: home("chabalimmo/public/videos/hero-boucle-tel.mp4"),
  },
  "cabinet-de-lile": {
    desktop: home("cabinetdelile/public/videos/hero-boucle-pc.mp4"),
    mobile: home("cabinetdelile/public/videos/hero-boucle-tel.mp4"),
  },
};
