"use client";

/**
 * OFFICE (Mockup public/mockups/office-neu-22-12/office.html, Chris 22.12.: „Office ist freigegeben. Bau das.“).
 * Die sechs Kacheln sind die Reiter (Vorstand, Gespräch, Budget, Prämien, Bilanz, Kabine), jede zeigt schon ihren wichtigsten Wert;
 * die gewählte Ansicht steht darunter, ohne Schublade. Neu gestaltet ist die Ansicht Vorstand; die anderen fünf zeigen ihren bisherigen
 * Inhalt im neuen Rahmen. Alle Zahlen kommen aus `buildOfficeModell`.
 * Mehrspieler: das Team kommt aus dem aktiven Manager, jeder Schreibweg läuft serverseitig durch `authorizeServerRoomWrite`.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { GameState, VorstandBitteArt } from "@/lib/data/olyDataTypes";
import { buildOfficeModell } from "@/lib/finance/office-modell";
import { gehaltsWunschFuer } from "@/lib/finance/liga-geld";
import { lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { toepfeAbSaison1 } from "@/lib/resolve/wirtschafts-regeln";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { vorstandFordertAlleAufEineKarte } from "@/lib/finance/vorstand-budget-aktionen";
import { C, prozent, zahl } from "./office-format";
import OfficeBudgetTab from "./OfficeBudgetTab";
import { OfficeGespraechTab } from "./OfficeGespraechTab";
import { gespraecheLimit } from "@/lib/finance/vorstand-gespraech";
import { selectTeamCaptain } from "@/lib/morale/player-demands-service";
import { VorstandGespraech } from "./VorstandGespraech";
import { SaisonTisch } from "./SaisonTisch";
import { saisonTischGilt } from "@/lib/finance/verhandlungstisch-saison";
import { vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { OfficePraemienTab } from "./OfficePraemienTab";
import { OfficeVorstandTab } from "./OfficeVorstandTab";
import { OfficeTransferBilanzTab, type TransferBilanzSpielerAktion } from "./OfficeTransferBilanzTab";
import { neuesteTransferBilanz } from "@/lib/board/transfer-bilanz-ziel";
import { TRANSFER_BILANZ_STUFEN_WORT } from "@/lib/board/transfer-bilanz";
import { hoereAufOfficeReiterAnfrage, nimmOfficeReiterAnfrage } from "@/lib/foundation/office-reiter-anfrage";

import "./office-modern.css";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type OfficeReiter = "vorstand" | "gespraech" | "praemien" | "transfer" | "kabine" | "budget";

export type OfficeModernProps = {
  gameState: GameState;
  /** Aktives Team des Managers (Fog of War: nie ein fremdes). */
  teamId: string | null;
  onVorstandAktion?: VorstandAktionFn;
  kannVerwalten?: boolean;
  /** Inhalt des Reiters Kabine (Kapitaen, Front Office). */
  kabine?: ReactNode;
  startReiter?: OfficeReiter;
  /** Spieler-Aktionen der Transfer-Bilanz (Profil, Einsatzliste, Verkaufen); fehlt sie, sind die Knoepfe aus. */
  onTransferSpielerAktion?: TransferBilanzSpielerAktion;
  /** Vorstandsziel „verlängern“: öffnet den Verhandlungstisch für den Spieler. */
  onVerlaengern?: (playerId: string, playerName: string) => void;
  /** Spielstand-Kennung fuer das Merken des Budget-Gespraechs. */
  saveId?: string | null;
};

export default function OfficeModern({ gameState, teamId, onVorstandAktion, kannVerwalten = false, kabine, startReiter = "vorstand", onTransferSpielerAktion, saveId, onVerlaengern }: OfficeModernProps) {
  // Transfer-Bilanz (07.12.): Postfach und „Nach dem Spieltag" oeffnen den Reiter ueber eine Anfrage (lib/foundation/office-reiter-anfrage.ts).
  const [reiter, setReiter] = useSeitenStand<OfficeReiter>("office:reiter", startReiter);
  // Die wartende Anfrage erst nach dem Aufbau abholen: ein verworfener erster Aufbau verbrauchte sie sonst, und ein gemerkter Reiter gewann.
  useEffect(() => {
    const wartend = nimmOfficeReiterAnfrage();
    if (wartend) setReiter(wartend);
    return hoereAufOfficeReiterAnfrage(setReiter);
  }, [setReiter]);
  const [startBitte, setStartBitte] = useState<VorstandBitteArt | null>(null);
  const m = useMemo(() => (teamId ? buildOfficeModell(gameState, teamId) : null), [gameState, teamId]);

  if (!teamId || !m) {
    return (
      <div className="bc off" data-testid="office-modern" id="foundation-hq">
        <p className="off-leer" style={{ padding: 24 }}>Kein Team ausgewählt.</p>
      </div>
    );
  }
  const s = m.stand;
  const gezaehlt = m.ziele.filter((z) => !z.ohneWirkung);
  const aufKurs = gezaehlt.filter((z) => (z.anzeigeStatus === "completed" || z.anzeigeStatus === "open") && !z.unterschriftFehlt).length;
  const fordert = vorstandFordertAlleAufEineKarte(gameState, teamId);
  const fragen = (b: VorstandBitteArt) => {
    setStartBitte(b);
    setReiter("gespraech");
  };
  const wechsle = (r: OfficeReiter) => {
    setStartBitte(null);
    setReiter(r);
  };
  const schreiben = kannVerwalten && Boolean(onVorstandAktion);
  const transferBilanz = neuesteTransferBilanz(gameState, teamId);
  const budgetOffen = toepfeAbSaison1(gameState) && lesBudgetVereinbarung(gameState, teamId) == null;
  const halbzeit = Math.floor((gameState.season.matchdayIds?.length ?? 20) / 2);
  const moralWerte = m.praemien.spieler.map((sp) => sp.moral).filter((v): v is number => v != null);
  const moralSchnitt = moralWerte.length > 0 ? Math.round(moralWerte.reduce((a, b) => a + b, 0) / moralWerte.length) : null;
  const kapitaenId = selectTeamCaptain(gameState, teamId)?.playerId ?? null;
  const kapitaen = m.praemien.spieler.find((sp) => sp.playerId === kapitaenId)?.name ?? null;

  const kacheln: Array<{ id: OfficeReiter; titel: string; wert: ReactNode; farbe?: string; satz: ReactNode }> = [
    {
      id: "vorstand",
      titel: "Vorstand",
      wert: m.vertrauen == null ? "—" : zahl(m.vertrauen, 1),
      satz: (
        <>
          Vertrauen · Freigabe <b>{prozent(s.wirksamerAnteil)}</b> · <b>{aufKurs} von {gezaehlt.length}</b> Zielen auf Kurs
        </>
      ),
    },
    {
      id: "gespraech",
      titel: "Gespräch",
      wert: s.gedeckelt ? (
        <>
          {m.gespraech.frei}
          <small>von {gespraecheLimit(gameState, teamId)}</small>
        </>
      ) : (
        "—"
      ),
      satz: !s.gedeckelt ? "Gespräche ab Saison 2" : m.gespraech.frei > 1 ? `${m.gespraech.frei} Gespräche mit dem Vorstand sind noch frei` : m.gespraech.frei === 1 ? "Ein Gespräch mit dem Vorstand ist noch frei" : "Keine Gespräche mehr in dieser Saison",
    },
    ...(toepfeAbSaison1(gameState)
      ? [
          {
            id: "budget" as const,
            titel: "Budget",
            wert: budgetOffen ? "offen" : "ok",
            farbe: budgetOffen ? "is-acht" : "is-gut",
            satz: budgetOffen ? "Pflichttermin · die Vereinbarung fehlt" : "Pflichttermin · unterschrieben",
          },
        ]
      : []),
    {
      id: "praemien",
      titel: "Prämien",
      wert: C(m.praemien.vorschau.fest, 1),
      satz: (
        <>
          fest geplant · <b>{C(s.gehalt.frei, 1)}</b> im Gehaltstopf frei
        </>
      ),
    },
    {
      id: "transfer",
      titel: "Bilanz",
      wert: transferBilanz ? <span className="off-tb-wert">{TRANSFER_BILANZ_STUFEN_WORT[transferBilanz.gesamt.stufe]}</span> : m.neuzugaenge,
      satz: transferBilanz
        ? `${transferBilanz.anlass === "ende" ? "Schlussurteil" : "Halbzeit"} · ${transferBilanz.zeilen.length} Neuzugänge`
        : `Neuzugänge · Urteil des Vorstands nach Spieltag ${halbzeit}`,
    },
    {
      id: "kabine",
      titel: "Kabine",
      wert: moralSchnitt ?? "—",
      satz: (
        <>
          Moral{kapitaen ? <> · Kapitän <b>{kapitaen}</b></> : null}
        </>
      ),
    },
  ];

  return (
    <div className="bc off" data-testid="office-modern" id="foundation-hq">
      <div className="off-kacheln" role="tablist" aria-label="Bereiche des Office" data-testid="office-kacheln">
        {kacheln.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            className={`off-kachel${k.id === reiter ? " is-an" : ""}`}
            aria-selected={k.id === reiter}
            onClick={() => wechsle(k.id)}
            data-testid={`office-kachel-${k.id}`}
          >
            <span className="off-kachel__ti">{k.titel}</span>
            <strong className={`off-kachel__wert bc-t${k.farbe ? ` ${k.farbe}` : ""}`}>{k.wert}</strong>
            <span className="off-kachel__satz">{k.satz}</span>
          </button>
        ))}
      </div>
      <div className="off-koerper" role="tabpanel">
        {reiter === "vorstand" ? (
          <OfficeVorstandTab
            m={m}
            onFrage={fragen}
            onSprechen={() => wechsle("gespraech")}
            fordert={fordert}
            kannSchreiben={schreiben}
            wunsch={gehaltsWunschFuer(gameState, teamId)}
            onVerlaengern={onVerlaengern}
            onFordertAnnehmen={onVorstandAktion ? () => void onVorstandAktion({ aktion: "vorstand_fordert_annehmen" }) : undefined}
          />
        ) : reiter === "budget" ? (
          <div className="off-ansicht off-ansicht--budget" data-testid="office-ansicht-budget">
            <OfficeBudgetTab saveId={saveId} gameState={gameState} teamId={teamId} spieltag={m.spieltag} spieltageGesamt={m.spieltageGesamt} onAktion={onVorstandAktion} kannSchreiben={schreiben} onZurueck={() => wechsle("vorstand")} onGespraech={() => wechsle("gespraech")} />
          </div>
        ) : (
          <div
            className={`off-ansicht${reiter === "gespraech" && (saisonTischGilt(gameState) || vorstandGespraechNeuFuer(gameState)) ? " off-ansicht--gespraech" : ""}`}
            data-testid={`office-ansicht-${reiter}`}
          >
            {reiter === "gespraech" ? (
              saisonTischGilt(gameState) ? (
                <SaisonTisch key={`${teamId}-${gameState.season.id}`} m={m} gameState={gameState} onAktion={onVorstandAktion} kannSchreiben={schreiben} startBitte={startBitte} onFertig={() => wechsle("vorstand")} />
              ) : vorstandGespraechNeuFuer(gameState) ? (
                <VorstandGespraech m={m} gameState={gameState} onAktion={onVorstandAktion} kannSchreiben={schreiben} startBitte={startBitte} />
              ) : (
                <OfficeGespraechTab m={m} gameState={gameState} onAktion={onVorstandAktion} kannSchreiben={schreiben} startBitte={startBitte} />
              )
            ) : null}
            {reiter === "praemien" ? <OfficePraemienTab m={m} onAktion={onVorstandAktion} kannSchreiben={schreiben} /> : null}
            {reiter === "transfer" ? <OfficeTransferBilanzTab gameState={gameState} teamId={teamId} onSpielerAktion={onTransferSpielerAktion} /> : null}
            {reiter === "kabine" ? <div className="off-kabine">{kabine}</div> : null}
          </div>
        )}
      </div>
    </div>
  );
}
