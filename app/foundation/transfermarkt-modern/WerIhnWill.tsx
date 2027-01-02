"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { InteresseAnsicht } from "@/lib/market/interesse-ansicht";
import type { InteresseKlub } from "@/lib/market/interesse";
import type { InteresseStufe } from "@/lib/market/interesse-aufschlag";
import { pronomen, type Pronomen } from "@/lib/text/pronomen";

import { betragC, de } from "./tm-format";
import "./transfermarkt-modern.css";
import "./wer-ihn-will.css";
import { TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

/**
 * „WER IHN WILL“ (27.12., Paket KM3, Mockup `4-interesse`, Doku `docs/regeln/interesse-stufen.md`): links der Spieler und wie die Forderung
 * entsteht, in der Mitte die vier Stufen mit den Klubs, rechts die Verkaufswege (dieselbe Komponente wie im Verkaufsfenster).
 * Reine Anzeige: alle Zahlen und Sätze kommen vom Server (`/api/transfermarkt/interesse`).
 */

/** `plaetze`: so viele Logos passen über die Stufe, der Rest steht als „+ n weitere“. */
const STUFEN: Array<{ stufe: InteresseStufe; plaetze: number; titel: (pr: Pronomen) => string; unter: (pr: Pronomen) => string }> = [
  { stufe: "beobachtet", plaetze: 8, titel: () => "Beobachtet", unter: () => "Scout war da" },
  { stufe: "interessiert", plaetze: 6, titel: () => "Interessiert", unter: (pr) => `${pr.Er} passt in eine Lücke` },
  { stufe: "will", plaetze: 4, titel: (pr) => `Will ${pr.ihn}`, unter: () => "Bedarf und Geld sind da" },
  { stufe: "bietet", plaetze: 4, titel: () => "Bietet", unter: () => "Liegt auf dem Tisch" },
];

const vorzeichen = (wert: number) => `${wert > 0 ? "+ " : wert < 0 ? "− " : ""}${de(Math.abs(wert), Number.isInteger(wert) ? 0 : 1)} %`;

function Logo({ klub, gameState }: { klub: InteresseKlub; gameState: GameState }) {
  const url = klub.ausland ? auslandLogoUrl(klub.teamId) : getTeamLogoBrowserUrl(klub.teamId, gameState.teams.find((t) => t.teamId === klub.teamId)?.logoPath);
  const kuerzel = <i className="kein-logo" aria-hidden="true">{klub.name.split(/\s+/).filter((w) => !w.startsWith("(")).map((w) => w[0]).join("").slice(0, 3)}</i>;
  return <OptimizedMediaImage className="klub-logo" src={url} alt="" fallback={kuerzel} />;
}

/** Die Preisleiste: Marktwert, Forderung und das Stück dazwischen. */
function Leiste({ marktwert, forderung }: { marktwert: number; forderung: number }) {
  const unten = Math.min(marktwert, forderung) * 0.85;
  const oben = Math.max(marktwert, forderung) * 1.17 || 1;
  const ort = (wert: number) => Math.max(0, Math.min(100, ((wert - unten) / (oben - unten)) * 100));
  const eng = Math.abs(ort(forderung) - ort(marktwert)) < 14;
  const hoeher = forderung >= marktwert;
  // Gleicher Betrag: eine Marke mit beiden Namen statt zweier Beschriftungen übereinander.
  const gleich = betragC(marktwert) === betragC(forderung);
  return (
    <div className="skala" data-testid="wiw-leiste">
      <i className="fuell" style={{ left: `${Math.min(ort(marktwert), ort(forderung))}%`, width: `${Math.abs(ort(forderung) - ort(marktwert))}%` }} />
      {gleich ? (
        <span className="mark fo" style={{ left: `${ort(forderung)}%` }}><b className="t">{betragC(forderung)}</b><small>Marktwert und Forderung</small></span>
      ) : (
        <>
          <span className={`mark${eng ? (hoeher ? " links" : " rechts") : ""}`} style={{ left: `${ort(marktwert)}%` }}><b className="t">{betragC(marktwert)}</b><small>Marktwert</small></span>
          <span className={`mark fo${eng ? (hoeher ? " rechts" : " links") : ""}`} style={{ left: `${ort(forderung)}%` }}><b className="t">{betragC(forderung)}</b><small>Forderung</small></span>
        </>
      )}
    </div>
  );
}

export function WerIhnWillFenster(props: {
  ansicht: InteresseAnsicht;
  gameState: GameState;
  bildUrl: string | null;
  /** Die Verkaufswege rechts. */
  children: ReactNode;
  onSchliessen: () => void;
}) {
  const { ansicht, gameState } = props;
  const pr = pronomen(gameState.players.find((p) => p.id === ansicht.playerId));
  useEscSchliesst(true, props.onSchliessen);
  useZuBeiTeamseite(props.onSchliessen);
  // Das Fenster oeffnet nur auf Klick; beim Vorrendern gibt es kein `document`.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="tmk tmk-tisch-host wiw-host">
      <div className="wiw" role="dialog" aria-modal="true" aria-label={`Wer ${ansicht.name} will`} data-testid="wer-ihn-will">
        <header className="wiw-kopf">
          <div><span>Verkaufen</span><h2>{ansicht.name}</h2></div>
          <button type="button" className="zurueck" onClick={props.onSchliessen} data-testid="wiw-zurueck">Zurück</button>
        </header>
        <div className="wiw-buehne">
          <section className="tafel will">
            <div className="gross"><OptimizedMediaImage className="wiw-bild" src={props.bildUrl} alt={ansicht.name} loading="eager" fetchPriority="high" /></div>
            <dl className="zl">
              {ansicht.zeilen.map((z) => (
                <div key={z.art} className={z.prozent != null && z.prozent > 0 ? "gut2" : z.prozent != null && z.prozent < 0 ? "minus2" : undefined}>
                  <dt>{z.label}</dt>
                  <dd className="t">{z.betrag != null ? betragC(z.betrag) : vorzeichen(z.prozent ?? 0)}</dd>
                </div>
              ))}
              <div className="su" data-testid="wiw-forderung">
                <dt>{ansicht.wunschpreis != null ? "Dein Wunschpreis" : "Forderung heute"}</dt>
                <dd className="t">{ansicht.forderung == null ? "ablösefrei" : betragC(ansicht.forderung)}</dd>
              </div>
            </dl>
            <p className="hinw">
              {ansicht.forderung == null
                ? "Der Vertrag läuft aus: Es gibt keine Ablöse."
                : ansicht.wunschpreis != null
                  ? "Dein Preis gilt, auch wenn das Interesse sinkt. Der Marktwert bleibt."
                  : "Sinkt das Interesse, sinkt auch der Preis. Der Marktwert bleibt."}
            </p>
          </section>

          <section className="tafel mitte">
            <header><h2>Wer {pr.ihn} will</h2><small>je ernster, desto teurer</small></header>
            <div className="wiw-treppe">
              {STUFEN.map((s, i) => {
                const alle = ansicht.klubs.filter((k) => k.stufe === s.stufe);
                const ohneNamen = s.stufe === "bietet" ? ansicht.weitereBieter : 0;
                const zeigen = alle.slice(0, alle.length > s.plaetze ? s.plaetze - 1 : s.plaetze);
                const rest = alle.length - zeigen.length + ohneNamen;
                return (
                  <div key={s.stufe} className={`stf s${i}${alle.length + ohneNamen === 0 ? " leer" : ""}`} data-testid={`wiw-stufe-${s.stufe}`}>
                    <div className={`lg${zeigen.length > s.plaetze / 2 ? " zwei" : ""}`}>
                      {zeigen.map((k) => (
                        <span key={k.teamId} title={`${k.name} ${k.grund}`}>
                          <TeamLink id={k.teamId} als="span" className="durch-link"><Logo klub={k} gameState={gameState} /></TeamLink>
                          <small><TeamLink id={k.teamId} als="span">{k.name}</TeamLink></small>
                        </span>
                      ))}
                      {rest > 0 ? <em>+ {rest} weitere</em> : null}
                      {alle.length + ohneNamen === 0 ? <em>niemand</em> : null}
                    </div>
                    <div className="sockel"><b>{s.titel(pr)}</b><small>{s.unter(pr)}</small></div>
                  </div>
                );
              })}
            </div>
            {ansicht.forderung == null ? null : <Leiste marktwert={ansicht.marktwert} forderung={ansicht.forderung} />}
            <ul className="was">
              {ansicht.klubs.length === 0 ? <li><span>Gerade fragt niemand nach {pr.ihm}.</span></li> : null}
              {ansicht.klubs.slice(0, 3).map((k) => (
                <li key={k.teamId}><TeamLink id={k.teamId} als="span" className="durch-link"><Logo klub={k} gameState={gameState} /></TeamLink><span><b><TeamLink id={k.teamId} als="span">{k.name}</TeamLink></b> {k.grund}</span></li>
              ))}
            </ul>
          </section>

          <section className="tafel seite">
            <header><h2>Wie verkaufst du?</h2></header>
            <div className="wege">{props.children}</div>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Die Kurzfassung in der Kopfzeile des Verkaufsfensters. */
export function WerIhnWillKopf(props: { ansicht: InteresseAnsicht; onOeffnen: () => void }) {
  const { ansicht } = props;
  return (
    <span className="wiw-kopfzeile" data-testid="tm-wer-ihn-will">
      <small className="t">{ansicht.zeilen.find((z) => z.art === "ernste")?.label}{ansicht.forderung == null ? "" : ` · Forderung heute ${betragC(ansicht.forderung)}`}</small>
      <button type="button" className="knopf klein" onClick={props.onOeffnen} data-testid="tm-wer-ihn-will-oeffnen">Wer {ansicht.ihn} will</button>
    </span>
  );
}

/** Der kleine Kasten in der Kaderansicht: die Kurzfassung und der Weg ins Fenster. */
export function WerIhnWillKasten(props: { ansicht: InteresseAnsicht; onOeffnen: () => void }) {
  const { ansicht } = props;
  const ernste = ansicht.zeilen.find((z) => z.art === "ernste");
  const zu = ansicht.zeilen.find((z) => z.art === "zuschauer");
  return (
    <div className="vorst wiw-kasten" data-testid="tm-wer-ihn-will">
      <b>{ernste?.label}{zu ? `, ${zu.label.toLowerCase()}` : ""}.</b>
      {ansicht.forderung == null ? null : <small className="t">Forderung heute {betragC(ansicht.forderung)}, Marktwert {betragC(ansicht.marktwert)}.</small>}
      <div className="akt"><button type="button" className="knopf" onClick={props.onOeffnen} data-testid="tm-wer-ihn-will-oeffnen">Wer {ansicht.ihn} will</button></div>
    </div>
  );
}
