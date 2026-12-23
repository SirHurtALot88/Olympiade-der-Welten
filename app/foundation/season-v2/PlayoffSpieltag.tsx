"use client";

/**
 * DER PLAYOFF-SPIELTAG (22.12., „ein Extra-Spieltag“): liegt über der Seite, wenn „Weiter“ oder die Einsatzliste ins Playoff
 * führen. Nächstes Spiel rechnen (Server), in der Arena zeigen, danach Entscheidung aufstellen oder Ergebnis. Die Aufstellung
 * selbst ist die normale Einsatzliste.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { PlayoffErgebnis, PlayoffSpiel } from "@/app/foundation/season-v2/PlayoffArena";
import type { PlayoffArenaZugang, PlayoffTeamKopf } from "@/app/foundation/season-v2/SaisonstandPlayoff";
import "@/app/foundation/season-v2/saisonstand-modern.css";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { playoffLage } from "@/lib/season/playoff-lage";
import { serienStand } from "@/lib/season/playoff-serie";

type Ansicht = { art: "weiter" } | { art: "laeuft" } | { art: "spiel"; duellNr: number; spielIndex: number } | { art: "ergebnis" } | { art: "meldung"; text: string };

export default function PlayoffSpieltag({
  gameState,
  saveId,
  teamId,
  withRoomBody,
  neuLaden,
  onAufstellen,
  onSchliessen,
}: Omit<PlayoffArenaZugang, "menschTeamIds"> & {
  /** Die eigene Aufstellung für den nächsten Teil fehlt: in die Einsatzliste. */
  onAufstellen: () => void;
  onSchliessen: () => void;
}) {
  const [ansicht, setAnsicht] = useState<Ansicht>({ art: "weiter" });
  const laeuft = useRef(false);
  const serie = gameState.seasonState.playoffSerie?.duelle ?? [];

  const teamVon = (id: string): PlayoffTeamKopf | null => {
    const team = gameState.teams.find((t) => t.teamId === id);
    return team ? { teamName: team.name, teamCode: team.shortCode, logoUrl: getTeamLogoModel(team, { variant: "thumb" }).src } : null;
  };
  const disziplinName = (id: string) => gameState.disciplines?.find((d) => d.id === id)?.name ?? id;

  async function rechne(body: Record<string, unknown>) {
    const antwort = await fetch("/api/season/playoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withRoomBody({ saveId, teamId, ...body })),
    });
    const inhalt = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string; neuGepaart?: boolean };
    if (!antwort.ok || !inhalt.success) throw new Error(inhalt.error ?? `HTTP ${antwort.status}`);
    await neuLaden();
    return inhalt.neuGepaart === true;
  }

  useEffect(() => {
    if (ansicht.art !== "weiter" || laeuft.current) return;
    const lage = playoffLage(gameState, teamId);
    if (!lage) return setAnsicht({ art: "meldung", text: "Gerade gibt es kein offenes Playoff." });
    if (lage.art === "aufstellen") return onAufstellen();
    if (lage.art === "wartet") {
      return setAnsicht({ art: "meldung", text: `${teamVon(lage.aufTeamId)?.teamName ?? lage.aufTeamId} hat noch nicht aufgestellt. Das Playoff geht weiter, sobald die Aufstellung da ist.` });
    }
    if (lage.art === "ergebnis" && !lage.offen) return setAnsicht({ art: "ergebnis" });
    laeuft.current = true;
    setAnsicht({ art: "laeuft" });
    const oder = (naechste: () => void) => (neuGepaart: boolean) =>
      neuGepaart
        ? setAnsicht({ art: "meldung", text: "Die Paarungen wurden nach der Endtabelle neu gebildet. Bitte schließen und noch einmal auf Weiter." })
        : naechste();
    const lauf =
      lage.art === "spielen"
        ? rechne({ duellNr: lage.duellNr, spielIndex: lage.spielIndex }).then(
            oder(() => setAnsicht({ art: "spiel", duellNr: lage.duellNr, spielIndex: lage.spielIndex })),
          )
        : rechne({ rest: true }).then(oder(() => setAnsicht({ art: "ergebnis" })));
    void lauf
      .catch((fehler) => {
        console.error(fehler);
        setAnsicht({ art: "meldung", text: "Das Spiel konnte nicht gerechnet werden. Bitte noch einmal versuchen." });
      })
      .finally(() => {
        laeuft.current = false;
      });
    // `rechne`, `teamVon` und `onAufstellen` sind je Render neu; entscheidend sind Ansicht und Spielstand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ansicht.art, gameState, teamId]);

  const duell = ansicht.art === "spiel" ? serie.find((d) => d.nr === ansicht.duellNr) : null;

  if (ansicht.art === "spiel" && duell?.spiele[ansicht.spielIndex]) {
    return (
      <PlayoffSpiel
        gameState={gameState}
        saveId={saveId}
        eigenesTeamId={teamId}
        duell={duell}
        spielIndex={ansicht.spielIndex}
        teamVon={teamVon}
        disziplinName={disziplinName}
        onZurueck={onSchliessen}
        onFertig={() => {
          // Angesehenes früheres Spiel: zurück zum Ergebnis, sonst geht es mit dem Extra-Spieltag weiter.
          const entschieden = serienStand(duell.liga1TeamId, duell.liga2TeamId, duell.spiele).siegerTeamId != null;
          const zuletzt = ansicht.spielIndex === duell.spiele.length - 1;
          setAnsicht(entschieden && !zuletzt ? { art: "ergebnis" } : { art: "weiter" });
        }}
      />
    );
  }

  if (ansicht.art === "ergebnis") {
    return (
      <PlayoffErgebnis
        gameState={gameState}
        eigenesTeamId={teamId}
        duelle={serie}
        teamVon={teamVon}
        disziplinName={disziplinName}
        onZurueck={onSchliessen}
        zurueckText="Weiter"
        onAnsehen={(duellNr, spielIndex) => setAnsicht({ art: "spiel", duellNr, spielIndex })}
      />
    );
  }

  return createPortal(
    <div className="bc ssm-poa ssm-poa--ergebnis" role="dialog" aria-label="Auf-/Abstiegs-Playoff" data-testid="playoff-spieltag">
      <header>
        <h2>Auf-/Abstiegs-Playoff</h2>
        <button type="button" className="ssm-poa__zurueck" onClick={onSchliessen}>
          Schließen
        </button>
      </header>
      <p className="ssm-poa__regel">{ansicht.art === "meldung" ? ansicht.text : "Das Spiel wird gerechnet …"}</p>
    </div>,
    document.body,
  );
}
