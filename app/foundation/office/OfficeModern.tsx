"use client";

/**
 * OFFICE im Broadcast-Stil (21.11., Chris: „ja überall deine empfehlungen nehmen, bau das so").
 * Vorlage: public/mockups/office-vorstand-21-11.html, Erklaerung docs/design/office-vorstand-21-11.md, Bau: docs/design/office-vorstand-bau-21-11.md.
 * Neu gebaut, nicht in die alte Seite eingehaengt: Die Seite ist der Vorstand (Vertrauen, Ziele, Budgets). Gespraech, Praemien, Bilanz und
 * Kabine (Kapitaen und Front Office) sind KEINE Reiter mehr (18.12., Chris: hoechstens zwei Ebenen), sondern Kacheln mit Kurzwert unter
 * dem Kopf; ein Klick oeffnet den Inhalt in einer Schublade ueber der Seite (Esc oder Klick daneben schliesst). Das Budget-Gespraech bleibt
 * eine eigene Seite. Alle Zahlen kommen aus `buildOfficeModell`.
 * Mehrspieler: das Team kommt aus dem aktiven Manager, jeder Schreibweg laeuft serverseitig durch `authorizeServerRoomWrite`.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { BcHero, BcIcon } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState, VorstandBitteArt } from "@/lib/data/olyDataTypes";
import { buildOfficeModell } from "@/lib/finance/office-modell";
import { lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { toepfeAbSaison1 } from "@/lib/resolve/wirtschafts-regeln";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { vorstandFordertAlleAufEineKarte } from "@/lib/finance/vorstand-budget-aktionen";
import { C, prozent, zahl } from "./office-format";
import BudgetGespraech from "./BudgetGespraech";
import { OfficeGespraechTab } from "./OfficeGespraechTab";
import { gespraecheLimit } from "@/lib/finance/vorstand-gespraech";
import { VorstandGespraech } from "./VorstandGespraech";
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

const SCHUBLADE_TITEL: Partial<Record<OfficeReiter, string>> = {
  gespraech: "Gespräch mit dem Vorstand",
  praemien: "Prämien aus dem Gehaltstopf",
  transfer: "Transfer-Bilanz",
  kabine: "Kabine · Kapitän und Front Office",
};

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
};

export default function OfficeModern({ gameState, teamId, onVorstandAktion, kannVerwalten = false, kabine, startReiter = "vorstand", onTransferSpielerAktion }: OfficeModernProps) {
  // Transfer-Bilanz (07.12.): Postfach und „Nach dem Spieltag" oeffnen den Reiter ueber eine Anfrage (lib/foundation/office-reiter-anfrage.ts).
  const [reiter, setReiter] = useSeitenStand<OfficeReiter>("office:reiter", () => nimmOfficeReiterAnfrage() ?? startReiter);
  useEffect(() => hoereAufOfficeReiterAnfrage(setReiter), []);
  const [startBitte, setStartBitte] = useState<VorstandBitteArt | null>(null);
  const schubladeOffen = reiter === "gespraech" || reiter === "praemien" || reiter === "transfer" || reiter === "kabine";
  useEffect(() => {
    if (!schubladeOffen) return undefined;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setStartBitte(null);
      setReiter("vorstand");
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [schubladeOffen]);
  const m = useMemo(() => (teamId ? buildOfficeModell(gameState, teamId) : null), [gameState, teamId]);

  if (!teamId || !m) {
    return (
      <div className="bc off" data-testid="office-modern" id="foundation-hq">
        <p className="off-leer" style={{ padding: 24 }}>Kein Team ausgewählt.</p>
      </div>
    );
  }
  const wappen = getStaticTeamLogoUrl(teamId) ?? gameState.teams.find((t) => t.teamId === teamId)?.logoPath ?? null;
  const s = m.stand;
  const aufKurs = m.ziele.filter((z) => z.anzeigeStatus === "completed" || z.anzeigeStatus === "open").length;
  const fordert = vorstandFordertAlleAufEineKarte(gameState, teamId);
  const spieltagText = m.spieltag <= 0 ? "Vor Spieltag 1" : `Nach Spieltag ${m.spieltag} von ${m.spieltageGesamt}`;
  const fragen = (b: VorstandBitteArt) => {
    setStartBitte(b);
    setReiter("gespraech");
  };
  const wechsle = (r: OfficeReiter) => {
    setStartBitte(null);
    setReiter(r);
  };
  const schreiben = kannVerwalten && Boolean(onVorstandAktion);
  // Budget-Gespraech (23.11.): eigene Seite im Mockup-Stil, kein Reiter im alten Kopf.
  if (reiter === "budget") {
    return <BudgetGespraech gameState={gameState} teamId={teamId} onAktion={onVorstandAktion} kannSchreiben={schreiben} onZurueck={() => wechsle("vorstand")} />;
  }
  const transferBilanz = neuesteTransferBilanz(gameState, teamId);
  const budgetOffen = toepfeAbSaison1(gameState) && lesBudgetVereinbarung(gameState, teamId) == null;

  const bilanzNote = transferBilanz
    ? `${transferBilanz.anlass === "ende" ? "Schluss" : "Halbzeit"} · ${transferBilanz.zeilen.length} Neuzugänge`
    : `nach Spieltag ${Math.floor((gameState.season.matchdayIds?.length ?? 20) / 2)}`;
  const kacheln: Array<{ id: OfficeReiter; eyebrow: string; titel: string; symbol: ReactNode; wert: ReactNode; note: string; aktiv: boolean }> = [
    {
      id: "vorstand",
      eyebrow: `Freigabe ${prozent(s.wirksamerAnteil)}`,
      titel: "Vorstand",
      symbol: <BcIcon name="krone" />,
      wert: m.vertrauen == null ? "—" : zahl(m.vertrauen, 1),
      note: `Vertrauen · ${aufKurs}/${m.ziele.length} auf Kurs`,
      aktiv: !schubladeOffen,
    },
    {
      id: "gespraech",
      eyebrow: "Mit dem Vorstand",
      titel: "Gespräch",
      symbol: <BcIcon name="liste" />,
      wert: s.gedeckelt ? `${m.gespraech.frei}` : "—",
      note: s.gedeckelt ? `von ${gespraecheLimit(gameState, teamId)} frei` : "ab Saison 2",
      aktiv: reiter === "gespraech",
    },
    ...(toepfeAbSaison1(gameState)
      ? [
          {
            id: "budget" as const,
            eyebrow: "Pflichttermin",
            titel: "Budget",
            symbol: <BcIcon name="bank" />,
            wert: budgetOffen ? "offen" : "ok",
            note: budgetOffen ? "Vereinbarung fehlt" : "unterschrieben",
            aktiv: false,
          },
        ]
      : []),
    {
      id: "praemien",
      eyebrow: "Aus dem Gehaltstopf",
      titel: "Prämien",
      symbol: <BcIcon name="karte" />,
      wert: zahl(m.praemien.vorschau.fest, 1),
      note: "C fest geplant",
      aktiv: reiter === "praemien",
    },
    {
      id: "transfer",
      eyebrow: "Transfer-Bilanz",
      titel: "Bilanz",
      symbol: <BcIcon name="check" />,
      wert: transferBilanz ? <span className="off-tb-wert">{TRANSFER_BILANZ_STUFEN_WORT[transferBilanz.gesamt.stufe]}</span> : "—",
      note: bilanzNote,
      aktiv: reiter === "transfer",
    },
    {
      id: "kabine",
      eyebrow: "Kapitän · Front Office",
      titel: "Kabine",
      symbol: <BcIcon name="team" />,
      wert: "→",
      note: "öffnen",
      aktiv: reiter === "kabine",
    },
  ];

  return (
    <div className="bc off" data-testid="office-modern" id="foundation-hq">
      <BcHero
        wappen={wappen}
        wappenAlt={m.teamName}
        dachzeile={<>Manager-Zentrale · {m.teamName}</>}
        titel="Office"
        untertitel={
          <>
            Saison {m.saisonNummer} · {spieltagText} · Kasse <b className="bc-t">{C(m.kasse, 1)}</b>
          </>
        }
      />
      <div className="off-kacheln" role="group" aria-label="Bereiche des Office" data-testid="office-kacheln">
        {kacheln.map((k) => (
          <button
            key={k.id}
            type="button"
            className={`off-kachel${k.aktiv ? " is-an" : ""}`}
            aria-haspopup={k.id === "vorstand" || k.id === "budget" ? undefined : "dialog"}
            aria-pressed={k.aktiv}
            onClick={() => wechsle(k.id)}
            data-testid={`office-kachel-${k.id}`}
          >
            <span className="off-kachel__ic">{k.symbol}</span>
            <span className="off-kachel__txt">
              <span className="off-kachel__ey">{k.eyebrow}</span>
              <span className="off-kachel__ti">{k.titel}</span>
            </span>
            <span className="off-kachel__wert">
              <strong className="bc-t">{k.wert}</strong>
              <span>{k.note}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="off-koerper">
      <div className="off-seite">
        <OfficeVorstandTab
          m={m}
          onFrage={fragen}
          onSprechen={() => wechsle("gespraech")}
          fordert={fordert}
          kannSchreiben={schreiben}
          onFordertAnnehmen={onVorstandAktion ? () => void onVorstandAktion({ aktion: "vorstand_fordert_annehmen" }) : undefined}
        />
      </div>
      {schubladeOffen ? (
        <>
          <div className="off-schleier" onClick={() => wechsle("vorstand")} aria-hidden="true" />
          <aside className="off-schublade" role="dialog" aria-modal="true" aria-label={SCHUBLADE_TITEL[reiter] ?? "Office"} data-testid={`office-schublade-${reiter}`}>
            <header className="off-schublade__kopf">
              <h3>{SCHUBLADE_TITEL[reiter]}</h3>
              <button type="button" className="off-btn" onClick={() => wechsle("vorstand")} aria-label="Schließen" data-testid="office-schublade-zu">
                <BcIcon name="x" /> Schließen
              </button>
            </header>
            <div className={`off-schublade__inhalt${reiter === "gespraech" && vorstandGespraechNeuFuer(gameState) ? " off-schublade__inhalt--gespraech" : ""}`}>
              {reiter === "gespraech" ? (
                vorstandGespraechNeuFuer(gameState) ? (
                  <VorstandGespraech m={m} gameState={gameState} onAktion={onVorstandAktion} kannSchreiben={schreiben} startBitte={startBitte} />
                ) : (
                  <OfficeGespraechTab m={m} gameState={gameState} onAktion={onVorstandAktion} kannSchreiben={schreiben} startBitte={startBitte} />
                )
              ) : null}
              {reiter === "praemien" ? <OfficePraemienTab m={m} onAktion={onVorstandAktion} kannSchreiben={schreiben} /> : null}
              {reiter === "transfer" ? <OfficeTransferBilanzTab gameState={gameState} teamId={teamId} onSpielerAktion={onTransferSpielerAktion} /> : null}
              {reiter === "kabine" ? <div className="off-kabine">{kabine}</div> : null}
            </div>
          </aside>
        </>
      ) : null}
      </div>
    </div>
  );
}
