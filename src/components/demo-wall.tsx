"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import {
  DEMO_SITES,
  displayDomain,
  isPreview,
  type DemoSite,
} from "@/data/demo-sites";
import { VMark } from "@/components/v-mark";

/* ------------------------------------------------------------------ *
 * Les réalisations : une grille de deux colonnes de dalles de verre,
 * la colonne de droite décalée vers le bas.
 *
 * Tout ce qui tourne en boucle est en CSS. Le JavaScript ne fait que
 * trois choses : montrer les cartes quand elles arrivent à l'écran,
 * incliner la dalle survolée, et promener le V qui remplace le curseur
 * au-dessus des cartes.
 *
 * Les deux derniers partagent un seul écouteur `pointermove`, posé sur
 * la grille et non sur chaque carte : six écouteurs pour la même
 * information coûteraient six fois le prix du même évènement. La carte
 * concernée se retrouve par `closest`, et rien n'est écrit dans l'état
 * React — ni inclinaison ni position du curseur ne doivent provoquer
 * de rendu.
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
/** Décalage d'une carte à l'autre, sur une même ligne. */
const STAGGER_MS = 90;
const FIRST_ROW_STAGGER_MS = 120;
/** Lissage du V : il suit la souris sans lui coller. */
const CURSOR_EASING = 0.28;
/**
 * Le V vise par sa pointe basse, comme une flèche : le décalage place
 * cette pointe sous le curseur plutôt que le coin de l'image.
 */
const CURSOR_AIM = "calc(%X% - 48.5%), calc(%Y% - 91.3%)";
/** Si l'observateur n'a rien déclenché, on montre tout. */
const SAFETY_MS = 2000;
/**
 * Nombre de cartes qui jouent en même temps. Au delà, le décodage de
 * deux films par carte se paie sur la fluidité du reste de la page :
 * seules les cartes les plus proches du centre de l'écran tournent.
 */
const MAX_PLAYING = 3;

/**
 * Un film de carte. Rien n'est préchargé et rien ne démarre tout seul :
 * l'aperçu tient la place, et la lecture est déclenchée depuis la
 * grille quand la carte entre dans l'écran. Si le film ne peut pas
 * partir, l'aperçu reste affiché, jamais un cadre vide.
 *
 * Les fichiers sont servis tels quels depuis public : ce sont des
 * vidéos, elles n'ont rien à faire dans l'optimisation d'images.
 */
function Reel({
  slug,
  kind,
  label,
}: {
  slug: string;
  kind: "desktop" | "mobile";
  label: string;
}) {
  const base = `/demo/${slug}/${kind}`;
  return (
    <video
      className="demo-reel"
      poster={`${base}-poster.webp`}
      aria-label={label}
      muted
      loop
      playsInline
      preload="none"
      tabIndex={-1}
      data-demo-reel
    >
      <source src={`${base}.webm`} type="video/webm" />
      <source src={`${base}.mp4`} type="video/mp4" />
    </video>
  );
}

function Card({
  site,
  index,
  eager,
}: {
  site: DemoSite;
  index: number;
  eager: boolean;
}) {
  const float = FLOAT[index % FLOAT.length];

  // La première ligne est déjà à l'écran au chargement : elle n'attend
  // pas le défilement mais la fin de l'écran de départ, pour que la
  // page s'ouvre d'un seul tenant. Les suivantes gardent leur délai
  // court, relatif à leur arrivée dans le champ.
  const style = {
    "--demo-delay": eager
      ? `calc(var(--t0) + 2s + ${(index % 2) * FIRST_ROW_STAGGER_MS}ms)`
      : `${(index % 2) * STAGGER_MS}ms`,
    "--demo-dur": eager ? "1s" : "900ms",
    "--demo-float-duration": float.duration,
    "--demo-float-delay": float.delay,
    "--demo-float-tilt": float.tilt,
    "--demo-sheen-duration": float.sheen,
    "--demo-sheen-delay": float.sheenDelay,
  } as CSSProperties;

  return (
    <li>
      <div className="demo-card" style={style} data-demo-card>
        <div className="demo-card-float">
          <div className="demo-card-tilt">
            <a
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className="demo-glass"
            >
              <span className="demo-sheen" aria-hidden="true" />

              <figure className="demo-figure">
                <div className="demo-scene">
                  <div className="demo-frame">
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
                      {site.motion ? (
                        <Reel
                          slug={site.slug}
                          kind="desktop"
                          label={`Le site ${site.name} en lecture, vu sur ordinateur`}
                        />
                      ) : (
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
                      )}
                      <span className="demo-cue" aria-hidden="true">
                        <span>Voir le site</span>
                      </span>
                    </div>
                  </div>

                  {/* Le même site en version téléphone, posé devant la
                      fenêtre : un seul regard donne les deux rendus. */}
                  {site.motion ? (
                    <span className="demo-phone">
                      <span className="demo-phone-body">
                        <span className="demo-phone-screen">
                          <Reel
                            slug={site.slug}
                            kind="mobile"
                            label={`Le site ${site.name} en lecture, vu sur téléphone`}
                          />
                        </span>
                        <span className="demo-phone-island" aria-hidden="true" />
                      </span>
                    </span>
                  ) : null}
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
  const cursorRef = useRef<HTMLDivElement>(null);
  const sites = DEMO_SITES.filter((site) => site.visible);

  /* ---- Apparition au scroll -------------------------------------- */
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const cards = [...grid.querySelectorAll<HTMLElement>("[data-demo-card]")];
    const show = (card: HTMLElement) => {
      card.dataset.shown = "true";
    };

    const reels = (card: HTMLElement) => [
      ...card.querySelectorAll<HTMLVideoElement>("[data-demo-reel]"),
    ];

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Mouvements réduits : on montre les cartes, et les films
      // restent sur leur image d'aperçu. Rien ne se lance.
      for (const card of cards) show(card);
      return;
    }

    // Les cartes à l'écran, rangées de la plus centrée à la plus
    // lointaine : les premières jouent, les autres se reposent. Une
    // lecture refusée par le navigateur n'est pas une erreur, l'aperçu
    // tient la place.
    const middle = () => {
      const center = window.innerHeight / 2;
      const live = cards
        .filter((card) => card.dataset.paused !== "true")
        .map((card) => {
          const box = card.getBoundingClientRect();
          return { card, gap: Math.abs(box.top + box.height / 2 - center) };
        })
        .sort((a, b) => a.gap - b.gap)
        .slice(0, MAX_PLAYING)
        .map((entry) => entry.card);

      for (const card of cards) {
        const playing = live.includes(card);
        for (const reel of reels(card)) {
          if (playing) {
            if (reel.paused) reel.play().catch(() => {});
          } else if (!reel.paused) {
            reel.pause();
          }
        }
      }
    };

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

        middle();
      },
      { threshold: [0, 0.15] },
    );

    for (const card of cards) observer.observe(card);

    return () => {
      window.clearTimeout(safety);
      observer.disconnect();
      for (const card of cards) {
        for (const reel of reels(card)) reel.pause();
      }
    };
  }, []);

  /* ---- Curseur en V et inclinaison, un seul écouteur -------------- */
  useEffect(() => {
    const grid = gridRef.current;
    const cursor = cursorRef.current;
    if (!grid || !cursor) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Le curseur du système n'est masqué qu'ici, une fois le V en
    // place : un script qui ne se charge pas doit laisser une souris
    // visible, pas un vide.
    document.documentElement.classList.add("demo-cursor-ready");

    let card: HTMLElement | null = null;
    let glass: HTMLElement | null = null;
    let box: DOMRect | null = null;
    let point = { x: 0.5, y: 0.5 };
    let tiltDirty = false;

    const aim = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let visible = false;
    let frame = 0;

    function enter(next: HTMLElement) {
      card = next;
      glass = next.querySelector<HTMLElement>(".demo-glass");
      // Le rectangle est mesuré une fois, à l'entrée : le relire à
      // chaque mouvement forcerait un calcul de mise en page par
      // image.
      box = next
        .querySelector<HTMLElement>(".demo-card-tilt")!
        .getBoundingClientRect();

      if (glass) {
        glass.dataset.tilting = "true";
        glass.style.willChange = "transform";
      }
    }

    function leave() {
      if (glass) {
        delete glass.dataset.tilting;
        glass.style.removeProperty("--demo-tilt-x");
        glass.style.removeProperty("--demo-tilt-y");
        glass.style.removeProperty("--demo-tilt-s");
        glass.style.willChange = "";
      }
      card = null;
      glass = null;
      box = null;
      tiltDirty = false;
    }

    function tick() {
      frame = 0;

      const k = reduced.matches ? 1 : CURSOR_EASING;
      at.x += (aim.x - at.x) * k;
      at.y += (aim.y - at.y) * k;
      cursor!.style.transform = `translate3d(${CURSOR_AIM.replace(
        "%X%",
        `${at.x.toFixed(1)}px`,
      ).replace("%Y%", `${at.y.toFixed(1)}px`)}, 0)`;

      if (tiltDirty && glass) {
        glass.style.setProperty(
          "--demo-tilt-y",
          `${((point.x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`,
        );
        glass.style.setProperty(
          "--demo-tilt-x",
          `${((0.5 - point.y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`,
        );
        glass.style.setProperty("--demo-tilt-s", "1.015");
        glass.style.setProperty("--demo-mx", `${(point.x * 100).toFixed(1)}%`);
        glass.style.setProperty("--demo-my", `${(point.y * 100).toFixed(1)}%`);
        tiltDirty = false;
      }

      // La boucle ne tourne que tant que le V est à l'écran.
      if (visible) frame = requestAnimationFrame(tick);
    }

    function show() {
      if (visible) return;
      visible = true;
      // Le V se pose là où est la souris, sans glisser depuis sa
      // dernière position, qui peut être à l'autre bout de la page.
      at.x = aim.x;
      at.y = aim.y;
      cursor!.dataset.on = "true";
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function hide() {
      if (!visible) return;
      visible = false;
      cursor!.dataset.on = "false";
    }

    function onMove(event: PointerEvent) {
      const target = event.target as Element | null;
      const next = target?.closest?.<HTMLElement>("[data-demo-card]") ?? null;

      if (next !== card) {
        leave();
        if (next) enter(next);
      }

      if (box) {
        point = {
          x: (event.clientX - box.left) / box.width,
          y: (event.clientY - box.top) / box.height,
        };
        tiltDirty = true;
      }

      aim.x = event.clientX;
      aim.y = event.clientY;

      if (next) show();
      else hide();
    }

    function onGridLeave() {
      leave();
      hide();
    }

    function onDown() {
      cursor!.dataset.press = "true";
    }

    function onUp() {
      delete cursor!.dataset.press;
    }

    grid.addEventListener("pointermove", onMove, { passive: true });
    grid.addEventListener("pointerleave", onGridLeave, { passive: true });
    grid.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    // Souris sortie de la fenêtre : le V ne reste pas posé dans le
    // vide.
    document.documentElement.addEventListener("pointerleave", onGridLeave, {
      passive: true,
    });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      grid.removeEventListener("pointermove", onMove);
      grid.removeEventListener("pointerleave", onGridLeave);
      grid.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener(
        "pointerleave",
        onGridLeave,
      );
      document.documentElement.classList.remove("demo-cursor-ready");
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

      <div ref={cursorRef} className="v-cursor" aria-hidden="true">
        <span className="v-cursor-inner">
          <VMark />
        </span>
      </div>
    </>
  );
}
