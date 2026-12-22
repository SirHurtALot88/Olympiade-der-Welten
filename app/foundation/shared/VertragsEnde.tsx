import { bisEinschlText } from "@/lib/contracts/vertragsende";

/**
 * Das Ende eines Vertrags, wie es überall steht: „bis einschl. S4“ (Chris, 22.12.). Die Endsaison kommt aus `lib/contracts/vertragsende.ts`;
 * ohne Vertrag (`null`) steht `leer`.
 */
export default function VertragsEnde({
  saison,
  leer = "—",
  className,
  title,
  zweiteilig = false,
}: {
  saison: number | null | undefined;
  leer?: string;
  className?: string;
  title?: string;
  /** Kennzahl-Kacheln: „bis einschl.“ klein (`em`), die Saison groß. */
  zweiteilig?: boolean;
}) {
  return (
    <span
      className={className}
      style={{ whiteSpace: "nowrap" }}
      title={title ?? (saison == null ? undefined : `Letzte Vertragssaison: S${saison}`)}
      data-testid="vertragsende"
    >
      {saison == null ? (
        leer
      ) : zweiteilig ? (
        <>
          <em>bis einschl.</em> S{saison}
        </>
      ) : (
        bisEinschlText(saison)
      )}
    </span>
  );
}
