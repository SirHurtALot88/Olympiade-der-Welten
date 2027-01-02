"use client";

/** Linke Spalte der Teamseite eines Auslandsklubs: die Ergebnisse je Spieltag aus der Schnell-Wertung, dazu die Plätze früherer Saisons. */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcPanel } from "@/components/foundation/broadcast";
import type { AuslandTeamSeite } from "@/lib/foundation/team-ausland-modell";

export default function TeamAuslandErgebnisse({
  ergebnisse,
  fruehereSaisons,
  onOpenTeam,
  logoVon,
}: {
  ergebnisse: AuslandTeamSeite["ergebnisse"];
  fruehereSaisons: AuslandTeamSeite["fruehereSaisons"];
  onOpenTeam?: (teamId: string) => void;
  logoVon: (teamId: string) => { src: string | null; initials: string };
}) {
  return (
    <div className="tue-links">
      <BcPanel className="tue-entw" titel="Ergebnisse" kopfInhalt={<span className="tue-hinweis">je Spieltag</span>} data-testid="team-ausland-ergebnisse">
        {fruehereSaisons.length > 0 ? (
          <div className="tue-erg__frueher" title="Platz in der Liga der jeweiligen Saison">
            Frühere Saisons: {fruehereSaisons.map((s) => `S${s.saison} ${s.platz}.`).join(" · ")}
          </div>
        ) : null}
        <div className="tue-erg">
          {ergebnisse.length === 0 ? <p className="tue-leer">Noch kein Spielplan.</p> : null}
          {ergebnisse.map((e) => {
            const lg = logoVon(e.gegner.id);
            const art = !e.gewertet ? "" : e.punkte > e.gegnerPunkte ? " sieg" : e.punkte < e.gegnerPunkte ? " nied" : "";
            return (
              <button type="button" key={e.spieltag} className="tue-erg__zeile" disabled={!onOpenTeam} onClick={() => onOpenTeam?.(e.gegner.id)} title={`Spieltag ${e.spieltag} ${e.heim ? "zu Hause" : "auswärts"} gegen ${e.gegner.name}`}>
                <span>{e.spieltag}</span>
                <OptimizedMediaImage src={lg.src} alt="" className="tue-nr__logo" width={28} height={28} loading="lazy" fallbackLabel={lg.initials} />
                <b>{e.gegner.name}</b>
                <span className={`bc-t r${art}`}>{e.gewertet ? `${e.punkte}:${e.gegnerPunkte}` : "–"}</span>
              </button>
            );
          })}
        </div>
      </BcPanel>
    </div>
  );
}
