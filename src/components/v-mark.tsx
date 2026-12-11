"use client";

import { useId } from "react";

/* ------------------------------------------------------------------ *
 * Le V du logo, seul, sans le mot « VISION ESTATE ».
 *
 * Le tracé reprend le logo au pixel près : ne touchez pas aux
 * coordonnées. Les trois traits portent `pathLength={1}`, ce qui
 * normalise leur longueur à 1 quelle que soit leur longueur réelle —
 * un `stroke-dashoffset` qui va de 1 à 0 les dessine donc tous à la
 * même vitesse apparente, sans avoir à mesurer quoi que ce soit.
 *
 * Le troisième trait est détouré pour ne pas déborder de la branche
 * gauche. Deux V sur la même page auraient deux `clipPath` au même
 * identifiant, et le second effacerait le premier : d'où `useId`.
 *
 * La couleur passe par `currentColor` : la teinte exacte du logo
 * (#404964) est posée par le CSS, selon l'usage.
 * ------------------------------------------------------------------ */
export function VMark({ className }: { className?: string }) {
  const id = useId();

  return (
    <svg
      className={className}
      viewBox="0 0 298 236"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={id}>
          <polygon points="0,-10 262,-10 97,246 0,246" />
        </clipPath>
      </defs>

      <g stroke="currentColor" strokeLinejoin="miter" strokeLinecap="butt">
        <path
          className="v-trait v-trait-1"
          pathLength={1}
          strokeWidth={17}
          d="M21 21 L144.5 215.5"
        />
        <path
          className="v-trait v-trait-2"
          pathLength={1}
          strokeWidth={17}
          d="M144.5 215.5 L269.5 21"
        />
        <path
          className="v-trait v-trait-3"
          pathLength={1}
          strokeWidth={16}
          clipPath={`url(#${id})`}
          d="M21 21.5 H93 L172 148"
        />
      </g>

      <g fill="currentColor">
        <circle className="v-point v-point-1" cx="21" cy="21" r="20" />
        <circle className="v-point v-point-2" cx="272" cy="21" r="20" />
        <circle className="v-point v-point-3" cx="144.5" cy="215.5" r="20.5" />
      </g>
    </svg>
  );
}
