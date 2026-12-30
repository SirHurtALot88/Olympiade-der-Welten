import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";

type Eintrag = { seasonId: string; className: string; previousClassName?: string | null; reason: string; begruendung?: string | null };

/** KLASSEN-AUSGLEICH in der Akte: jeder Klassenwechsel mit alter und neuer Klasse und dem Grund. */
export function KlassenwechselListe({ eintraege }: { eintraege: Eintrag[] }) {
  return (
    <ul className="kr-klassen">
      {[...eintraege].reverse().map((e) => (
        <li key={`${e.seasonId}-${e.className}`}>
          <span>nach Saison {e.seasonId.match(/(\d+)$/)?.[1]}</span>
          <span className="kr-klassen-weg">
            <KlassenFarbTag className={e.previousClassName ?? null} mitAchse={false} /> → <KlassenFarbTag className={e.className} mitAchse={false} />
          </span>
          {e.begruendung ? <small>{e.begruendung}</small> : null}
        </li>
      ))}
    </ul>
  );
}
