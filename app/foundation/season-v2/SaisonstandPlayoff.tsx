"use client";

/**
 * AUF-/ABSTIEGS-PLAYOFF im Saisonstand (22.12.): vor dem Saisonende die Paarungen nach heutigem Stand, danach je Duell das
 * Ergebnis mit den ausgelosten Disziplinen. Die Daten kommen aus `lib/season/auf-abstieg.ts`, hier wird nichts gerechnet.
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { PlayoffPaarung } from "@/lib/season/auf-abstieg";

export type PlayoffTeamKopf = { teamName: string; teamCode: string | null; logoUrl: string | null };

export default function SaisonstandPlayoff({
  paarungen,
  teamVon,
  disziplinName,
  eigeneTeamId,
  onTeam,
}: {
  paarungen: readonly PlayoffPaarung[];
  teamVon: (teamId: string) => PlayoffTeamKopf | null;
  disziplinName: (disziplinId: string) => string;
  eigeneTeamId: string | null;
  onTeam: (teamId: string) => void;
}) {
  if (paarungen.length === 0) return null;
  const gespielt = paarungen.every((p) => p.ergebnis);
  const seite = (p: PlayoffPaarung, teamId: string, liga: 1 | 2, rang: number) => {
    const team = teamVon(teamId);
    const stand = p.ergebnis ? (p.ergebnis.siegerTeamId === teamId ? " is-sieger" : " is-verlierer") : "";
    return (
      <button type="button" className={`ssm-po__team${stand}${teamId === eigeneTeamId ? " is-eigen" : ""}`} onClick={() => onTeam(teamId)}>
        <OptimizedMediaImage className="ssm-po__logo" src={team?.logoUrl} alt="" fallbackLabel={team?.teamCode ?? teamId} />
        <b>{team?.teamName ?? teamId}</b>
        <small>Liga {liga} · {rang}.</small>
      </button>
    );
  };
  return (
    <div className="ssm-po" data-testid="ssm-playoff">
      <h3 className="bc-gk">{gespielt ? "Auf-/Abstiegs-Playoff · Ergebnis" : "Playoff nach heutigem Stand"}</h3>
      {paarungen.map((p) => (
        <article key={p.nr} className="ssm-po__duell" data-testid="ssm-playoff-duell">
          <div className="ssm-po__par">
            {seite(p, p.liga1TeamId, 1, p.liga1Rang)}
            <span className="ssm-po__stand bc-t">{p.ergebnis ? `${p.ergebnis.siegeLiga1}:${p.ergebnis.siegeLiga2}` : "vs"}</span>
            {seite(p, p.liga2TeamId, 2, p.liga2Rang)}
          </div>
          {p.ergebnis ? (
            <ul className="ssm-po__spiele">
              {p.ergebnis.spiele.map((s) => (
                <li key={s.disziplinId}>
                  <span>{disziplinName(s.disziplinId)}</span>
                  <b>{teamVon(s.siegerTeamId)?.teamCode ?? teamVon(s.siegerTeamId)?.teamName ?? s.siegerTeamId}</b>
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
      <p className="ssm-po__hinweis">
        {gespielt
          ? "Der Sieger spielt nächste Saison in Liga 1."
          : "Gespielt wird nach dem letzten Spieltag: Best of 3 mit drei ausgelosten Disziplinen. Der Sieger spielt in Liga 1."}
      </p>
    </div>
  );
}
