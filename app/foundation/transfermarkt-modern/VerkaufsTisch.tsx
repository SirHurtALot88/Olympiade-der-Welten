"use client";

import { zusageVerkaufHinweis } from "@/lib/morale/zusage-verkauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { frischVerlaengertGrund, frischVerlaengertText } from "@/lib/market/verlaengert-sperre";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { useMemo, useState } from "react";

import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { describeSellPreviewIssue, translateSellBlockingReason, translateSellWarning } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { berechneVorstandBudgetStand, pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import type { TransfermarktSellPreviewSubject, TransfermarktSellSummary, UseMarketSellDerivationsInput } from "@/lib/foundation/tabs/use-market-sell-derivations";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { kaderVerkaufsWarnung } from "@/lib/market/erwarteter-kader";
import { naechstesVerkaufsFenster, transferImmerAktiv, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";

import LeistungsSpalte from "./LeistungsSpalte";
import VertragAufloesenDialog from "./VertragAufloesenDialog";
import VerkaufsWege from "./VerkaufsWege";
import { useInteresse } from "./use-interesse";
import { useVermittler } from "./use-vermittler";
import { WerIhnWillFenster, WerIhnWillKopf } from "./WerIhnWill";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { vermittlerAktiv } from "@/lib/market/spielervermittler";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { betragC, de } from "./tm-format";
import { AbschiedZeile, BoardBilanzZeile, KaderraengeWennErGeht, useVerkaufsKontext, VerkaufsSpielerSpalte } from "./verkaufs-kontext";
import "./transfermarkt-modern.css";
import { SpielerLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

/**
 * VERKAUFSFENSTER (Chris 29.11., Mockup `public/mockups/team-seite-modern-28-11.html`, Fenster „Verkaufen“): dasselbe Fenster wie der
 * Verhandlungstisch — über der Seite, nie ein Panel unter ihr. Vier Spalten: Spieler und Vertrag heute · Leistung und Zustand ·
 * Verkauf jetzt · Was der Verkauf bedeutet. Einheit C. Alle Zahlen kommen aus der Verkaufs-Vorschau des Servers
 * (`/api/transfermarkt/sell`, dryRun); der freie Anteil aus `berechneVorstandBudgetStand`. Verkaufen ist immer erlaubt: keine
 * Kadergrößen-Bremse (Chris 24.11.), fällt der Kader unter die Pflichtgröße, wird nachgekauft.
 *
 * Ehrlich gegenüber dem Mockup: es gibt keine Kaufangebote einzelner Teams — der Verkauf läuft zum Verkaufspreis (Saison-Marktwert ×
 * Verkaufsfaktor). Das Fenster zeigt deshalb EIN Angebot („Markt“) statt dreier erfundener Abnehmer.
 */
export type VerkaufsTischProps = {
  subject: TransfermarktSellPreviewSubject;
  preview: TransfermarktSellSummary | null;
  busy: boolean;
  error: string | null;
  gameState: UseMarketSellDerivationsInput["gameState"];
  teamId: string;
  readOnly: boolean;
  riskAcknowledged: boolean;
  onRiskAcknowledgedChange: (wert: boolean) => void;
  onSchliessen: () => void;
  /** `aufloesen`: Knopf "Vertrag aufloesen" (Stempel `vertragAufloesen`, auch ausserhalb der Fenster). */
  onVerkaufen: (aufloesen?: boolean) => void | Promise<void>;
  /** Stempel `transferImmer`: ist kein Fenster offen, wird vorgemerkt (oder die Vormerkung zurueckgenommen) statt gesperrt. */
  onVormerken?: (input: { art: "verkauf"; teamId: string; activePlayerId: string; playerName: string; aktion?: "vormerken" | "zuruecknehmen" }) => void | Promise<void>;
  onNeuLaden?: () => void;
  saveId?: string | null;
  roomContext?: FoundationRoomContext | null;
  openTransferliste?: (playerId: string) => void;
};

export default function VerkaufsTisch(props: VerkaufsTischProps) {
  const { subject, preview, gameState, teamId } = props;
  const beschaeftigt = props.busy && preview != null;
  // Liegt der Aufloesen-Dialog offen, gehoert Esc ihm.
  const [aufloesenOffen, setAufloesenOffen] = useState(false);
  const [interesseOffen, setInteresseOffen] = useState(false);
  useEscSchliesst(!beschaeftigt && !aufloesenOffen && !interesseOffen, props.onSchliessen);
  useZuBeiTeamseite(props.onSchliessen);

  const { info, besteDisziplin, bild, gehalt, laufzeit, vertragBis, mw, preis } = useVerkaufsKontext({ subject, preview, gameState, teamId });
  const restgehalt = preview?.buyoutCost ?? 0;
  const netto = preview?.netProceeds ?? preis;
  const zumMw = preis != null && mw != null ? preis - mw : null;
  // Gezeigt = gebucht: derselbe Anteil, mit dem der Vorstands-Topf den Erloes bucht.
  const freiAnteil = useMemo(() => berechneVorstandBudgetStand(gameState, teamId).erloesFrei, [gameState, teamId]);
  const ausgebbar = netto != null ? netto * freiAnteil : null;

  // ZWEI WEGE (Chris 22.12.): mit Spielervermittler gibt es keinen Sofortverkauf mehr, nur Vermittler oder selbst verkaufen.
  const mitVermittler = vermittlerAktiv(gameState);
  const activePlayerId = preview?.activePlayer?.id ?? subject.activePlayerId;
  const vermittlung = useVermittler({
    aktiv: mitVermittler && Boolean(props.saveId) && !props.readOnly,
    saveId: props.saveId ?? null,
    teamId,
    activePlayerId,
    source: "sqlite",
    controlMode: null,
    roomContext: props.roomContext,
    onGeaendert: (antwort) => {
      if (antwort?.sofort === "verkauft") props.onSchliessen();
      props.onNeuLaden?.();
    },
  });
  const vermittler = vermittlung.daten;
  const interesse = useInteresse({
    aktiv: interesseStufenAktivFuer(gameState) && !props.readOnly,
    saveId: props.saveId ?? null,
    teamId,
    playerId: subject.playerId,
    controlMode: null,
    roomContext: props.roomContext,
    stand: `${preview?.activePlayer?.id ?? ""}|${(gameState.seasonState.angebote ?? []).length}|${JSON.stringify(vermittler?.bieter?.ergebnis ?? null)}`,
  });
  const vermittlerAuftrag = (vermittler?.auftraege ?? []).find((z) => z.activePlayerId === activePlayerId) ?? null;
  // WECHSELSPERRE (23.12.): gerade verlängert heißt kein Verkauf; nur die Auflösung (kein Käufer, kein Erlös) bleibt.
  const frisch = preview?.aufloesung ? null : frischVerlaengertGrund(gameState, subject.playerId);
  const wechselZeit = !mitVermittler || isTransferSellPhaseOpen(gameState) ? null : VORMERK_FENSTER_ZU[naechstesVerkaufsFenster(gameState)];

  // Rohe API-Kennungen (`phase_blocked:…`) gehören nie ins Fenster: dieselbe Übersetzung wie früher auf der Verkaufsseite.
  const fehlerText = props.error ? describeSellPreviewIssue(props.error, gameState.season?.matchdayIds?.length || 10).message : null;
  const sperren = (preview?.blockingReasons ?? []).map((g) => translateSellBlockingReason(g));
  const coaching = preview?.coaching ?? null;
  const zusageHinweis = zusageVerkaufHinweis(gameState as GameState, teamId, subject.playerId);
  // Steht derselbe Satz schon in der Board-Reaktion, nicht doppelt zeigen (Sichtprüfung 29.11.: „geschützter Core-Spieler“ stand zweimal).
  const boardText = coaching ? `${coaching.boardReaction.title} ${coaching.boardReaction.description}` : "";
  const hinweise = (preview?.warnings ?? [])
    .filter((w) => w !== "team_would_fall_under_7")
    .map((w) => translateSellWarning(w))
    .filter((h) => !boardText.includes(h.trim()))
    .slice(0, 2);
  // Stempel `vertragAufloesen`: der Knopf gilt immer, auch ohne offenes Fenster. Ist der Verkaufsweg selbst schon eine Aufloesung (kein Kaeufer), ersetzt er "Verkaufen".
  const aufloesung = preview?.vertragAufloesung ?? null;
  const nurAufloesung = Boolean(aufloesung && preview?.aufloesung);
  const ackNoetig =
    coaching != null && (coaching.boardReaction.requiresStrongAcknowledgment || (coaching.gmSoftBlockStarSell && (coaching.keepIntentScore ?? 0) >= 55));
  const kannVerkaufen = !props.readOnly && Boolean(preview?.canSell) && !props.busy && (!ackNoetig || props.riskAcknowledged);
  // TRANSFERS IMMER: kein Fenster offen heisst vormerken, nicht gesperrt. Kein Sofortverkauf, kein Abschlag (Chris 18.12.).
  const vormerkModus = Boolean(props.onVormerken) && !props.readOnly && transferImmerAktiv(gameState) && !isTransferSellPhaseOpen(gameState);
  const vormerkFenster = VORMERK_FENSTER_ZU[naechstesVerkaufsFenster(gameState)];
  const vorgemerkt = (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.teamId === teamId && v.activePlayerId === subject.activePlayerId);
  const sperrText = vormerkModus || mitVermittler || frisch
    ? null
    : props.readOnly
    ? "Dieses Team ist nur zum Ansehen freigegeben."
    : sperren[0] ?? (ackNoetig && !props.riskAcknowledged ? "Bitte die Board-Warnung bestätigen." : null);

  // Die Verkaufswege stehen im Fenster und, mit Stempel `interesseStufen`, auch rechts in „Wer ihn will“.
  const wege = (vorOeffnen?: () => void) =>
    preview ? (
          <VerkaufsWege
            name={subject.playerName}
            gender={gameState.players.find((p) => p.id === subject.playerId)?.gender}
            marktwert={preview.abloese?.marktwert ?? info?.marktwert ?? mw}
            kaufpreis={preview.activePlayer?.purchasePrice ?? null}
            abloese={preview.abloese}
            vertragBis={vertragBis}
            wechselZeit={wechselZeit}
            vermittler={vermittler ? {
              regelAktiv: Boolean(vermittler.regelAktiv),
              angebot: vermittler.angebot ?? null,
              wege: vermittler.wege ?? null,
              bieter: vermittler.bieter ?? null,
              auftrag: vermittlerAuftrag,
              anzahl: (vermittler.auftraege ?? []).length,
              max: vermittler.max ?? 3,
              sperre: vermittler?.sperre ?? null,
              busy: vermittlung.busy,
              meldung: vermittlung.meldung,
              beauftragen: vermittlung.beauftragen,
              zurueck: vermittlung.zurueck,
              mitZusage: vermittler.mitZusage,
              antworte: vermittlung.antworte,
            } : null}
            verletzt={istVerletzt(gameState, subject.playerId, teamId)}
            darfVerwalten={!props.readOnly}
            transferliste={{ gameState, playerId: subject.playerId, onOeffnen: !props.readOnly && props.openTransferliste ? () => { vorOeffnen?.(); props.openTransferliste?.(subject.playerId); } : undefined }}
          />
    ) : null;

  return (
    <div className="tmk tmk-tisch-host" data-testid="verkaufs-tisch-host">
      <div className="schleier" role="dialog" aria-modal="true" aria-label="Verkaufsfenster" data-testid="tm-verkaufs-tisch">
        <div className="dlg kurz">
          <div className="dk">
            <em>{frisch ? "Verkauf gesperrt" : preview?.aufloesung ? (vormerkModus ? "Auflösung zusagen" : "Auflösung") : vormerkModus && !mitVermittler ? "Verkauf zusagen" : "Verkauf"}</em>
            <h2><SpielerLink id={subject.playerId} als="span">{subject.playerName}</SpielerLink></h2>
            <span className="sp" />
            {/* In der Kopfzeile, damit die Verkaufsspalte keine Höhe verliert. */}
            {interesse ? <WerIhnWillKopf ansicht={interesse} onOeffnen={() => setInteresseOffen(true)} /> : null}
            {mitVermittler ? null : (
              <div className="schritte">
                <span className="an">1 Verhandeln</span>
                <span>2 Abschließen</span>
              </div>
            )}
            <button type="button" className="zu" onClick={props.onSchliessen} aria-label="Schließen" disabled={beschaeftigt}>×</button>
          </div>
          <div className="dg">
            {/* Spieler und Vertrag heute */}
            <VerkaufsSpielerSpalte subject={subject} besteDisziplin={besteDisziplin} bild={bild} gehalt={gehalt} laufzeit={laufzeit} vertragBis={vertragBis} mw={mw} mwAktuell={info?.marktwert ?? null} preis={preis} vkWeg ohneMarktwert={mitVermittler} />
            {/* Leistung und Zustand */}
            <LeistungsSpalte info={info} modus="verl" laedt={false} />
            {/* Verkauf jetzt */}
            <div>
              <div className="dsp">
                <h4>{mitVermittler ? "Verkaufen" : vormerkModus && !frisch ? `Verkauf ${vormerkFenster}` : "Verkauf jetzt"}</h4>
                {props.busy && !preview ? <div className="hin">Vorschau lädt …</div> : null}
                {!preview && !props.busy && props.error ? (
                  <div className="hin w" data-testid="tm-verkauf-fehler">
                    {fehlerText}
                    {props.onNeuLaden ? <> <button type="button" className="knopf klein" onClick={props.onNeuLaden}>Erneut laden</button></> : null}
                  </div>
                ) : null}
                {frisch ? (
                  <div className="hin w" data-testid="tm-verkauf-frisch-verlaengert"><b>{frischVerlaengertText(frisch)}.</b> Bis dahin bleibt {subject.playerName} im Kader: kein Verkauf, keine Transferliste, keine Angebote.</div>
                ) : preview && mitVermittler ? (
                  <>
                    {wege()}
                  </>
                ) : preview ? (
                  <>
                    <div className="regler">
                      <div className="o">
                        <strong className="t">{preis != null ? de(preis, 1) : "—"}</strong>
                        <small title={SAISON_MW_ERKLAERUNG}>C Ablöse<br />{zumMw != null ? <><Delta wert={zumMw} nk={1} /> zum Saison-MW</> : ""}</small>
                      </div>
                    </div>
                    <h4>Angebot</h4>
                    <div className="gz" data-testid="tm-verkauf-angebot">
                      <span>{vormerkModus ? "Markt · Schätzung von heute" : "Markt · Sofortverkauf"}<small title={SAISON_MW_ERKLAERUNG}>{vkWegAktivFuer(gameState as never) ? " nach Marktwert" : ""}</small></span>
                      <b className="t">{betragC(preis)}</b>
                    </div>
                  </>
                ) : null}
                {zusageHinweis && !frisch ? <div className="hin w" data-testid="tm-verkauf-zusage">{zusageHinweis}</div> : null}
                {/* Board-Bilanz „Verkaufen X · Halten Y“: dieselbe Quelle wie die Einschätzung (`boardBilanzZahlen`), reine Information. */}
                {frisch ? null : <BoardBilanzZeile coaching={coaching} gender={gameState.players.find((p) => p.id === subject.playerId)?.gender} ohneSofortPreis={mitVermittler} />}
                {/* Die Hinweise erklaeren den Sofortverkaufspreis; mit Spielervermittler gibt es den nicht mehr. */}
                {mitVermittler || frisch ? null : hinweise.map((h) => (<div key={h} className="hin a">{h}</div>))}
                {/* Nur wenn eine Bestaetigung noetig ist; sonst steht die Meinung des Vorstands oben in einem Satz. */}
                {coaching && !props.readOnly && ackNoetig && (!mitVermittler || Boolean(preview?.aufloesung && !aufloesung)) ? (
                  <div className="hin a" data-testid="tm-verkauf-board">
                    <b>{coaching.boardReaction.title}.</b> {coaching.boardReaction.description}
                    <label className="vk-ack" data-testid="transfer-sell-risk-ack">
                      <input type="checkbox" checked={props.riskAcknowledged} onChange={(e) => props.onRiskAcknowledgedChange(e.target.checked)} />
                      <span> Ich verkaufe trotz Board-Warnung.</span>
                    </label>
                  </div>
                ) : null}
                {vormerkModus && !frisch && (!mitVermittler || vorgemerkt || preview?.aufloesung) ? (
                  <div className="hin a" data-testid="tm-verkauf-vormerk-hinweis">
                    <b>{vorgemerkt ? `Zugesagt: ${preview?.aufloesung ? "Auflösung" : "Verkauf"} ${vormerkFenster}.` : "Gerade ist kein Transferfenster offen."}</b>{" "}
                    {preview?.aufloesung
                      ? `${subject.playerName} bleibt im Kader, spielt weiter und wird weiter bezahlt. Kein Käufer: ${vormerkFenster} wird der Vertrag aufgelöst, ohne Erlös, mit Abfindung.`
                      : `${subject.playerName} bleibt im Kader, spielt weiter und wird weiter bezahlt. Er geht ${vormerkFenster} zum Wert, den er DANN hat, ohne Abschlag.`}
                    Bis dahin lässt sich das zurücknehmen.
                  </div>
                ) : null}
                {kaderVerkaufsWarnung(gameState, teamId, subject.playerId, preview?.rosterBefore, pflichtKaderFuer(gameState)) ? <div className="hin w" data-testid="tm-verkauf-kader-warnung"><b>{kaderVerkaufsWarnung(gameState, teamId, subject.playerId, preview?.rosterBefore, pflichtKaderFuer(gameState))}</b></div> : null}
                {sperrText && preview ? <div className="hin w" data-testid="tm-verkauf-sperre">{sperrText}</div> : null}
                <div className="dfuss">
                  <button type="button" className="knopf" onClick={props.onSchliessen} disabled={beschaeftigt}>Abbrechen</button>
                  <span className="sp" />
                  {aufloesung && !props.readOnly ? (
                    <button type="button" className="knopf rot" disabled={props.busy || (ackNoetig && !props.riskAcknowledged)} onClick={() => setAufloesenOffen(true)} data-testid="tm-aufloesen">
                      Vertrag auflösen
                    </button>
                  ) : null}
                  {frisch ? null : vormerkModus && (!mitVermittler || (vorgemerkt && !vermittlerAuftrag) || (preview?.aufloesung && !aufloesung)) ? (
                    <button
                      type="button"
                      className="knopf haupt"
                      disabled={props.busy}
                      onClick={() =>
                        void props.onVormerken?.({ art: "verkauf", teamId, activePlayerId: subject.activePlayerId, playerName: subject.playerName, aktion: vorgemerkt ? "zuruecknehmen" : "vormerken" })
                      }
                      data-testid={vorgemerkt ? "tm-vormerken-zurueck" : "tm-vormerken"}
                    >
                      {vorgemerkt ? "Zusage zurücknehmen" : `${vormerkFenster[0].toUpperCase()}${vormerkFenster.slice(1)} zusagen`}
                    </button>
                  ) : nurAufloesung || (mitVermittler && !(preview?.aufloesung && !aufloesung)) ? null : (
                    <button type="button" className={`knopf haupt ${kannVerkaufen ? "" : "zu"}`} disabled={!kannVerkaufen} onClick={() => void props.onVerkaufen()} data-testid="tm-verkaufen">
                      {preview?.aufloesung ? "Vertrag auflösen" : preis != null ? `Für ${de(preis, 1)} C verkaufen` : "Verkaufen"}
                    </button>
                  )}
                </div>
              </div>
            </div>
            {/* Was der Verkauf bedeutet */}
            <div>
              <div className="dsp">
                <h4>{frisch ? "Was ein Verkauf später bedeutet" : "Was der Verkauf bedeutet"}</h4>
                <div className="fw" data-testid="tm-verkauf-bedeutung">
                  {mitVermittler ? null : (<>
                  <div className="z"><span>Ablöse</span><b className="t plus">+{betragC(preis).replace("−", "")}</b></div>
                  <div className="z"><span>{nurAufloesung ? `Abfindung (${Math.round((aufloesung?.anteil ?? 0.8) * 100)} % Restgehalt)` : "Restgehalt zahlt der Verkäufer"}</span><b className="t minus">−{betragC(restgehalt).replace("−", "")}</b></div>
                  <div className="z sum"><span>Netto</span><b className="t">{betragC(netto)}</b></div>
                  <div className="z" data-testid="tm-verkauf-ausgebbar">
                    <span>{`Davon ausgebbar (Verkaufserlös zu ${Math.round(freiAnteil * 100)} % frei)`}</span>
                    <b className="t">{betragC(ausgebbar)}</b>
                  </div>
                  </>)}
                  {mitVermittler && (aufloesung || preview?.aufloesung) ? (
                    <div className="z" data-testid="tm-verkauf-aufloesung-kosten" title="Ohne Käufer: Der Vertrag endet, du zahlst die Abfindung und bekommst kein Geld."><span>Auflösen ohne Käufer kostet{(aufloesung ?? preview?.aufloesung)?.verzicht?.betrag ? ` (${(aufloesung ?? preview?.aufloesung)!.verzicht!.er} verzichtet auf ${betragC((aufloesung ?? preview?.aufloesung)!.verzicht!.betrag)})` : (aufloesung?.anteil ?? preview?.aufloesung?.anteil) != null ? ` (${Math.round((aufloesung?.anteil ?? preview?.aufloesung?.anteil ?? 0) * 100)} % vom Restgehalt)` : ""}</span><b className="t">{betragC(aufloesung?.abfindung ?? preview?.buyoutCost ?? 0)}</b></div>
                  ) : null}
                  {mitVermittler && freiAnteil < 1 ? <div className="z"><span>Vom Erlös frei zum Ausgeben</span><b className="t">{Math.round(freiAnteil * 100)} %</b></div> : null}
                  <div className="z"><span>Gehalt frei, zu 100 % in den Gehaltstopf</span><b className="t plus">+{betragC(gehalt).replace("−", "")}<small>je Saison</small></b></div>
                  <div className="z"><span>Kader danach</span><b className="t">{(mitVermittler && preview?.rosterBefore != null ? Math.max(0, preview.rosterBefore - 1) : preview?.rosterAfter) ?? "—"}<small>Pflicht {pflichtKaderFuer(gameState)}</small></b></div>
                  {mitVermittler ? null : <div className="z"><span>Kasse danach</span><b className="t">{betragC(preview?.cashAfter ?? null)}</b></div>}
                </div>
                <AbschiedZeile gameState={gameState} teamId={teamId} playerId={subject.playerId} />
                <KaderraengeWennErGeht gameState={gameState} teamId={teamId} playerId={subject.playerId} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {aufloesenOffen && aufloesung ? (
        <VertragAufloesenDialog
          name={subject.playerName}
          aufloesung={aufloesung}
          kasse={preview?.cashBefore ?? null}
          gehaltVorher={preview?.teamSalaryBefore ?? null}
          gehaltSpieler={gehalt}
          kaderVorher={preview?.rosterBefore ?? null}
          busy={props.busy}
          fehler={fehlerText}
          zusatz={<AbschiedZeile gameState={gameState} teamId={teamId} playerId={subject.playerId} />}
          onBestaetigen={() => void props.onVerkaufen(true)}
          onAbbrechen={() => setAufloesenOffen(false)}
        />
      ) : null}
      {interesse && interesseOffen ? (
        <WerIhnWillFenster ansicht={interesse} gameState={gameState} bildUrl={bild} onSchliessen={() => setInteresseOffen(false)}>
          {frisch || !mitVermittler ? <div className="hin">{frisch ? frischVerlaengertText(frisch) : "Verkauft wird im Verkaufsfenster."}</div> : wege(() => setInteresseOffen(false))}
        </WerIhnWillFenster>
      ) : null}
    </div>
  );
}
