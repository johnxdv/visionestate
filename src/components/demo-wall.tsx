"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import Image from "next/image";
import {
  DEMO_SITES,
  displayDomain,
  isPreview,
  type DemoSite,
} from "@/data/demo-sites";

/* ------------------------------------------------------------------ *
 * Les réalisations : une grille de deux colonnes de dalles de verre,
 * la colonne de droite décalée vers le bas.
 *
 * Tout ce qui tourne en boucle est en CSS. Le JavaScript ne fait que
 * deux choses : montrer les cartes quand elles arrivent à l'écran, et
 * incliner la dalle survolée vers le curseur. Aucun écouteur de
 * défilement, aucun état React pendant le mouvement — le survol écrit
 * des variables CSS sur le nœud, ce qui ne déclenche pas de rendu.
 * ------------------------------------------------------------------ */

/**
 * Durées entre 7,5 et 10,5 s et retards négatifs : deux cartes ne
 * montent jamais ensemble. Les valeurs sont figées plutôt que tirées
 * au hasard — un rendu serveur et un rendu client doivent tomber
 * d'accord.
 */
const FLOAT = [
  { duration: "9.4s", delay: "-1.2s", tilt: "0.35deg", sheen: "10.5s", sheenDelay: "-2s" },
  { duration: "8.1s", delay: "-4.6s", tilt: "-0.3deg", sheen: "9.2s", sheenDelay: "-6s" },
  { duration: "10.2s", delay: "-2.9s", tilt: "0.28deg", sheen: "11.4s", sheenDelay: "-4s" },
  { duration: "7.6s", delay: "-6.1s", tilt: "-0.35deg", sheen: "10s", sheenDelay: "-8s" },
  { duration: "9.9s", delay: "-0.4s", tilt: "0.32deg", sheen: "12.1s", sheenDelay: "-1s" },
  { duration: "8.7s", delay: "-5.3s", tilt: "-0.26deg", sheen: "9.8s", sheenDelay: "-7s" },
];

/** Inclinaison maximale vers le curseur. */
const MAX_TILT_DEG = 5;
/** Décalage d'une carte à l'autre sur une même ligne. */
const STAGGER_MS = 90;
/**
 * La première ligne attend que le titre et son halo soient en place :
 * la page s'ouvre comme une seule phrase, pas comme trois départs.
 */
const FIRST_ROW_DELAY_MS = 1100;
/** Si l'observateur n'a rien déclenché, on montre tout. */
const SAFETY_MS = 2000;

function Card({
  site,
  index,
  eager,
}: {
  site: DemoSite;
  index: number;
  eager: boolean;
}) {
  const glassRef = useRef<HTMLAnchorElement>(null);
  /** Mesuré à l'entrée du curseur, pas à chaque mouvement. */
  const boxRef = useRef<DOMRect | null>(null);
  const frameRef = useRef(0);
  const pointRef = useRef({ x: 0.5, y: 0.5 });

  const float = FLOAT[index % FLOAT.length];
  const delay = (eager ? FIRST_ROW_DELAY_MS : 0) + (index % 2) * STAGGER_MS;

  const style = {
    "--demo-delay": `${delay}ms`,
    "--demo-float-duration": float.duration,
    "--demo-float-delay": float.delay,
    "--demo-float-tilt": float.tilt,
    "--demo-sheen-duration": float.sheen,
    "--demo-sheen-delay": float.sheenDelay,
  } as CSSProperties;

  function apply() {
    frameRef.current = 0;
    const glass = glassRef.current;
    if (!glass) return;

    const { x, y } = pointRef.current;
    glass.style.setProperty(
      "--demo-tilt-y",
      `${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`,
    );
    glass.style.setProperty(
      "--demo-tilt-x",
      `${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`,
    );
    glass.style.setProperty("--demo-tilt-s", "1.015");
    glass.style.setProperty("--demo-mx", `${(x * 100).toFixed(1)}%`);
    glass.style.setProperty("--demo-my", `${(y * 100).toFixed(1)}%`);
  }

  function handleEnter(event: PointerEvent<HTMLDivElement>) {
    const glass = glassRef.current;
    if (!glass) return;
    boxRef.current = event.currentTarget.getBoundingClientRect();
    glass.dataset.tilting = "true";
    glass.style.willChange = "transform";
  }

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    const box = boxRef.current;
    if (!box) return;

    pointRef.current = {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    };

    // Une écriture par image affichée, quel que soit le débit
    // d'événements du pointeur.
    if (!frameRef.current) frameRef.current = requestAnimationFrame(apply);
  }

  function handleLeave() {
    const glass = glassRef.current;
    if (!glass) return;
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    boxRef.current = null;
    // La transition reprend la main pour le retour à plat, puis la
    // promotion en couche est rendue.
    delete glass.dataset.tilting;
    glass.style.removeProperty("--demo-tilt-x");
    glass.style.removeProperty("--demo-tilt-y");
    glass.style.removeProperty("--demo-tilt-s");
    glass.style.willChange = "";
  }

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <li>
      <div className="demo-card" style={style} data-demo-card>
        <div className="demo-card-float">
          <div
            className="demo-card-tilt"
            onPointerEnter={handleEnter}
            onPointerMove={handleMove}
            onPointerLeave={handleLeave}
          >
            <a
              ref={glassRef}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className="demo-glass"
            >
              <span className="demo-sheen" aria-hidden="true" />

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
                    sizes="(min-width: 640px) 560px, 100vw"
                    priority={eager}
                    loading={eager ? "eager" : "lazy"}
                    decoding="async"
                  />
                  <span className="demo-cue" aria-hidden="true">
                    <span>Voir le site</span>
                  </span>
                </div>

                <figcaption className="demo-caption">
                  <span className="truncate font-medium text-ink">
                    {site.name}
                  </span>
                  <span className="shrink-0 text-muted/80">{site.city}</span>
                  {isPreview(site.url) ? (
                    <span className="demo-tag">en développement</span>
                  ) : null}
                </figcaption>
              </figure>
            </a>
          </div>
        </div>
      </div>
    </li>
  );
}

export function DemoWall() {
  const gridRef = useRef<HTMLUListElement>(null);
  const sites = DEMO_SITES.filter((site) => site.visible);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const cards = [...grid.querySelectorAll<HTMLElement>("[data-demo-card]")];
    const show = (card: HTMLElement) => {
      card.dataset.shown = "true";
    };

    // Mouvement réduit : les cartes sont posées tout de suite, sans
    // observateur ni transition.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const card of cards) show(card);
      return;
    }

    // Filet : si l'observateur n'a rien déclenché au bout de deux
    // secondes, on montre tout plutôt que de laisser une page vide.
    const safety = window.setTimeout(() => {
      for (const card of cards) show(card);
    }, SAFETY_MS);

    // Un seul observateur pour les deux rôles : il révèle la carte à
    // sa première apparition, et met en pause ce qui tourne quand elle
    // sort de l'écran.
    //
    // Le balayage ne se contente pas des entrées signalées : un saut
    // de défilement — ancre, touche Fin, molette rapide — fait passer
    // une carte de « sous l'écran » à « au-dessus » sans jamais
    // croiser la fenêtre, son ratio reste à zéro, et elle resterait
    // transparente pour de bon.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = entry.target as HTMLElement;
          card.dataset.paused = entry.isIntersecting ? "false" : "true";
        }

        const line = window.innerHeight * 0.88;
        for (const card of cards) {
          if (card.dataset.shown === "true") continue;
          if (card.getBoundingClientRect().top >= line) continue;
          show(card);
        }
      },
      { threshold: [0, 0.15] },
    );

    for (const card of cards) observer.observe(card);

    return () => {
      window.clearTimeout(safety);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      {/* Sans JavaScript, l'observateur ne tourne jamais : les cartes
          resteraient à l'état caché que porte déjà le HTML serveur. */}
      <noscript>
        <style>{`.demo-card { opacity: 1 !important; transform: none !important; }`}</style>
      </noscript>

      <ul
        ref={gridRef}
        className="demo-grid [--demo-gap-x:40px] lg:[--demo-gap-x:48px]"
      >
        {sites.map((site, index) => (
          <Card key={site.slug} site={site} index={index} eager={index < 2} />
        ))}
      </ul>
    </>
  );
}
