"use client";

import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import Image from "next/image";
import { DEMO_SITES, displayDomain, type DemoSite } from "@/data/demo-sites";

/* ------------------------------------------------------------------ *
 * Les réalisations : une grille de deux colonnes de dalles de verre.
 *
 * Chaque site n'est rendu qu'une fois — plus de rail, plus de copie de
 * boucle. Les cartes flottent, se penchent vers le curseur et
 * apparaissent au scroll.
 *
 * Les trois mouvements vivent sur trois éléments emboîtés, et c'est la
 * seule raison de cet empilement : `transform` n'est pas cumulatif,
 * deux animations sur le même nœud s'écrasent. De l'extérieur vers
 * l'intérieur — apparition, perspective du survol, flottement.
 * ------------------------------------------------------------------ */

/**
 * Durées entre 7,5 et 10,5 s et retards négatifs : deux cartes ne
 * montent jamais ensemble. Les valeurs sont figées plutôt que tirées
 * au hasard — un rendu serveur et un rendu client doivent tomber
 * d'accord.
 */
const FLOAT = [
  { duration: "9.4s", delay: "-1.2s", tilt: "0.35deg" },
  { duration: "8.1s", delay: "-4.6s", tilt: "-0.3deg" },
  { duration: "10.2s", delay: "-2.9s", tilt: "0.28deg" },
  { duration: "7.6s", delay: "-6.1s", tilt: "-0.35deg" },
  { duration: "9.9s", delay: "-0.4s", tilt: "0.32deg" },
  { duration: "8.7s", delay: "-5.3s", tilt: "-0.26deg" },
  { duration: "10.5s", delay: "-3.7s", tilt: "0.3deg" },
];

/** Inclinaison maximale vers le curseur. */
const MAX_TILT_DEG = 5;

function Card({
  site,
  index,
  /** Les deux premières cartes sont au-dessus de la ligne de flottaison. */
  eager,
}: {
  site: DemoSite;
  index: number;
  eager: boolean;
}) {
  const glassRef = useRef<HTMLAnchorElement>(null);
  const float = FLOAT[index % FLOAT.length];

  const style = {
    "--demo-delay": `${(index % 2) * 90}ms`,
    "--demo-float-duration": float.duration,
    "--demo-float-delay": float.delay,
    "--demo-float-tilt": float.tilt,
  } as CSSProperties;

  function handleMove(event: MouseEvent<HTMLDivElement>) {
    const glass = glassRef.current;
    if (!glass) return;

    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;

    glass.style.transform =
      `rotateY(${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg) ` +
      `rotateX(${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg) scale(1.015)`;

    // Le halo suit le curseur : le pseudo-élément lit ces deux
    // variables, sa définition ne bouge pas.
    glass.style.setProperty("--demo-mx", `${(x * 100).toFixed(1)}%`);
    glass.style.setProperty("--demo-my", `${(y * 100).toFixed(1)}%`);
  }

  function handleLeave() {
    const glass = glassRef.current;
    if (!glass) return;
    glass.style.transform = "";
  }

  return (
    <div className="demo-card" style={style} data-demo-card>
      <div
        className="demo-card-tilt"
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
      >
        <div className="demo-card-float">
          <a
            ref={glassRef}
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="demo-glass"
          >
            <figure className="demo-frame">
              <div className="demo-bar">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="demo-dot" />
                  <span className="demo-dot" />
                  <span className="demo-dot" />
                </span>
                <span className="truncate rounded-pill border border-line bg-page/70 px-2.5 py-1 text-[0.68rem] leading-none text-muted">
                  {displayDomain(site.url)}
                </span>
              </div>

              <div className="demo-shot">
                <Image
                  src={site.image}
                  alt={site.alt}
                  width={1600}
                  height={1000}
                  sizes="(min-width: 640px) 560px, 92vw"
                  priority={eager}
                  loading={eager ? "eager" : "lazy"}
                />
                <span className="demo-cue" aria-hidden="true">
                  <span>Voir le site</span>
                </span>
              </div>

              <figcaption className="flex items-baseline gap-2 px-3.5 py-2.5 text-[0.78rem] leading-tight">
                <span className="truncate font-medium text-ink">
                  {site.name}
                </span>
                <span className="shrink-0 text-muted/80">{site.city}</span>
              </figcaption>
            </figure>
          </a>
        </div>
      </div>
    </div>
  );
}

export function DemoWall() {
  const gridRef = useRef<HTMLDivElement>(null);
  const sites = DEMO_SITES.filter((site) => site.visible);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const cards = [...grid.querySelectorAll<HTMLElement>("[data-demo-card]")];

    // Mouvement réduit : les cartes sont posées tout de suite, sans
    // observateur ni transition.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const card of cards) card.dataset.shown = "true";
      return;
    }

    // Les entrées ne servent que de déclencheur : à chaque réveil on
    // balaie les cartes restantes et on montre toutes celles qui ont
    // atteint la ligne de déclenchement, pas seulement celles que
    // l'observateur signale.
    //
    // Un saut de défilement — ancre, touche Fin, molette rapide — fait
    // passer une carte de « sous l'écran » à « au-dessus » sans jamais
    // croiser la fenêtre : son ratio reste à zéro, l'observateur ne
    // signale rien, et la carte resterait transparente pour de bon.
    const observer = new IntersectionObserver(
      () => {
        const line = window.innerHeight * 0.88;
        for (const card of cards) {
          if (card.dataset.shown === "true") continue;
          if (card.getBoundingClientRect().top >= line) continue;
          card.dataset.shown = "true";
          // Une seule fois : la carte ne rejoue pas en remontant.
          observer.unobserve(card);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.1 },
    );

    for (const card of cards) observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={gridRef}
      className="demo-grid [--demo-gap-x:40px] lg:[--demo-gap-x:48px]"
    >
      {sites.map((site, index) => (
        <Card key={site.slug} site={site} index={index} eager={index < 2} />
      ))}
    </div>
  );
}
