"use client";

/**
 * AUF-/ABSTIEGS-PLAYOFF im Saisonstand (22.12.): vor dem Saisonende die Paarungen nach heutigem Stand, ab dem letzten Spieltag
 * die Duelle mit ihren drei Disziplinen. Jedes Spiel wird auf Knopfdruck auf dem Server gerechnet und in der Arena gezeigt;
 * hier selbst wird nichts gerechnet. Daten aus `lib/season/auf-abstieg.ts` und `seasonState.playoffSerie`.
 */
import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { PlayoffErgebnis, PlayoffSpiel } from "@/app/foundation/season-v2/PlayoffArena";
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import type { PlayoffPaarung } from "@/lib/season/auf-abstieg";
import { PLAYOFF_GLEICHSTAND_REGEL, PLAYOFF_MUEDIGKEIT_REGEL, serienStand } from "@/lib/season/playoff-serie";
import { TeamLink } from "@/components/foundation/broadcast";

export type PlayoffTeamKopf = { teamName: string; teamCode: string | null; logoUrl: string | null };

/** Was die Seite braucht, um Spiele zu rechnen und zu zeigen (fehlt = nur Anzeige). */
export type PlayoffArenaZugang = {
  gameState: GameState;
  saveId: string;
  /** Aktives Manager-Team. */
  teamId: string | null;
  /** Alle von Menschen geführten Teams: deren Duelle spielt nur ein Beteiligter. */
  menschTeamIds: ReadonlySet<string>;
  withRoomBody: <T extends Record<string, unknown>>(body: T) => Record<string, unknown>;
  neuLaden: () => Promise<unknown>;
};

export default function SaisonstandPlayoff({
  paarungen,
  serie,
  arena,
  teamVon,
  disziplinName,
  eigeneTeamId,
  onTeam,
}: {
  paarungen: readonly PlayoffPaarung[];
  serie?: readonly PlayoffArenaDuell[] | null;
  arena?: PlayoffArenaZugang | null;
  teamVon: (teamId: string) => PlayoffTeamKopf | null;
  disziplinName: (disziplinId: string) => string;
  eigeneTeamId: string | null;
  onTeam: (teamId: string) => void;
}) {
  const [ansicht, setAnsicht] = useState<{ art: "spiel"; duellNr: number; spielIndex: number } | { art: "ergebnis" } | null>(null);
  const [laeuft, setLaeuft] = useState<number | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  if (paarungen.length === 0) return null;
  const serien = (serie ?? []).map((d) => ({ d, s: serienStand(d.liga1TeamId, d.liga2TeamId, d.spiele) }));
  const inSerie = serien.length > 0;
  const gespielt = inSerie ? serien.every((x) => x.s.siegerTeamId) : paarungen.every((p) => p.ergebnis);
  const code = (teamId: string) => teamVon(teamId)?.teamCode ?? teamVon(teamId)?.teamName ?? teamId;

  async function spiele(duellNr: number, spielIndex: number) {
    if (!arena?.teamId) return;
    setLaeuft(duellNr);
    setFehler(null);
    try {
      const antwort = await fetch("/api/season/playoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(arena.withRoomBody({ saveId: arena.saveId, teamId: arena.teamId, duellNr, spielIndex })),
      });
      const inhalt = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (inhalt.error === "playoff_aufstellung_fehlt") {
        setFehler("Erst aufstellen: „Weiter“ führt in die Einsatzliste.");
        return;
      }
      if (!antwort.ok || !inhalt.success) throw new Error(inhalt.error ?? `HTTP ${antwort.status}`);
      await arena.neuLaden();
      setAnsicht({ art: "spiel", duellNr, spielIndex });
    } catch (e) {
      console.error(e);
      setFehler("Das Spiel konnte nicht gerechnet werden. Bitte noch einmal versuchen.");
    } finally {
      setLaeuft(null);
    }
  }

  const seite = (p: PlayoffPaarung, teamId: string, liga: 1 | 2, rang: number, sieger: string | null) => {
    const team = teamVon(teamId);
    const stand = sieger ? (sieger === teamId ? " is-sieger" : " is-verlierer") : "";
    return (
      <button type="button" className={`ssm-po__team${stand}${teamId === eigeneTeamId ? " is-eigen" : ""}`} onClick={() => onTeam(teamId)}>
        <TeamLink id={teamId} als="span">
          <OptimizedMediaImage className="ssm-po__logo" src={team?.logoUrl} alt="" fallbackLabel={team?.teamCode ?? teamId} />
        </TeamLink>
        <b><TeamLink id={teamId} als="span">{team?.teamName ?? teamId}</TeamLink></b>
        <small>Liga {liga} · {rang}.</small>
      </button>
    );
  };

  const offeneSpiele = (d: PlayoffArenaDuell, sieger: string | null, naechstes: number | null) => {
    const beteiligt = [d.liga1TeamId, d.liga2TeamId].filter((id) => arena?.menschTeamIds.has(id));
    const darf = Boolean(arena?.teamId) && (beteiligt.length === 0 || beteiligt.includes(arena!.teamId!));
    return (
      <>
        <ol className="ssm-po__spiele">
          {d.disziplinen.map((disziplinId, i) => {
            const spiel = d.spiele[i];
            return (
              <li key={disziplinId}>
                <span>{i + 1}. {disziplinName(disziplinId)}</span>
                {spiel ? (
                  <>
                    <b>{spiel.punkteLiga1.toLocaleString("de-DE")}:{spiel.punkteLiga2.toLocaleString("de-DE")}{spiel.siegerTeamId ? "" : " Remis"}</b>
                    {arena ? (
                      <button type="button" className="ssm-po__ansehen" onClick={() => setAnsicht({ art: "spiel", duellNr: d.nr, spielIndex: i })}>
                        ansehen
                      </button>
                    ) : null}
                  </>
                ) : (
                  <b className="ssm-po__offen">{sieger ? "entfällt" : "offen"}</b>
                )}
              </li>
            );
          })}
        </ol>
        {naechstes != null && darf ? (
          <button
            type="button"
            className={`ssm-po__spielen${beteiligt.includes(arena!.teamId!) ? " is-eigen" : ""}`}
            disabled={laeuft != null}
            onClick={() => void spiele(d.nr, naechstes)}
            data-testid="ssm-playoff-spielen"
          >
            {laeuft === d.nr ? "Wird gespielt …" : `Spiel ${naechstes + 1} in der Arena`}
          </button>
        ) : null}
      </>
    );
  };

  const offen = ansicht?.art === "spiel" ? serie?.find((d) => d.nr === ansicht.duellNr) : null;

  return (
    <div className="ssm-po" data-testid="ssm-playoff">
      <h3 className="bc-gk">{gespielt ? "Auf-/Abstiegs-Playoff · Ergebnis" : inSerie ? "Auf-/Abstiegs-Playoff" : "Playoff nach heutigem Stand"}</h3>
      {paarungen.map((p) => {
        const x = serien.find((y) => y.d.nr === p.nr);
        const siegeLiga1 = x ? x.s.siegeLiga1 : p.ergebnis?.siegeLiga1;
        const siegeLiga2 = x ? x.s.siegeLiga2 : p.ergebnis?.siegeLiga2;
        const sieger = x ? x.s.siegerTeamId : (p.ergebnis?.siegerTeamId ?? null);
        return (
          <article key={p.nr} className="ssm-po__duell" data-testid="ssm-playoff-duell">
            <div className="ssm-po__par">
              {seite(p, p.liga1TeamId, 1, p.liga1Rang, sieger)}
              <span className="ssm-po__stand bc-t">{siegeLiga1 != null ? `${siegeLiga1}:${siegeLiga2}` : "vs"}</span>
              {seite(p, p.liga2TeamId, 2, p.liga2Rang, sieger)}
            </div>
            {x ? (
              offeneSpiele(x.d, x.s.siegerTeamId, x.s.naechstesSpiel)
            ) : p.ergebnis ? (
              <ul className="ssm-po__spiele">
                {p.ergebnis.spiele.map((s) => (
                  <li key={s.disziplinId}>
                    <span>{disziplinName(s.disziplinId)}</span>
                    <b>{s.siegerTeamId ? code(s.siegerTeamId) : "Remis"}</b>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        );
      })}
      {fehler ? <p className="ssm-po__fehler" role="alert">{fehler}</p> : null}
      {inSerie && gespielt && arena ? (
        <button type="button" className="ssm-po__spielen" onClick={() => setAnsicht({ art: "ergebnis" })} data-testid="ssm-playoff-ergebnisbild">
          Auf- und Absteiger zeigen
        </button>
      ) : null}
      <p className="ssm-po__hinweis">
        {gespielt
          ? "Der Sieger spielt nächste Saison in Liga 1."
          : inSerie
            ? `Best of 3, der Sieger spielt in Liga 1. ${PLAYOFF_GLEICHSTAND_REGEL} ${PLAYOFF_MUEDIGKEIT_REGEL} Offene Spiele laufen spätestens beim Saisonwechsel.`
            : "Gespielt wird nach dem letzten Spieltag: Best of 3 mit drei ausgelosten Disziplinen. Der Sieger spielt in Liga 1."}
      </p>
      {arena && offen && ansicht?.art === "spiel" && offen.spiele[ansicht.spielIndex] ? (
        <PlayoffSpiel
          gameState={arena.gameState}
          saveId={arena.saveId}
          eigenesTeamId={arena.teamId}
          duell={offen}
          spielIndex={ansicht.spielIndex}
          teamVon={teamVon}
          disziplinName={disziplinName}
          onZurueck={() => setAnsicht(null)}
          onFertig={() => setAnsicht(gespielt ? { art: "ergebnis" } : null)}
        />
      ) : null}
      {arena && ansicht?.art === "ergebnis" && serie ? (
        <PlayoffErgebnis
          gameState={arena.gameState}
          eigenesTeamId={arena.teamId}
          duelle={serie}
          teamVon={teamVon}
          disziplinName={disziplinName}
          onZurueck={() => setAnsicht(null)}
        />
      ) : null}
    </div>
  );
}
