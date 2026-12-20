"use client";

/* ------------------------------------------------------------------ *
 * Un téléphone haut de gamme, générique : aucune marque, aucun logo.
 *
 * Tout est dimensionné en pourcentages de la largeur du cadre, pour
 * que l'appareil reste juste à n'importe quelle taille de carte. Les
 * proportions suivent celles d'un vrai appareil : rapport 1 pour
 * 2,06, coins extérieurs à 17 % de la largeur, écran aux coins
 * concentriques, et une lunette noire fine et régulière.
 * ------------------------------------------------------------------ */

export function PhoneMock({
  children,
  statusDark,
}: {
  children: React.ReactNode;
  /** Haut de la vidéo clair : la barre d'état passe en noir. */
  statusDark?: boolean;
}) {
  return (
    <span className="phone" data-status={statusDark ? "dark" : undefined}>
      {/* Tranche de titane : clair sur les arêtes, sombre au centre. */}
      <span className="phone-rail" aria-hidden="true" />

      {/* Boutons : volume et action à gauche, alimentation à droite. */}
      <span className="phone-key phone-key-action" aria-hidden="true" />
      <span className="phone-key phone-key-up" aria-hidden="true" />
      <span className="phone-key phone-key-down" aria-hidden="true" />
      <span className="phone-key phone-key-power" aria-hidden="true" />

      <span className="phone-bezel">
        <span className="phone-screen">
          {children}

          {/* Barre d'état : heure à gauche, réseau et batterie à droite. */}
          <span className="phone-status" aria-hidden="true">
            <span className="phone-time">9:41</span>
            <svg
              className="phone-icons"
              viewBox="0 0 46 12"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="0" y="7.5" width="2.6" height="4.5" rx="0.8" />
              <rect x="4.2" y="5.5" width="2.6" height="6.5" rx="0.8" />
              <rect x="8.4" y="3.2" width="2.6" height="8.8" rx="0.8" />
              <rect x="12.6" y="1" width="2.6" height="11" rx="0.8" />
              <path d="M19.4 4.2a7.6 7.6 0 0 1 9.4 0l-4.7 5.9z" />
              <rect
                x="32.5"
                y="2.2"
                width="11.4"
                height="7.6"
                rx="2.3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                opacity="0.55"
              />
              <rect x="34" y="3.7" width="7.2" height="4.6" rx="1.2" />
              <path
                d="M45 4.8v2.4a1.9 1.9 0 0 0 0-2.4z"
                opacity="0.55"
              />
            </svg>
          </span>

          {/* Îlot de caméra, posé sur l'écran. */}
          <span className="phone-island" aria-hidden="true">
            <span className="phone-lens" />
          </span>

          {/* Voile de verre : un reflet en diagonale, à peine visible. */}
          <span className="phone-glass" aria-hidden="true" />

          {/* Barre d'accueil. */}
          <span className="phone-home" aria-hidden="true" />
        </span>
      </span>
    </span>
  );
}
