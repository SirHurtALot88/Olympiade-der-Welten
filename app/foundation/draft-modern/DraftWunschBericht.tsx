"use client";

/**
 * WUNSCHLISTE IM DRAFT (24.12.): das Fenster während des Laufs und die kurze Liste am Ende: wen es gab, wer weg ist und an wen.
 */
import { useEffect, useState } from "react";

import type { KiFortschritt } from "./ki-fortschritt";
import { kiFortschrittText } from "./ki-fortschritt";
import type { DraftKontext } from "./draft-kontext";
import { de, rundePick } from "./draft-format";
import { saisonsText } from "@/lib/contracts/vertragsende";
import { wunschZeilen, WUNSCH_HALT_TEXT, WUNSCH_SPERRE_TEXT } from "./wunsch-zeilen";
import { TeamLink } from "@/components/foundation/broadcast";

export function WunschLaeuftFenster({ k, fortschritt, onStopp }: { k: DraftKontext; fortschritt: KiFortschritt | null; onStopp: () => void }) {
  const mein = k.ansicht.mein!;
  const bekannt = mein.wunschliste.lauf?.picks.map((p) => p.playerId) ?? [];
  const neu = (fortschritt?.wunschPicks ?? []).filter((p) => p.teamId === mein.teamId && !bekannt.includes(p.playerId)).map((p) => p.playerId);
  // Frühere Wunsch-Picks desselben Spielstands stehen auch im Fortschritt: nur die seit diesem Start zählen.
  const schonDa = new Set(k.ansicht.verlauf.filter((e) => e.art === "pick").map((e) => e.playerId));
  const namen = [...bekannt, ...neu.filter((id) => !schonDa.has(id))].map((id) => k.spielerName(id));
  return (
    <div className="drf-rechnet" role="status" aria-live="polite" data-testid="draft-wunsch-laeuft">
      <div className="drf-rechnet-karte">
        <span className="drf-rechnet-dreh" aria-hidden />
        <b>Draft läuft mit deiner Wunschliste</b>
        <span>Die KI-Teams picken. An deinem Zug nimmst du automatisch den obersten, der geht.</span>
        {fortschritt ? <span>{kiFortschrittText(fortschritt, k.teamName)}</span> : null}
        <span data-testid="draft-wunsch-bekommen">{namen.length ? <>Bekommen: <strong>{namen.join(", ")}</strong></> : "Noch kein eigener Pick in diesem Durchlauf."}</span>
        <button type="button" className="knopf haupt" onClick={onStopp} data-testid="draft-wunsch-anhalten">Anhalten</button>
      </div>
    </div>
  );
}

export function WunschBericht({ k, onZu }: { k: DraftKontext; onZu: () => void }) {
  const mein = k.ansicht.mein!;
  const lauf = mein.wunschliste.lauf!;
  const zeilen = wunschZeilen(k, mein.wunschliste.reihenfolge);
  const weg = zeilen.filter((z) => z.art === "weg");
  const offen = zeilen.flatMap((z) => (z.art === "frei" && z.sperre ? [{ playerId: z.playerId, sperre: z.sperre }] : []));
  return (
    <div className="drf-start" role="dialog" aria-modal="true" aria-label="Durchlauf beendet" data-testid="draft-wunsch-bericht">
      <div className="drf-start-karte wsl-bericht">
        <small>Draft am Stück</small>
        <h2>{lauf.picks.length === 1 ? "1 Spieler bekommen" : `${lauf.picks.length} Spieler bekommen`}</h2>
        {lauf.halt ? <p>{WUNSCH_HALT_TEXT[lauf.halt]}</p> : null}
        <div className="wsl-bericht-teil">
          {lauf.picks.map((p) => (
            <div key={p.playerId} className="wsl-b">
              <span className="tag g">bekommen</span>
              <b>{k.spielerName(p.playerId)}</b>
              <small>Ablöse {de(p.abloese ?? 0)} C · Gehalt {de(p.gehalt ?? 0)} C{p.laufzeit != null ? ` · ${saisonsText(p.laufzeit)}` : ""}</small>
            </div>
          ))}
          {weg.map((z) => (
            <div key={z.playerId} className="wsl-b">
              <span className="tag w">weg</span>
              <b>{k.spielerName(z.playerId)}</b>
              <small>an <TeamLink id={z.eintrag.teamId} als="span">{k.teamName(z.eintrag.teamId)}</TeamLink> · Pick {rundePick(z.eintrag, k.ansicht.anzeigeVersatz)}</small>
            </div>
          ))}
          {offen.map((z) => (
            <div key={z.playerId} className="wsl-b">
              <span className="tag go">noch frei</span>
              <b>{k.spielerName(z.playerId)}</b>
              <small>{WUNSCH_SPERRE_TEXT[z.sperre]}</small>
            </div>
          ))}
        </div>
        <button type="button" className="knopf haupt" onClick={onZu} data-testid="draft-wunsch-bericht-zu">
          Verstanden
        </button>
      </div>
    </div>
  );
}

/** „Draft abschließen“ (24.12.): der Server rechnet rund 20 s; das Fenster zeigt, dass etwas passiert und wie lange schon. */
export function AbschlussFenster() {
  const [sekunden, setSekunden] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSekunden((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="drf-rechnet" role="status" aria-live="polite" data-testid="draft-abschluss-laeuft">
      <div className="drf-rechnet-karte">
        <span className="drf-rechnet-dreh" aria-hidden />
        <b>Draft wird abgeschlossen …</b>
        <span>Verträge, Gehälter und die Welt der KI-Teams werden fertig gerechnet. Das dauert etwa 20 Sekunden.</span>
        <span>{sekunden} s</span>
      </div>
    </div>
  );
}
