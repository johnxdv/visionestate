/* ------------------------------------------------------------------ *
 * Sites livrés, affichés sur /demo.
 *
 * L'ordre du tableau est celui de la grille, lue de gauche à droite.
 *
 * Source unique : la page et le script de capture lisent tous les deux
 * cette liste. Passer `visible` à false retire la carte du mur sans
 * toucher au reste — c'est aussi ce qu'on fait quand une capture n'est
 * pas exploitable.
 *
 * `image` est une vraie capture commitée dans public/demo, produite par
 * `node scripts/capture-demo.mjs`. Pas d'iframe : six pages tierces
 * chargées en direct coûteraient le prix d'un site entier.
 * ------------------------------------------------------------------ */
export type DemoSite = {
  slug: string;
  /** Nom de l'agence, affiché sous la fenêtre. */
  name: string;
  city: string;
  url: string;
  /**
   * Adresse photographiée, quand elle diffère du lien de la carte :
   * la racine de Carré Dubouchage redirige vers /fr, la capture vise
   * donc la cible directement plutôt que de passer par la redirection.
   */
  captureUrl?: string;
  /** Capture de l'intro, 1600x1000 (16/10). Sert d'aperçu de repli. */
  image: string;
  /**
   * true : la carte joue les films de public/demo/<slug>/, produits
   * par `npm run demo:capture`. false : elle garde la capture fixe,
   * ce qu'on fait quand un site n'a pas pu être filmé.
   */
  motion: boolean;
  /**
   * Barre d'état du téléphone en noir plutôt qu'en blanc. Vrai quand
   * le haut de la vidéo mobile est clair : mesuré sur l'image
   * d'attente, pas décidé à l'oeil.
   */
  statusDark?: boolean;
  /** Texte alternatif de la capture. */
  alt: string;
  /** false : la carte n'est pas rendue. */
  visible: boolean;
};

export const DEMO_SITES: DemoSite[] = [
  {
    slug: "domi-nice",
    name: "Domi Nice Immobilier",
    city: "Nice",
    url: "https://domi-nice.vercel.app/",
    image: "/demo/domi-nice.webp",
    motion: true,
    alt: "Page d’accueil du site Domi Nice Immobilier, à Nice",
    visible: true,
  },
  {
    slug: "xl-immo",
    name: "XL Immobilier",
    city: "Nancy",
    url: "https://xl-immo.vercel.app/",
    image: "/demo/xl-immo.webp",
    motion: true,
    alt: "Page d’accueil du site XL Immobilier, à Nancy",
    visible: true,
  },
  {
    slug: "proprio-access",
    name: "Proprio Access",
    city: "Amnéville",
    url: "https://www.proprio-access.fr/",
    image: "/demo/proprio-access.webp",
    motion: true,
    alt: "Page d’accueil du site Proprio Access, à Amnéville",
    visible: true,
  },
  {
    slug: "immovia",
    name: "IMMOVIA",
    city: "Diebling",
    url: "https://www.immo-via.com/",
    image: "/demo/immovia.webp",
    motion: true,
    alt: "Page d’accueil du site IMMOVIA, à Diebling",
    visible: true,
  },
  {
    slug: "ami",
    name: "ami aix marseille immobilier",
    city: "Aix-en-Provence",
    url: "https://agence-ami.vercel.app/",
    image: "/demo/ami.webp",
    motion: true,
    alt: "Page d’accueil du site ami aix marseille immobilier, à Aix-en-Provence",
    visible: true,
  },
  {
    slug: "carre-dubouchage",
    name: "Carré Dubouchage",
    city: "Nice",
    url: "https://avis-de-valeur-carre.vercel.app/",
    captureUrl: "https://avis-de-valeur-carre.vercel.app/fr",
    image: "/demo/carre-dubouchage.webp",
    motion: true,
    alt: "Page d’accueil du site Carré Dubouchage, à Nice",
    visible: true,
  },
  {
    slug: "chabal-immo",
    name: "Chabal Immobilier",
    city: "Marseille",
    url: "https://chabalimmo.vercel.app/",
    image: "/demo/chabal-immo.webp",
    motion: true,
    statusDark: true,
    alt: "Page d’accueil du site Chabal Immobilier, à Marseille",
    visible: true,
  },
  {
    slug: "cabinet-de-lile",
    name: "Cabinet de l’Île",
    city: "Longeville-lès-Metz",
    url: "https://cabinetdelile.vercel.app/",
    image: "/demo/cabinet-de-lile.webp",
    motion: true,
    alt: "Page d’accueil du site Cabinet de l’Île, à Longeville-lès-Metz",
    visible: true,
  },
];

/**
 * Vrai tant que le site vit encore sur l'hébergement de préproduction.
 *
 * Déduit du domaine, jamais saisi à la main : le jour où une agence
 * branche le sien, l'étiquette « en développement » disparaît d'elle
 * même, sans que personne ait à penser à la retirer.
 */
export function isPreview(url: string): boolean {
  return new URL(url).hostname.endsWith(".vercel.app");
}

/** Le domaine seul, sans protocole ni www — c'est ce qu'affiche la pastille. */
export function displayDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}
