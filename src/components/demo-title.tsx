"use client";

import { useRef, useState } from "react";

/* ------------------------------------------------------------------ *
 * Le titre de /demo.
 *
 * Le texte est rendu par le serveur et l'entrée est entièrement en
 * CSS : rien n'attend le JavaScript pour s'afficher. Le composant ne
 * fait qu'une chose, à la toute fin de la séquence — rendre la
 * promotion en couche que le flou avait rendue nécessaire.
 * ------------------------------------------------------------------ */
export function DemoTitle() {
  const ref = useRef<HTMLHeadingElement>(null);
  const [settled, setSettled] = useState(false);

  return (
    <h1
      ref={ref}
      className="demo-title hero-title-live"
      data-settled={settled ? "true" : undefined}
      onAnimationEnd={(event) => {
        // Le halo a sa propre animation, qui remonte jusqu'ici : on ne
        // réagit qu'à celle du titre.
        if (event.animationName === "demo-title-in") setSettled(true);
      }}
    >
      Ils nous ont fait <span className="demo-title-glow">confiance</span>
    </h1>
  );
}
