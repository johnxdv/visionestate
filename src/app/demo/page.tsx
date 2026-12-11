import type { Metadata } from "next";
import { BackgroundBlobs } from "@/components/background-blobs";
import { DemoWall } from "@/components/demo-wall";
import { Footer } from "@/components/footer";
import { CtaPrimary } from "@/components/ui";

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
      {/* Même nappe que l'accueil, allégée d'une masse sur mobile : la
          page porte déjà une dizaine de captures. Les vagues vertes
          s'y ajoutent — fixes derrière toute la page, ce sont elles
          que les dalles de verre laissent passer. */}
      <BackgroundBlobs density="light" waves />

      <main id="realisations">
        {/* La phrase ouvre la page, et les sites viennent juste en
            dessous : rien entre les deux, pas d'en-tête à franchir. */}
        <h1 className="demo-title hero-title-live">
          <span className="demo-title-line">
            L’excellence{" "}
            <span className="demo-title-glow">sur mesure,</span>
          </span>
          <span className="demo-title-line">pensée pour demain.</span>
        </h1>

        <section aria-label="Sites livrés" className="shell relative">
          <DemoWall />
        </section>

        {/* La liste s'arrête là, pas les réalisations. */}
        <div className="demo-more" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <section className="shell pb-20 text-center sm:pb-28">
          <p className="mx-auto max-w-[24ch] text-balance font-display text-[clamp(1.5rem,3.2vw,2.3rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">
            Le prochain site, c’est le vôtre.
          </p>

          <div className="mt-7 flex justify-center">
            {/* Le chemin est absolu : depuis /demo, une ancre nue ne
                pointerait sur rien. */}
            <CtaPrimary href="/#reserver">Réserver une démo</CtaPrimary>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
