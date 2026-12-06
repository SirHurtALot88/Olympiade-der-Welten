"use client";

import { useMemo } from "react";

import SpielerBildUndFigur from "@/app/foundation/shared/SpielerBildUndFigur";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { describeSellPreviewIssue, translateSellBlockingReason, translateSellWarning } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import { vertragLaeuftAus } from "@/lib/contracts/vertragslaufzeit";
import { baueVerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { pflichtKaderFuer, resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import type { TransfermarktSellPreviewSubject, TransfermarktSellSummary, UseMarketSellDerivationsInput } from "@/lib/foundation/tabs/use-market-sell-derivations";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import { SAISON_MW_ERKLAERUNG } from "@/lib/market/transfermarkt-sale-factor";
import { verkaufserloeseFreiAnteil } from "@/lib/market/transferfenster-gemeinsam";

import LeistungsSpalte from "./LeistungsSpalte";
import { betragC, de, jeSpieltag, rangText } from "./tm-format";
import "./transfermarkt-modern.css";

/**
 * VERKAUFSFENSTER (Chris 29.11., Mockup `public/mockups/team-seite-modern-28-11.html`, Fenster „Verkaufen“): dasselbe Fenster wie der
 * Verhandlungstisch — über der Seite, nie ein Panel unter ihr. Vier Spalten: Spieler und Vertrag heute · Leistung und Zustand ·
 * Verkauf jetzt · Was der Verkauf bedeutet. Einheit C. Alle Zahlen kommen aus der Verkaufs-Vorschau des Servers
 * (`/api/transfermarkt/sell`, dryRun); die Vorstands-Quote aus `resolveVorstandFreigabe`. Verkaufen ist immer erlaubt: keine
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
  onVerkaufen: () => void | Promise<void>;
  onNeuLaden?: () => void;
};

export default function VerkaufsTisch(props: VerkaufsTischProps) {
  const { subject, preview, gameState, teamId } = props;
  const beschaeftigt = props.busy && preview != null;
  useEscSchliesst(!beschaeftigt, props.onSchliessen);

  const player = gameState.players.find((p) => p.id === subject.playerId) ?? null;
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === subject.playerId) ?? null;
  const info = useMemo(
    () => (player ? baueVerhandlungsInfo({ gameState, viewerTeamId: teamId, player, rosterEntry: eintrag }) : null),
    [gameState, teamId, player, eintrag],
  );
  const besteDisziplin = Object.entries(player?.disciplineRatings ?? {}).sort((a, b) => Number(b[1] ?? 0) - Number(a[1] ?? 0))[0]?.[0] ?? "hockey";
  const bild = player ? getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null) ?? subject.portraitUrl ?? null : subject.portraitUrl ?? null;

  const gehalt = preview?.activePlayer?.salary ?? eintrag?.salary ?? null;
  const laufzeit = preview?.activePlayer?.contractLength ?? eintrag?.contractLength ?? null;
  const mw = preview?.marketValueReference ?? null;
  const preis = preview?.salePrice ?? null;
  const restgehalt = preview?.buyoutCost ?? 0;
  const netto = preview?.netProceeds ?? preis;
  const zumMw = preis != null && mw != null ? preis - mw : null;
  const freigabe = useMemo(() => resolveVorstandFreigabe(gameState, teamId), [gameState, teamId]);
  const raenge = useMemo(() => kaderraengeWennErGeht(gameState, teamId, subject.playerId), [gameState, teamId, subject.playerId]);
  const disziplinNamen = useMemo(() => Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const)), [gameState.disciplines]);
  const quote = freigabe.anteil;
  const freiAnteil = verkaufserloeseFreiAnteil(quote);
  const ausgebbar = netto != null ? netto * freiAnteil : null;

  // Rohe API-Kennungen (`phase_blocked:…`) gehören nie ins Fenster: dieselbe Übersetzung wie früher auf der Verkaufsseite.
  const fehlerText = props.error ? describeSellPreviewIssue(props.error, gameState.season?.matchdayIds?.length || 10).message : null;
  const sperren = (preview?.blockingReasons ?? []).map((g) => translateSellBlockingReason(g));
  const coaching = preview?.coaching ?? null;
  // Steht derselbe Satz schon in der Board-Reaktion, nicht doppelt zeigen (Sichtprüfung 29.11.: „geschützter Core-Spieler“ stand zweimal).
  const boardText = coaching ? `${coaching.boardReaction.title} ${coaching.boardReaction.description}` : "";
  const hinweise = (preview?.warnings ?? [])
    .filter((w) => w !== "team_would_fall_under_7")
    .map((w) => translateSellWarning(w))
    .filter((h) => !boardText.includes(h.trim()))
    .slice(0, 2);
  const ackNoetig =
    coaching != null && (coaching.boardReaction.requiresStrongAcknowledgment || (coaching.gmSoftBlockStarSell && (coaching.keepIntentScore ?? 0) >= 55));
  const kannVerkaufen = !props.readOnly && Boolean(preview?.canSell) && !props.busy && (!ackNoetig || props.riskAcknowledged);
  const sperrText = props.readOnly
    ? "Dieses Team ist nur zum Ansehen freigegeben."
    : sperren[0] ?? (ackNoetig && !props.riskAcknowledged ? "Bitte die Board-Warnung bestätigen." : null);

  return (
    <div className="tmk tmk-tisch-host" data-testid="verkaufs-tisch-host">
      <div className="schleier" role="dialog" aria-modal="true" aria-label="Verkaufsfenster" data-testid="tm-verkaufs-tisch">
        <div className="dlg kurz">
          <div className="dk">
            <em>Verkauf</em>
            <h2>{subject.playerName}</h2>
            <span className="sp" />
            <div className="schritte">
              <span className="an">1 Verhandeln</span>
              <span>2 Abschließen</span>
            </div>
            <button type="button" className="zu" onClick={props.onSchliessen} aria-label="Schließen" disabled={beschaeftigt}>×</button>
          </div>
          <div className="dg">
            {/* Spieler und Vertrag heute */}
            <div>
              <div className="buehne-f" style={{ backgroundImage: `url(${einsatzlisteKulisseBild(besteDisziplin)})` }}>
                <SpielerBildUndFigur className="bf-paar" playerId={subject.playerId} name={subject.playerName} portraitUrl={bild} hoehe="calc(9.5 * var(--u))" />
                <div className="txt">
                  <em>{subject.className} · {subject.race}</em>
                  <h3>{subject.playerName}</h3>
                </div>
              </div>
              <div className="dsp">
                <h4>Vertrag heute</h4>
                <div className="gz"><span>Gehalt je Saison</span><b className="t">{betragC(gehalt)}<small>{betragC(jeSpieltag(gehalt), 2)} je Spieltag</small></b></div>
                <div className="gz"><span>Restlaufzeit</span><b className="t">{laufzeit == null ? "—" : vertragLaeuftAus(laufzeit) ? "läuft aus" : `${laufzeit} ${laufzeit === 1 ? "Saison" : "Saisons"}`}</b></div>
                {/* Zwei Marktwerte, zwei Namen (Chris-Meldung zuxbr3): der Verkauf rechnet gegen den zum Saisonende EINGEFRORENEN Saison-MW, das Profil zeigt den laufenden. */}
                <div className="gz" title={SAISON_MW_ERKLAERUNG} data-testid="tm-verkauf-saison-mw"><span>Saison-MW</span><b className="t">{betragC(mw)}</b></div>
                <div className="gz"><span>MW aktuell</span><b className="t">{betragC(info?.marktwert ?? mw)}</b></div>
                <div className="gz"><span>Aktueller VK</span><b className="t">{betragC(preis)}</b></div>
                {/* „Unter den besten 6“ und „OVR-Rang im Kader“ stehen in der Leistungsspalte („Im Kader“); hier standen sie doppelt (Sichtprüfung 29.11.). */}
              </div>
            </div>
            {/* Leistung und Zustand */}
            <LeistungsSpalte info={info} modus="verl" laedt={false} />
            {/* Verkauf jetzt */}
            <div>
              <div className="dsp">
                <h4>Verkauf jetzt</h4>
                {props.busy && !preview ? <div className="hin">Vorschau lädt …</div> : null}
                {!preview && !props.busy && props.error ? (
                  <div className="hin w" data-testid="tm-verkauf-fehler">
                    {fehlerText}
                    {props.onNeuLaden ? <> <button type="button" className="knopf klein" onClick={props.onNeuLaden}>Erneut laden</button></> : null}
                  </div>
                ) : null}
                {preview ? (
                  <>
                    <div className="regler">
                      <div className="o">
                        <strong className="t">{preis != null ? de(preis, 1) : "—"}</strong>
                        <small title={SAISON_MW_ERKLAERUNG}>C Ablöse<br />{zumMw != null ? `${zumMw >= 0 ? "+" : "−"}${de(Math.abs(zumMw), 1)} zum Saison-MW` : ""}</small>
                      </div>
                    </div>
                    <h4>Angebot</h4>
                    <div className="gz" data-testid="tm-verkauf-angebot">
                      <span>Markt · Sofortverkauf<small title={SAISON_MW_ERKLAERUNG}> Faktor {preview.saleFactor != null ? de(preview.saleFactor, 2) : "—"} auf Saison-MW</small></span>
                      <b className="t">{betragC(preis)}</b>
                    </div>
                    <div className="hin">
                      Verkäufe unter Marktwert sind erlaubt. Ob es sich lohnt, zeigt die Spalte rechts: Erlös, frei werdendes Gehalt und die Lücke im Kader.
                    </div>
                  </>
                ) : null}
                {hinweise.map((h) => (<div key={h} className="hin a">{h}</div>))}
                {coaching && !props.readOnly ? (
                  <div className="hin a" data-testid="tm-verkauf-board">
                    <b>{coaching.boardReaction.title}.</b> {coaching.boardReaction.description}
                    {ackNoetig ? (
                      <label className="vk-ack" data-testid="transfer-sell-risk-ack">
                        <input type="checkbox" checked={props.riskAcknowledged} onChange={(e) => props.onRiskAcknowledgedChange(e.target.checked)} />
                        <span> Ich verkaufe trotz Board-Warnung.</span>
                      </label>
                    ) : null}
                  </div>
                ) : null}
                {sperrText && preview ? <div className="hin w" data-testid="tm-verkauf-sperre">{sperrText}</div> : null}
                <div className="dfuss">
                  <button type="button" className="knopf" onClick={props.onSchliessen} disabled={beschaeftigt}>Abbrechen</button>
                  <span className="sp" />
                  <button type="button" className={`knopf haupt ${kannVerkaufen ? "" : "zu"}`} disabled={!kannVerkaufen} onClick={() => void props.onVerkaufen()} data-testid="tm-verkaufen">
                    {preis != null ? `Für ${de(preis, 1)} C verkaufen` : "Verkaufen"}
                  </button>
                </div>
              </div>
            </div>
            {/* Was der Verkauf bedeutet */}
            <div>
              <div className="dsp">
                <h4>Was der Verkauf bedeutet</h4>
                <div className="fw" data-testid="tm-verkauf-bedeutung">
                  <div className="z"><span>Ablöse</span><b className="t plus">+{betragC(preis).replace("−", "")}</b></div>
                  <div className="z"><span>Restgehalt zahlt der Verkäufer</span><b className="t minus">−{betragC(restgehalt).replace("−", "")}</b></div>
                  <div className="z sum"><span>Netto</span><b className="t">{betragC(netto)}</b></div>
                  <div className="z" data-testid="tm-verkauf-ausgebbar">
                    <span>{freiAnteil >= 1 && quote < 1 ? "Davon ausgebbar (Verkaufserlös zu 100 % frei)" : `Davon ausgebbar (Vorstand ${Math.round(freiAnteil * 100)} %)`}</span>
                    <b className="t">{betragC(ausgebbar)}</b>
                  </div>
                  <div className="z"><span>Gehalt frei, zu 100 % in den Gehaltstopf</span><b className="t plus">+{betragC(gehalt).replace("−", "")}<small>je Saison</small></b></div>
                  <div className="z"><span>Kader danach</span><b className="t">{preview?.rosterAfter ?? "—"}<small>Pflicht {pflichtKaderFuer(gameState)}</small></b></div>
                  <div className="z"><span>Kasse danach</span><b className="t">{betragC(preview?.cashAfter ?? null)}</b></div>
                </div>
                {raenge.length > 0 ? (
                  <>
                    <h4>Kaderränge, wenn er geht</h4>
                    <div className="rw" data-testid="tm-verkauf-raenge">
                      {raenge.filter((w) => w.nachherBest !== w.vorher).slice(0, 8).map((w) => (
                        <div key={w.disziplinId}><span>{disziplinNamen[w.disziplinId] ?? w.disziplinId}</span><b className="t">{w.vorher}. → <span className="minus">{rangText(w.nachherBest, w.nachherSchlecht)}</span></b></div>
                      ))}
                      {raenge.every((w) => w.nachherBest === w.vorher) ? <div style={{ gridColumn: "1 / -1" }}><span>Kein Rang ändert sich.</span></div> : null}
                    </div>
                  </>
                ) : null}
                <div className="hin">Verkaufen ist immer erlaubt. Fällt der Kader unter die Pflichtgröße, wird im selben Fenster nachgekauft.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
