import type { CSSProperties } from "react";
import Image from "next/image";
import { DEMO_SITES, displayDomain, type DemoSite } from "@/data/demo-sites";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ *
 * Le mur : trois rangées de fenêtres de navigateur qui défilent en
 * boucle, en sens alternés.
 *
 * Tout est en CSS — `transform` sur un rail, rien d'autre. Pas de
 * librairie d'animation et pas d'iframe : sept pages tierces chargées
 * en direct coûteraient plus cher que l'accueil entier, et seraient à
 * la merci de leurs propres scripts.
 * ------------------------------------------------------------------ */

/**
 * Chaque rangée part à un index différent de la liste, et celle du
 * milieu la remonte à l'envers. C'est ce qui fait l'effet d'abondance :
 * sans ce décalage, les trois rangées afficheraient la même séquence et
 * un même site se retrouverait aligné avec lui-même.
 */
function arrange(sites: DemoSite[], offset: number, reversed: boolean) {
  const ordered = reversed ? [...sites].reverse() : sites;
  const start = offset % ordered.length;
  return [...ordered.slice(start), ...ordered.slice(0, start)];
}

/**
 * `delay` est négatif : chaque rangée entre en scène au milieu de son
 * trajet. Sans lui, les trois partent alignées et la pièce centrale se
 * retrouve empilée sur elle-même au chargement — précisément ce que le
 * décalage des ordres cherche à éviter.
 *
 * Les offsets sont choisis pour que la carte d'ami tombe à un rang
 * différent dans chaque rangée (5e, 7e, 3e).
 */
const ROWS = [
  {
    offset: 0,
    reversed: false,
    direction: "left",
    duration: "68s",
    delay: "0s",
    shift: "0px",
  },
  {
    offset: 3,
    reversed: true,
    direction: "right",
    duration: "86s",
    delay: "-31s",
    shift: "14px",
  },
  {
    offset: 2,
    reversed: false,
    direction: "left",
    duration: "74s",
    delay: "-49s",
    shift: "-8px",
  },
] as const;

function Card({
  site,
  /** Rangée visible au chargement : ses images ne sont pas différées. */
  eager,
  /** Copie de boucle : muette pour les lecteurs d'écran, hors tabulation. */
  duplicate,
}: {
  site: DemoSite;
  eager: boolean;
  duplicate: boolean;
}) {
  return (
    <a
      href={site.url}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={duplicate ? -1 : undefined}
      aria-hidden={duplicate || undefined}
      className={cn("site-card group", site.feature && "site-card-feature")}
    >
      <figure className="site-card-frame">
        <div className="site-card-bar">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="site-card-dot" />
            <span className="site-card-dot" />
            <span className="site-card-dot" />
          </span>
          <span className="truncate rounded-pill border border-line bg-page/70 px-2.5 py-1 text-[0.68rem] leading-none text-muted">
            {displayDomain(site.url)}
          </span>
        </div>

        <div className="site-card-shot">
          {/* Dimensions déclarées : la place de l'image est réservée
              avant son arrivée, la rangée ne sursaute pas. `sizes` les
              borne à la largeur réelle d'une carte — sans lui, les
              1600 px de la capture partiraient sur le réseau. */}
          <Image
            src={site.image}
            alt={duplicate ? "" : site.alt}
            width={1600}
            height={1000}
            sizes="(min-width: 768px) 650px, 360px"
            priority={eager}
            loading={eager ? "eager" : "lazy"}
          />
          <span className="site-card-cue" aria-hidden="true">
            <span>Voir le site</span>
          </span>
        </div>
      </figure>

      <figcaption className="mt-2.5 flex items-baseline gap-2 px-0.5 text-[0.78rem] leading-tight">
        <span className="truncate font-medium text-ink">{site.name}</span>
        <span className="shrink-0 text-muted/80">{site.city}</span>
      </figcaption>
    </a>
  );
}

function Row({
  sites,
  direction,
  duration,
  delay,
  shift,
  eager,
}: {
  sites: DemoSite[];
  direction: "left" | "right";
  duration: string;
  /** Retard négatif : la rangée démarre au milieu de son trajet. */
  delay: string;
  /** Léger décalage vertical : les rangées ne sont pas sur une grille. */
  shift: string;
  eager: boolean;
}) {
  const style = {
    "--wall-duration": duration,
    "--wall-delay": delay,
  } as CSSProperties;

  const track = (duplicate: boolean) => (
    <div
      className="site-wall-track"
      data-direction={direction}
      style={style}
      aria-hidden={duplicate || undefined}
    >
      {sites.map((site) => (
        <Card
          key={`${site.slug}-${duplicate ? "copy" : "lead"}`}
          site={site}
          eager={eager}
          duplicate={duplicate}
        />
      ))}
    </div>
  );

  return (
    <div className="site-wall" style={{ transform: `translateY(${shift})` }}>
      {track(false)}
      {track(true)}
    </div>
  );
}

export function DemoWall() {
  const sites = DEMO_SITES.filter((site) => site.visible);

  return (
    <div
      // Les mesures des cartes et des écarts vivent ici : une seule
      // valeur à régler par palier, que la carte soit normale ou
      // agrandie.
      className="flex flex-col gap-5 [--card-w:280px] [--wall-gap:1rem] sm:[--card-w:360px] md:gap-7 md:[--card-w:clamp(420px,32vw,520px)] md:[--wall-gap:1.5rem]"
    >
      {ROWS.map((row, index) => (
        <div
          key={index}
          // Trois rangées sur desktop, deux sur mobile. La troisième
          // est masquée sous md ; ses images étant en `lazy`, elles ne
          // sont pas téléchargées tant que la rangée ne s'affiche pas.
          className={index === 2 ? "hidden md:block" : undefined}
        >
          <Row
            sites={arrange(sites, row.offset, row.reversed)}
            direction={row.direction}
            duration={row.duration}
            delay={row.delay}
            shift={row.shift}
            eager={index === 0}
          />
        </div>
      ))}
    </div>
  );
}
