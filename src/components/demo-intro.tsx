"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ *
 * Intro de /demo : une séquence d'images dessinée au canvas et pilotée
 * par le défilement.
 *
 * La source est en HEVC — illisible par la plupart des navigateurs — et
 * scruber une <video> à la molette saccade. `scripts/demo-intro-frames`
 * la découpe donc en 97 WebP que l'on dessine une par une.
 *
 * La section fait cinq hauteurs d'écran ; son contenu est collé en
 * haut. Il n'y a rien à bloquer : les réalisations sont simplement
 * posées en dessous, et on les atteint en finissant de dérouler.
 * ------------------------------------------------------------------ */

/** Nombre de fichiers produits par scripts/demo-intro-frames.mjs. */
const FRAME_COUNT = 97;
const FRAME_VERSION = "1";

const frameUrl = (index: number) =>
  `/demo-intro/frame-${String(index + 1).padStart(3, "0")}.webp?v=${FRAME_VERSION}`;

/* -- Repères de la progression -------------------------------------- *
 * p va de 0 (haut de la section) à 1 (dernier écran déroulé).
 * ------------------------------------------------------------------ */
/** Fin du défilé d'images : au-delà, on tient le plan final au V. */
const FRAMES_END = 0.8;
const FADE_START = 0.86;
const FADE_END = 0.94;
const PHRASE_START = 0.88;
const PHRASE_END = 0.94;
const CUE_HIDDEN_AFTER = 0.03;

/** Inertie du lissage : la valeur affichée rattrape la cible. */
const EASING_RATIO = 0.12;
/** Plafond de densité : au-delà, on peint des pixels que personne ne voit. */
const MAX_DPR = 1.5;
/** Pas du fondu entre deux images : évite de redessiner en continu. */
const BLEND_STEP = 0.05;
const BATCH_SIZE = 6;

/**
 * La phrase, en lignes de groupes. Un groupe existe pour porter le
 * halo doré sur « sur mesure » d'un seul tenant : deux halos, un par
 * mot, se liraient comme deux taches.
 *
 * Les index sont attribués une fois, au chargement du module : le
 * rendu reste une lecture pure, et chaque mot garde son rang dans la
 * phrase d'un rendu à l'autre.
 */
const PHRASE = [
  [
    { glow: false, words: ["L’excellence"] },
    { glow: true, words: ["sur", "mesure,"] },
  ],
  [{ glow: false, words: ["pensée", "pour", "demain."] }],
];

let counter = 0;
const LINES = PHRASE.map((line) =>
  line.map((group) => ({
    glow: group.glow,
    words: group.words.map((word) => ({ word, index: counter++ })),
  })),
);

const WORDS_TOTAL = counter;

/** Rang du premier mot éclairé par le halo doré : il règle son arrivée. */
const GLOW_FIRST_INDEX =
  LINES.flat().find((group) => group.glow)?.words[0]?.index ?? 0;

function clamp01(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function DemoIntro() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const firstRef = useRef<HTMLImageElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    // Rebind après le garde : TypeScript ne conserve pas le
    // rétrécissement de type dans les fonctions déclarées plus bas,
    // qui pourraient être appelées n'importe quand.
    const stage: HTMLElement = section;
    const view: HTMLCanvasElement = canvas;

    // Un rechargement ou un retour arrière doit reprendre l'intro au
    // début : restaurée à mi-parcours, elle s'ouvrirait sur une image
    // quelconque de la séquence.
    const previousRestoration = history.scrollRestoration;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    // `scroll-behavior: smooth` est posé sur <html> pour les ancres de
    // l'accueil ; ici il ferait flotter la séquence derrière la molette.
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 767px)");
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;

    const restore = () => {
      if ("scrollRestoration" in history) {
        history.scrollRestoration = previousRestoration;
      }
      root.style.scrollBehavior = previousBehavior;
    };

    // La media query décide déjà du mode ; le composant n'intervient
    // que pour ce qu'elle ne peut pas voir.
    if (reduced.matches || narrow.matches || connection?.saveData) {
      stage.dataset.mode = "static";
      restore();
      return;
    }
    stage.dataset.mode = "scroll";

    /* -- Chargement ------------------------------------------------- *
     * Par lots, depuis le début. Le dessin ne réclame jamais une image
     * précise : il prend la plus proche déjà chargée, le défilement
     * n'attend donc rien.
     * --------------------------------------------------------------- */
    const images: (HTMLImageElement | null)[] = new Array(FRAME_COUNT).fill(
      null,
    );
    let disposed = false;

    function loadOne(index: number) {
      return new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          if (!disposed) {
            images[index] = img;
            request();
          }
          resolve();
        };
        img.onerror = () => resolve();
        img.src = frameUrl(index);
      });
    }

    async function loadAll() {
      for (let start = 0; start < FRAME_COUNT; start += BATCH_SIZE) {
        if (disposed) return;
        const batch = [];
        for (let i = start; i < Math.min(start + BATCH_SIZE, FRAME_COUNT); i++) {
          batch.push(loadOne(i));
        }
        await Promise.all(batch);
      }
    }

    function nearestLoaded(index: number) {
      if (images[index]) return images[index];
      for (let offset = 1; offset < FRAME_COUNT; offset++) {
        const before = images[index - offset];
        if (before) return before;
        const after = images[index + offset];
        if (after) return after;
      }
      return null;
    }

    /* -- Dessin ------------------------------------------------------ */
    const context = view.getContext("2d", { alpha: false });
    let cssWidth = 0;
    let cssHeight = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const box = view.getBoundingClientRect();
      cssWidth = box.width;
      cssHeight = box.height;
      view.width = Math.round(cssWidth * dpr);
      view.height = Math.round(cssHeight * dpr);
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      lastKey = "";
    }

    /** Rendu « cover » : l'image remplit le cadre, le débord est rogné. */
    function paint(img: HTMLImageElement, alpha: number) {
      if (!context) return;
      const scale = Math.max(cssWidth / img.width, cssHeight / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      context.globalAlpha = alpha;
      context.drawImage(img, (cssWidth - w) / 2, (cssHeight - h) / 2, w, h);
      context.globalAlpha = 1;
    }

    let lastKey = "";

    function draw(p: number) {
      if (!context) return;

      // Jusqu'à FRAMES_END la séquence défile ; au-delà on tient la
      // dernière image. Le scroll arrière rejoue tout à l'envers, la
      // position ne dépend que de p.
      const exact =
        clamp01(p / FRAMES_END) * (FRAME_COUNT - 1);
      const base = Math.floor(exact);
      const blend =
        Math.round(((exact - base) / BLEND_STEP)) * BLEND_STEP;

      const key = `${base}|${blend}`;
      if (key !== lastKey) {
        lastKey = key;
        const current = nearestLoaded(base);
        if (current) {
          paint(current, 1);
          if (blend > 0 && base + 1 < FRAME_COUNT) {
            const next = nearestLoaded(base + 1);
            if (next && next !== current) paint(next, blend);
          }
          // Le canvas a peint : l'image de secours peut s'effacer.
          const first = firstRef.current;
          if (first && first.style.opacity !== "0") first.style.opacity = "0";
        }
      }

      view.style.opacity = String(1 - smoothstep(FADE_START, FADE_END, p));

      const cue = cueRef.current;
      if (cue) cue.style.opacity = p > CUE_HIDDEN_AFTER ? "0" : "1";

      // Les mots arrivent l'un après l'autre à l'intérieur de la
      // fenêtre [0,88 ; 0,94]. Comme tout est calculé depuis p, le
      // geste se rejoue à l'envers en remontant.
      const span = PHRASE_END - PHRASE_START;
      const perWord = span * 0.42;
      const stagger = (span - perWord) / Math.max(WORDS_TOTAL - 1, 1);

      wordRefs.current.forEach((word, index) => {
        if (!word) return;
        const start = PHRASE_START + index * stagger;
        const t = smoothstep(start, start + perWord, p);
        word.style.opacity = String(t);
        word.style.filter =
          t === 1 ? "none" : `blur(${(12 * (1 - t)).toFixed(2)}px)`;
        word.style.transform = `translateY(${(14 * (1 - t)).toFixed(2)}px)`;

        if (index === GLOW_FIRST_INDEX) {
          stageRef.current?.style.setProperty("--demo-glow", t.toFixed(3));
        }
      });
    }

    /* -- Boucle ------------------------------------------------------ */
    let shown = 0;
    let target = 0;
    let frame = 0;

    function measure() {
      const box = stage.getBoundingClientRect();
      const travel = stage.offsetHeight - window.innerHeight;
      target = travel > 0 ? clamp01(-box.top / travel) : 0;
    }

    function tick() {
      const delta = target - shown;
      shown += delta * EASING_RATIO;

      // Assez près : on pose la valeur exacte et on rend la main.
      if (Math.abs(delta) < 0.0004) {
        shown = target;
        draw(shown);
        frame = 0;
        return;
      }

      draw(shown);
      frame = requestAnimationFrame(tick);
    }

    function request() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function onScroll() {
      measure();
      request();
    }

    function onResize() {
      resize();
      measure();
      request();
    }

    resize();
    measure();
    shown = target;
    draw(shown);
    void loadAll();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      restore();
    };
  }, []);

  return (
    <section ref={sectionRef} className="demo-intro">
      {/* Sans JavaScript, la media query servirait la section de
          500vh et son canvas vide : on la ramène à la scène fixe. */}
      <noscript>
        <style>{`
          .demo-intro { height: 100svh; }
          .demo-intro-canvas, .demo-intro-first, .demo-intro-cue { display: none; }
          .demo-intro-word { opacity: 1; filter: none; transform: none; }
        `}</style>
      </noscript>

      <div ref={stageRef} className="demo-intro-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={firstRef}
          className="demo-intro-first"
          src={frameUrl(0)}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="async"
        />
        <canvas ref={canvasRef} className="demo-intro-canvas" aria-hidden="true" />

        <h1 className="demo-intro-phrase">
          {LINES.map((line, lineIndex) => (
            <span key={lineIndex} className="demo-intro-line">
              {line.map((group, groupIndex) => (
                <span
                  key={groupIndex}
                  className={cn(group.glow && "demo-intro-glow")}
                >
                  {group.words.map(({ word, index }, position) => (
                    <span key={word}>
                      <span
                        ref={(node) => {
                          wordRefs.current[index] = node;
                        }}
                        className="demo-intro-word hero-title-live"
                      >
                        {word}
                      </span>
                      {position < group.words.length - 1 ? " " : null}
                    </span>
                  ))}
                  {groupIndex < line.length - 1 ? " " : null}
                </span>
              ))}
            </span>
          ))}
        </h1>

        <div ref={cueRef} className="demo-intro-cue" aria-hidden="true">
          <span>Défiler</span>
          <span className="demo-intro-cue-line" />
        </div>
      </div>
    </section>
  );
}
