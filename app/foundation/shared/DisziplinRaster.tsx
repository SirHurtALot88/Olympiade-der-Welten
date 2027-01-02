/**
 * Alle Disziplinen auf einen Blick, nach den vier Bereichen sortiert. Derselbe Baustein im Scout-Bericht (vier Spalten) und
 * im Draft beim gewählten Spieler (zwei Spalten); was rechts vom Namen steht, liefert die Seite.
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import "./disziplin-raster.css";

const BEREICHE = ["power", "speed", "mental", "social"] as const;

export type RasterZeile = { id: string; name: string; kategorie: string; inhalt: React.ReactNode };

export function DisziplinRaster({ zeilen, kopf, className, testid }: { zeilen: readonly RasterZeile[]; /** Spaltenköpfe über den beiden oberen Blöcken (zweispaltige Ansicht). */ kopf?: React.ReactNode; className?: string; testid?: string }) {
  return (
    <div className={`dzr${className ? ` ${className}` : ""}`} data-testid={testid}>
      {BEREICHE.map((bereich, i) => (
        <div key={bereich} className={`dzr-bereich is-${bereich}`}>
          {kopf && i < 2 ? <div className="dzr-z dzr-kopf">{kopf}</div> : null}
          {zeilen
            .filter((x) => x.kategorie === bereich)
            .map((x) => (
              <div className="dzr-z" key={x.id}>
                <DisziplinIkon disciplineId={x.id} size="1.25em" rand="0" />
                <span title={x.name}>{x.name}</span>
                {x.inhalt}
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}
