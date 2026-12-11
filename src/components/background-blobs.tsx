import { cn } from "@/lib/cn";

/**
 * Nappe d'ambiance fixe : trois masses beige floutées qui dérivent sur
 * des trajets désaccordés, et une grille de points fine par-dessus.
 * Seul `transform` est animé — le flou est rasterisé une fois.
 *
 * `density="light"` retire la troisième masse sous 640 px. Les pages
 * longues et chargées en images — /demo et ses captures — n'ont pas de
 * quoi payer trois flous de 52 px sur un téléphone. L'accueil garde
 * `full` : son apparence ne change pas.
 *
 * `waves` ajoute la nappe verte, jusqu'ici réservée à la carte du
 * tableau de bord. Sur /demo elle passe en fond de page : les dalles
 * de verre ne montrent que ce qui court derrière elles, et du beige
 * seul donnerait un verre terne. L'accueil ne la demande pas.
 */
export function BackgroundBlobs({
  density = "full",
  waves = false,
}: {
  density?: "full" | "light";
  waves?: boolean;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div className="blob blob-a -left-[14vw] -top-[18vh] h-[clamp(340px,52vw,760px)] w-[clamp(340px,52vw,760px)] opacity-80" />
      <div className="blob blob-b -right-[16vw] top-[38vh] h-[clamp(300px,44vw,660px)] w-[clamp(300px,44vw,660px)] opacity-70" />
      <div
        className={cn(
          "blob blob-c bottom-[-22vh] left-[22vw] h-[clamp(280px,40vw,620px)] w-[clamp(280px,40vw,620px)] opacity-60",
          density === "light" && "hidden sm:block",
        )}
      />

      {waves ? (
        <>
          <div className="ve-wave ve-wave-1 -left-[10vw] top-[10vh] h-[42vh] w-[38vw] bg-[#7FC8A0] opacity-[0.18]" />
          <div className="ve-wave ve-wave-2 right-[2vw] top-[42vh] h-[46vh] w-[32vw] bg-[#5FBF97] opacity-[0.14]" />
          <div className="ve-wave ve-wave-3 bottom-[-12vh] left-[28vw] h-[40vh] w-[36vw] bg-[#A8DCBE] opacity-[0.2]" />
        </>
      ) : null}

      {/* Au-dessus des blobs : la trame reste lisible là où le beige
          s'épaissit. */}
      <div className="dot-grid" />
    </div>
  );
}
