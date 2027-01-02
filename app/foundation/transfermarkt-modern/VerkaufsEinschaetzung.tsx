"use client";

import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Delta } from "@/components/foundation/broadcast/Delta";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import {
  classifySellReasonCategory,
  formatBoardTrustMoodLabel,
  formatBoardTrustPolicyLabel,
  formatDoctrinePersonaLabel,
  formatGmArchetypeLabel,
  formatGmPressureLabel,
  translateSellBlockingReason,
} from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import type { GameState } from "@/lib/data/olyDataTypes";
import { useFocusTrap } from "@/lib/foundation/use-focus-trap";
import type {
  TransfermarktSellPreviewSubject,
  TransfermarktSellSummary,
  UseMarketSellDerivationsInput,
} from "@/lib/foundation/tabs/use-market-sell-derivations";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";

import LeistungsDetails from "./LeistungsDetails";
import LeistungsSpalte from "./LeistungsSpalte";
import PassungsKacheln from "./PassungsKacheln";
import VerkaufsWege from "./VerkaufsWege";
import { vermittlerAktiv } from "@/lib/market/spielervermittler";
import { betragC, de } from "./tm-format";
import { AbschiedZeile, boardBilanzZahlen, KaderraengeWennErGeht, useVerkaufsKontext, VerkaufsSpielerSpalte } from "./verkaufs-kontext";
import "./transfermarkt-modern.css";
import { SpielerLink } from "@/components/foundation/broadcast";

/**
 * VERKAUFS-EINSCHÄTZUNG (neu gebaut 07.12., Stil des Verkaufsfensters; Quelle der Aufgabe: Liste 29.11. „Verkaufs-Einschätzung noch im
 * alten Stil“, Mockup `public/mockups/team-seite-modern-28-11.html`, Fenster „Verkaufen“).
 *
 * GEMELDET: „ich finde auch das verkaufsfenster sollte ggf als drawer oder so rein kommen schon wenn man den spieler in der zeile
 * anklickt, damit man auch bei spielern die man nicht verkaufen will direkt sehen kann was das board dazu sagt!“ — die Einschätzung
 * beantwortet „soll ich den überhaupt abgeben?“, ohne den Verkauf anzufangen. Sie ist darum ein Fenster wie der Verkaufstisch (vier
 * Spalten: Spieler und Vertrag heute · Leistung und Zustand · Verkauf jetzt · Board-Bilanz), nicht mehr die blaue Randleiste.
 *
 * WAS SIE NICHT TUT: rechnen. Sie zeigt dieselbe Vorschau wie das Verkaufsfenster (`/api/transfermarkt/sell` mit `dryRun`), dieselbe
 * Verhandlungs-Info und dieselbe linke Spalte (`verkaufs-kontext.tsx`). Zwei Wege zu denselben Zahlen wären die nächste Stelle, an
 * der zwei Ansichten verschiedene Antworten geben. Der Verkauf selbst, samt Bestätigung der Board-Warnung, bleibt im Verkaufsfenster.
 *
 * Portal in die Shell (`main.foundation-shell`): an Ort und Stelle greift `position: fixed` nicht (transformierter Vorfahr in der
 * Kader-Ansicht), in `document.body` fehlten die Team-Farben, die als Inline-Style auf genau diesem <main> stehen.
 */
export type VerkaufsEinschaetzungProps = {
  subject: TransfermarktSellPreviewSubject | null;
  preview: TransfermarktSellSummary | null;
  busy: boolean;
  error: string | null;
  gameState: UseMarketSellDerivationsInput["gameState"];
  onClose: () => void;
  /** Übergang in den echten Verkauf — die Einschätzung schließt, das Verkaufsfenster übernimmt. */
  onOpenSell: (subject: TransfermarktSellPreviewSubject) => void;
};

export default function VerkaufsEinschaetzung(props: VerkaufsEinschaetzungProps) {
  const { subject, preview, busy, error, gameState, onClose, onOpenSell } = props;
  const rahmenRef = useRef<HTMLDivElement | null>(null);
  const offen = subject != null;
  useFocusTrap(offen, rahmenRef);
  useEscSchliesst(offen, onClose);

  const [portalZiel, setPortalZiel] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (typeof document === "undefined") return;
    setPortalZiel(document.querySelector<HTMLElement>("main.foundation-shell") ?? document.body);
  }, []);

  if (!subject || !portalZiel) return null;
  return createPortal(
    <VerkaufsEinschaetzungFenster
      subject={subject}
      preview={preview}
      busy={busy}
      error={error}
      gameState={gameState}
      onClose={onClose}
      onOpenSell={onOpenSell}
      rahmenRef={rahmenRef}
    />,
    portalZiel,
  );
}

export function VerkaufsEinschaetzungFenster({
  subject,
  preview,
  busy,
  error,
  gameState,
  onClose,
  onOpenSell,
  rahmenRef,
}: Omit<VerkaufsEinschaetzungProps, "subject"> & { subject: TransfermarktSellPreviewSubject; rahmenRef: React.RefObject<HTMLDivElement | null> }) {
  // Team des Spielers aus dem Spielstand (Mehrspieler: nie ein festes Team), die Vorschau nennt es meist auch.
  const teamId = preview?.team?.id ?? gameState.rosters.find((r) => r.playerId === subject.playerId)?.teamId ?? "";
  const { info, besteDisziplin, bild, gehalt, laufzeit, vertragBis, mw, preis } = useVerkaufsKontext({ subject, preview, gameState, teamId });

  const coaching = preview?.coaching ?? null;
  const sperrGrund =
    preview && !preview.canSell && preview.blockingReasons?.length ? translateSellBlockingReason(preview.blockingReasons[0]) : null;
  const fensterSperre = preview?.blockingReasons?.[0] === "sell_only_at_season_end" || preview?.blockingReasons?.[0] === "sell_only_in_transfer_window";
  const restgehalt = preview?.buyoutCost ?? null;
  const netto = preview?.netProceeds ?? null;
  // Wie im Verkaufsfenster: verglichen wird der BRUTTOPREIS mit dem Saison-Marktwert, nicht der Netto-Erlös. Der Buyout hängt am Vertrag
  // und sagt nichts über den Wert des Spielers.
  const aufschlag = preis != null && mw != null ? preis - mw : null;
  // Dieselbe Zahlen-Quelle wie die Zeile im Verkaufsfenster (`boardBilanzZahlen`, verkaufs-kontext.tsx).
  const bilanz = boardBilanzZahlen(coaching);
  const verkaufsAnteil = bilanz?.anteil ?? 50;

  return (
    <div className="tmk tmk-tisch-host" data-testid="roster-sell-peek">
      <div className="schleier" role="dialog" aria-modal="true" aria-label={`Verkaufs-Einschätzung zu ${subject.playerName}`} onClick={onClose}>
        <div className="dlg ve-fenster" ref={rahmenRef} onClick={(e) => e.stopPropagation()}>
          <div className="dk">
            <em>Verkaufs-Einschätzung</em>
            <h2><SpielerLink id={subject.playerId} als="span">{subject.playerName}</SpielerLink></h2>
            <span className="sp" />
            <div className="schritte"><span className="an">Nur ansehen · nichts wird gebucht</span></div>
            <button type="button" className="zu" onClick={onClose} aria-label="Schließen" title="Schließen (Esc)">×</button>
          </div>
          <div className="dg">
            <div>
              <VerkaufsSpielerSpalte subject={subject} besteDisziplin={besteDisziplin} bild={bild} gehalt={gehalt} laufzeit={laufzeit} vertragBis={vertragBis} mw={mw} mwAktuell={info?.marktwert ?? null} preis={preis} vkWeg ohneMarktwert={vermittlerAktiv(gameState)} />
              <PassungsKacheln info={info} gameState={gameState as unknown as GameState} teamId={teamId} playerId={subject.playerId} />
            </div>
            <div>
              <LeistungsSpalte info={info} modus="verl" laedt={false} />
              <LeistungsDetails info={info} />
            </div>
            {/* Verkauf jetzt */}
            <div>
              <div className="dsp">
                <h4>Verkauf jetzt</h4>
                {busy ? <div className="hin" data-testid="roster-sell-peek-busy">Einschätzung wird geladen …</div> : null}
                {!busy && error ? <div className="hin w" data-testid="roster-sell-peek-error">{error}</div> : null}
                {!busy && !error && preview ? (
                  <>
                    {/* Kein stummer Ausfall: ist der Verkauf gesperrt, steht der Grund hier. */}
                    {/* Zeitfenster-Sperre (mitten in der Saison nur Vorschau): kompakter Hinweis, der volle Satz steht im Hover. Andere Sperrgründe bleiben voll sichtbar. */}
                    {!preview.canSell && sperrGrund && fensterSperre ? (
                      <div className="ve-fenster-hinweis" tabIndex={0} data-testid="roster-sell-peek-sperre">
                        <span>Nur Vorschau · Verkauf im nächsten Fenster</span>
                        <i aria-hidden="true">i</i>
                        <span className="ld-tip" role="tooltip">{sperrGrund}</span>
                      </div>
                    ) : null}
                    {!preview.canSell && sperrGrund && !fensterSperre ? <div className="hin w" data-testid="roster-sell-peek-sperre">{sperrGrund}</div> : null}
                    {vermittlerAktiv(gameState) ? (
                      <>
                        <VerkaufsWege
                          name={subject.playerName}
                          gender={gameState.players.find((p) => p.id === subject.playerId)?.gender}
                          marktwert={preview.abloese?.marktwert ?? info?.marktwert ?? mw}
                          kaufpreis={preview.activePlayer?.purchasePrice ?? null}
                          abloese={preview.abloese}
                          vertragBis={vertragBis}
                          wechselZeit={null}
                          vermittler={null}
                          verletzt={false}
                          darfVerwalten={false}
                        />
                        <div className="fw" data-testid="roster-sell-peek-zahlen">
                          {preview.aufloesung ? (
                            <div className="z" title="Ohne Käufer: Der Vertrag endet, du zahlst die Abfindung und bekommst kein Geld."><span>Auflösen ohne Käufer kostet{preview.aufloesung.verzicht?.betrag ? ` (${preview.aufloesung.verzicht.er} verzichtet auf ${betragC(preview.aufloesung.verzicht.betrag)})` : preview.aufloesung.anteil != null ? ` (${Math.round(preview.aufloesung.anteil * 100)} % vom Restgehalt)` : ""}</span><b className="t">{betragC(preview.buyoutCost ?? 0)}</b></div>
                          ) : null}
                          <div className="z"><span>Kader danach</span><b className="t">{preview.rosterBefore != null ? Math.max(0, preview.rosterBefore - 1) : "—"}</b></div>
                        </div>
                      </>
                    ) : (<>
                    <div className="regler">
                      <div className="o">
                        <strong className="t">{preis != null ? de(preis, 1) : "—"}</strong>
                        <small title={SAISON_MW_ERKLAERUNG}>C Ablöse<br />{aufschlag != null ? <><Delta wert={aufschlag} nk={1} /> zum Saison-MW</> : "kein Saison-MW"}</small>
                      </div>
                    </div>
                    <div className="fw" data-testid="roster-sell-peek-zahlen">
                      <div className="z"><span>Ablöse brutto</span><b className="t" title={SAISON_MW_ERKLAERUNG}>{betragC(preis)}<small>{vkWegAktivFuer(gameState as never) ? "nach Marktwert" : ""}</small></b></div>
                      <div className="z"><span>Restgehalt zahlt der Verkäufer</span><b className="t">{restgehalt != null && restgehalt > 0 ? `−${betragC(restgehalt).replace("−", "")}` : betragC(0)}<small>{restgehalt != null && restgehalt > 0 ? "geht vom Brutto ab" : "keines fällig"}</small></b></div>
                      <div className="z sum"><span>Netto-Erlös</span><b className="t">{betragC(netto)}</b></div>
                      <div className="z"><span>Kader danach</span><b className="t">{preview.rosterAfter ?? "—"}</b></div>
                      <div className="z"><span>Kasse danach</span><b className="t">{betragC(preview.cashAfter ?? null)}</b></div>
                    </div>
                    </>)}
                    <AbschiedZeile gameState={gameState} teamId={teamId} playerId={subject.playerId} />
                    <KaderraengeWennErGeht gameState={gameState} teamId={teamId} playerId={subject.playerId} />
                    <div className="hin">Das ist nur die Einschätzung. Verkauft wird erst im Verkaufsfenster, dort steht auch die Bestätigung der Board-Warnung.</div>
                  </>
                ) : null}
                <div className="dfuss">
                  <button type="button" className="knopf" onClick={onClose}>Schließen</button>
                  <span className="sp" />
                  {/* Die Einschätzung entscheidet nichts: der Verkauf passiert im Verkaufsfenster mit seinen Bestätigungen. */}
                  <button
                    type="button"
                    className={`knopf haupt ${busy || preview?.canSell !== true ? "zu" : ""}`}
                    disabled={busy || preview?.canSell !== true}
                    title={preview?.canSell === true ? "Öffnet das Verkaufsfenster mit Bestätigung." : sperrGrund ?? "Verkauf ist gerade nicht möglich."}
                    onClick={() => onOpenSell(subject)}
                    data-testid="roster-sell-peek-open-sell"
                  >
                    Zum Verkauf …
                  </button>
                </div>
              </div>
            </div>
            {/* Board-Bilanz */}
            <div>
              <div className="dsp ve-board">
                <h4>Board-Bilanz{coaching ? ` · Doktrin ${formatDoctrinePersonaLabel(coaching.doctrinePersona)}` : ""}</h4>
                {busy ? <div className="hin">Lädt …</div> : null}
                {!busy && !coaching ? <div className="hin" data-testid="roster-sell-peek-no-coaching">Für diesen Spieler liegt keine Board-Einschätzung vor.</div> : null}
                {!busy && coaching ? (
                  <div data-testid="transfer-sell-coaching-panel" className="ve-board-in">
                    {coaching.doctrineHint ? <div className="hin">{coaching.doctrineHint}</div> : null}
                    {bilanz ? (
                      <div className="ve-bil">
                        <div className="chance" role="img" aria-label={`Verkaufs-Gewichtung ${bilanz.verkaufen} zu ${bilanz.halten}`}>
                          <i className="vk" style={{ flexBasis: `${verkaufsAnteil}%` }} />
                          <i className="hl" style={{ flexBasis: `${100 - verkaufsAnteil}%` }} />
                        </div>
                        <div className="ve-bil-legende">
                          <span className="vk"><i />Verkaufen <b className="t">{bilanz.verkaufen}</b></span>
                          <span className="hl"><i />Halten <b className="t">{bilanz.halten}</b></span>
                          {coaching.sellPriority != null ? <span>Priorität <b className="t">{coaching.sellPriority}</b></span> : null}
                        </div>
                      </div>
                    ) : null}
                    <Gruende titel="Dafür" klasse="vk" gruende={coaching.reasonsToSell} leer="Keine Verkaufsgründe." />
                    <Gruende titel="Dagegen" klasse="hl" gruende={coaching.reasonsToKeep} leer="Keine Haltegründe." />
                    {coaching.strategyFitSummary ? <div className="hin">{coaching.strategyFitSummary}</div> : null}
                    {coaching.boardTrustSmiley || coaching.boardTrustPolicy ? (
                      <div className="hin">Board-Stimmung {formatBoardTrustMoodLabel(coaching.boardTrustSmiley)} · Linie: {formatBoardTrustPolicyLabel(coaching.boardTrustPolicy)}</div>
                    ) : null}
                    {coaching.gmName ? (
                      <div className="hin">
                        GM {coaching.gmName}
                        {coaching.gmArchetype ? ` · ${formatGmArchetypeLabel(coaching.gmArchetype)}` : ""} · Druck {formatGmPressureLabel(coaching.gmPressureLevel)}
                        {coaching.gmWarning ? ` — ${coaching.gmWarning}` : ""}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Gründe einer Seite der Bilanz; die Spalte „Dagegen“ bleibt auch leer sichtbar, bei wenigen schweren Haltegründen trägt genau sie die Entscheidung. */
function Gruende({ titel, klasse, gruende, leer }: { titel: string; klasse: "vk" | "hl"; gruende: string[]; leer: string }) {
  return (
    <div className={`ve-gruende ${klasse}`}>
      <h4>{titel}<b className="t">{gruende.length}</b></h4>
      {gruende.length ? (
        gruende.map((grund, i) => (
          <div className="ve-grund" key={`${klasse}-${i}-${grund}`}>
            <i aria-hidden="true" />
            <small>{classifySellReasonCategory(grund)}</small>
            <span>{grund}</span>
          </div>
        ))
      ) : (
        <div className="hin">{leer}</div>
      )}
    </div>
  );
}
