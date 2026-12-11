import type { Metadata } from "next";
import Link from "next/link";
import { BackgroundBlobs } from "@/components/background-blobs";
import { DemoIntro } from "@/components/demo-intro";
import { DemoWall } from "@/components/demo-wall";
import { Footer } from "@/components/footer";
import { CtaPrimary, Logo } from "@/components/ui";

/**
 * Page envoyée en lien direct à un prospect. Elle n'est liée depuis
 * aucune page du site : ni nav, ni pied de page, ni plan du site.
 *
 * `noindex, nofollow` double le `Disallow: /demo` du robots.txt — le
 * fichier robots demande aux moteurs de ne pas explorer, la balise
 * leur interdit d'indexer une adresse qu'ils auraient apprise
 * autrement, par un partage par exemple.
 */
export const metadata: Metadata = {
  title: "Réalisations | Vision Estate",
  description:
    "Un aperçu des sites déjà livrés par Vision Estate, un par agence.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function DemoPage() {
  return (
    <>
      <a
        href="#realisations"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-pill focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:text-page"
      >
        Aller au contenu
      </a>

      {/* Même nappe que l'accueil, allégée d'une masse sur mobile : la
          page porte déjà une quinzaine de captures. Les vagues vertes
          s'y ajoutent — fixes derrière toute la page, ce sont elles
          que les dalles de verre laissent passer. */}
      <BackgroundBlobs density="light" waves />

      {/* L'intro ouvre la page, avant l'en-tête : la séquence occupe
          l'écran entier, un logo posé dessus la casserait. */}
      <DemoIntro />

      {/* En-tête réduit au logo : la page n'a pas de sections à
          parcourir, et les ancres de l'accueil n'existent pas ici.
          Il reste dans le flux, juste après l'intro. */}
      <header className="relative z-10">
        <div className="shell flex h-[72px] items-center justify-between gap-4 lg:h-[80px]">
          <Logo imgClassName="h-[38px] w-auto sm:h-[42px] lg:h-[46px]" />
          <Link
            href="/"
            className="text-[0.85rem] text-muted transition-colors hover:text-ink"
          >
            Retour à l’accueil
          </Link>
        </div>
      </header>

      <main id="realisations">
        <section className="shell pb-14 pt-14 text-center sm:pb-20 sm:pt-20">
          {/* Le h1 de la page est la phrase de l'intro. Celui-ci
              descend d'un cran dans la hiérarchie sans changer
              d'apparence. */}
          <h2 className="mx-auto max-w-[22ch] text-balance font-display text-[clamp(2.05rem,5.2vw,4rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink">
            Un site pour chaque agence, jamais deux fois le même.
          </h2>

          <p className="mx-auto mt-6 max-w-[48ch] text-pretty text-[1.08rem] leading-relaxed text-muted">
            Voici un aperçu de ce que nous avons déjà livré.
          </p>

          <div className="mt-8 flex justify-center">
            {/* Même bouton et même destination que sur l'accueil. Le
                chemin est absolu : depuis /demo, une ancre nue ne
                pointerait sur rien. */}
            <CtaPrimary href="/#reserver">Réserver une démo</CtaPrimary>
          </div>
        </section>

        <section aria-label="Sites livrés" className="shell relative">
          <DemoWall />
        </section>

        <section className="shell pb-20 pt-16 text-center sm:pb-28 sm:pt-20">
          <p className="mx-auto max-w-[24ch] text-balance font-display text-[clamp(1.5rem,3.2vw,2.3rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">
            Le prochain site, c’est le vôtre.
          </p>

          <div className="mt-7 flex justify-center">
            <CtaPrimary href="/#reserver">Réserver une démo</CtaPrimary>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
