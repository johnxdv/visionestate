/* ------------------------------------------------------------------ *
 * Sites livrés, affichés sur /demo.
 *
 * Source unique : la page et le script de capture lisent tous les deux
 * cette liste. Passer `visible` à false retire la carte du mur sans
 * toucher au reste — c'est aussi ce qu'on fait quand une capture n'est
 * pas exploitable.
 *
 * `image` est une vraie capture commitée dans public/demo, produite par
 * `node scripts/capture-demo.mjs`. Pas d'iframe : sept pages tierces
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
  /** Capture de l'intro, 1600x1000 (16/10). */
  image: string;
  /** Texte alternatif de la capture. */
  alt: string;
  /** false : la carte n'est pas rendue. */
  visible: boolean;
  /**
   * Pièce maîtresse du mur : carte agrandie et très légèrement
   * inclinée. Un seul site le porte.
   */
  feature?: boolean;
};

export const DEMO_SITES: DemoSite[] = [
  {
    slug: "domi-nice",
    name: "Domi Nice Immobilier",
    city: "Nice",
    url: "https://domi-nice.vercel.app/",
    image: "/demo/domi-nice.webp",
    alt: "Page d’accueil du site Domi Nice Immobilier, à Nice",
    visible: true,
  },
  {
    slug: "xl-immo",
    name: "XL Immobilier",
    city: "Nancy",
    url: "https://xl-immo.vercel.app/",
    image: "/demo/xl-immo.webp",
    alt: "Page d’accueil du site XL Immobilier, à Nancy",
    visible: true,
  },
  {
    slug: "proprio-access",
    name: "Proprio Access",
    city: "Amnéville",
    url: "https://www.proprio-access.fr/",
    image: "/demo/proprio-access.webp",
    alt: "Page d’accueil du site Proprio Access, à Amnéville",
    visible: true,
  },
  {
    slug: "immovia",
    name: "IMMOVIA",
    city: "Diebling",
    url: "https://www.immo-via.com/",
    image: "/demo/immovia.webp",
    alt: "Page d’accueil du site IMMOVIA, à Diebling",
    visible: true,
  },
  {
    slug: "ami",
    name: "ami aix marseille immobilier",
    city: "Aix-en-Provence",
    url: "https://agence-ami.vercel.app/",
    image: "/demo/ami.webp",
    alt: "Page d’accueil du site ami aix marseille immobilier, à Aix-en-Provence",
    visible: true,
    feature: true,
  },
  {
    slug: "carre-dubouchage",
    name: "Carré Dubouchage",
    city: "Nice",
    url: "https://avis-de-valeur-carre.vercel.app/",
    captureUrl: "https://avis-de-valeur-carre.vercel.app/fr",
    image: "/demo/carre-dubouchage.webp",
    alt: "Page d’accueil du site Carré Dubouchage, à Nice",
    visible: true,
  },
  {
    slug: "barnes-outil",
    name: "Barnes, outil de repérage",
    city: "Outil sur mesure",
    url: "https://barnes-tool.vercel.app/",
    image: "/demo/barnes-outil.webp",
    alt: "Premier écran de l’outil de repérage Barnes, saisie d’une adresse",
    visible: true,
  },
];

/** Le domaine seul, sans protocole ni www — c'est ce qu'affiche la pastille. */
export function displayDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}
