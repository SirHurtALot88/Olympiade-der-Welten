"use client";

import { useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { TransferlisteKnopf } from "@/app/foundation/transferliste/TransferlisteMarke";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import type { GameState } from "@/lib/data/olyDataTypes";
import { vorsichtFaktor } from "@/lib/market/vermittler-bieter";
import { chanceWort } from "@/lib/market/vermittler-chance-wort";
import type { BieterZeile, VermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { pronomen } from "@/lib/text/pronomen";

import { betragC } from "./tm-format";
import { VERMITTLER_GRUND, type VermittlerImPostfach } from "./VermittlerKasten";
import "./vermittler-bieter.css";
import { TeamLink } from "@/components/foundation/broadcast";

/**
 * „WIE VERKAUFST DU?“ (27.12., Paket KM4, Mockup `4-interesse`, `4b-bieter`, `4c-keiner`): selbst verhandeln oder den Vermittler schicken.
 * Mit Vermittler: Mindestpreis, Chance in Worten, Losschicken; danach die Bieter oder ein ehrliches „Niemand beißt an“. Reine Anzeige.
 */
const ZAHL = ["Kein", "Ein", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Elf", "Zwölf"];
const zahl = (n: number) => ZAHL[n] ?? String(n);
const klein = (text: string) => text.toLowerCase();
/** „Einer braucht …“, nicht „Ein braucht …“. */
const wie = (n: number) => (n === 1 ? "Einer" : zahl(n));

function Wappen({ zeile, gameState }: { zeile: BieterZeile; gameState: GameState }) {
  const url = zeile.ausland ? auslandLogoUrl(zeile.teamId) : getTeamLogoBrowserUrl(zeile.teamId, gameState.teams.find((t) => t.teamId === zeile.teamId)?.logoPath);
  const kuerzel = <i aria-hidden="true">{zeile.name.split(/\s+/).filter((w) => !w.startsWith("(")).map((w) => w[0]).join("").slice(0, 3)}</i>;
  return <OptimizedMediaImage className="vb-wappen" src={url} alt="" fallback={kuerzel} />;
}

/** „Elf Klubs angerufen. Sieben brauchen niemanden wie Grimbolt, vier haben kein Geld frei.“ */
export function keinerSatz(e: { gefragt: number; ohneBedarf: number; ohneGeld: number; zuTeuer: number; kaderVoll: number; klubNein: number; spielerNein: number; sonstNein: number; mindestPreis: number }, name: string): string {
  if (e.gefragt === 0) return "Es war kein Klub zu erreichen.";
  const gruende = [
    ...(e.ohneBedarf > 0 ? [`${klein(wie(e.ohneBedarf))} ${e.ohneBedarf === 1 ? "braucht" : "brauchen"} niemanden wie ${name}`] : []),
    ...(e.ohneGeld > 0 ? [`${klein(wie(e.ohneGeld))} ${e.ohneGeld === 1 ? "hat" : "haben"} kein Geld frei`] : []),
    ...(e.zuTeuer > 0 ? [`${klein(wie(e.zuTeuer))} ${e.zuTeuer === 1 ? "zahlt" : "zahlen"} keine ${betragC(e.mindestPreis)}`] : []),
  ];
  if (e.klubNein > 0) gruende.push(`${klein(wie(e.klubNein))} ${e.klubNein === 1 ? "würde" : "würden"} zahlen, ${e.klubNein === 1 ? "will" : "wollen"} ${name} aber nicht in der Mannschaft`);
  if (e.spielerNein > 0) gruende.push(`zu ${klein(e.spielerNein === 1 ? "einem" : zahl(e.spielerNein))} ${e.spielerNein === 1 ? "Klub" : "Klubs"} will ${name} nicht`);
  if (e.sonstNein > 0) gruende.push(`${klein(wie(e.sonstNein))} ${e.sonstNein === 1 ? "darf" : "dürfen"} gerade nicht bieten`);
  if (e.kaderVoll > 0) gruende.push(`${klein(wie(e.kaderVoll))} ${e.kaderVoll === 1 ? "hat" : "haben"} keinen Platz im Kader`);
  const satz = gruende.join(", ");
  return `${zahl(e.gefragt)} ${e.gefragt === 1 ? "Klub" : "Klubs"} angerufen.${satz ? ` ${satz.charAt(0).toUpperCase()}${satz.slice(1)}.` : ""}`;
}

export default function VermittlerBieterWege(props: {
  name: string;
  gender?: string | null;
  ansicht: VermittlerBieterAnsicht;
  imPostfach: VermittlerImPostfach | null;
  kaufpreis: number | null;
  /** Ablöse in Raten: so viel davon kommt in dieser Saison (`null` = alles). */
  dieseSaison: number | null;
  gameState: GameState | null;
  /** `null` = das Fenster ist offen. */
  wechselZeit: string | null;
  anzahl: number;
  max: number;
  verletzt: boolean;
  darfVerwalten: boolean;
  busy: boolean;
  vorschau?: ReactNode;
  onTransferliste: (() => void) | undefined;
  playerId: string | null;
  /** Schon vor dem Klick bekannter Grund, aus dem der Auftrag nicht gebucht würde. */
  sperrGrund?: string | null;
  onLosschicken: (mindestPreis: number) => void;
  onZurueck: () => void;
  onAntwort: (antwort: "annehmen" | "ablehnen", angebot: VermittlerImPostfach) => void;
}) {
  const { ansicht } = props;
  const pr = pronomen(props.gender);
  const [weg, setWeg] = useState<"selbst" | "vermittler">("vermittler");
  const [wunsch, setWunsch] = useState<{ playerId: string; wert: number } | null>(null);
  // Nach dem Wechsel des Spielers gilt wieder dessen Vorschlag.
  const mindest = wunsch?.playerId === ansicht.playerId ? wunsch.wert : ansicht.mindestVorschlag;
  const stelle = (um: number) => setWunsch({ playerId: ansicht.playerId, wert: Math.max(0.5, Math.round((mindest + um) * 2) / 2) });
  const e = ansicht.ergebnis;
  const voll = props.anzahl >= props.max;
  const sperre = !props.darfVerwalten ? "Dieses Team ist nur zum Ansehen freigegeben." : props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : (props.sperrGrund ?? null);
  const liste = props.gameState && props.playerId ? (
    <TransferlisteKnopf gameState={props.gameState} playerId={props.playerId} onOeffnen={props.onTransferliste} className="knopf" />
  ) : null;
  const wahl = e ? "vermittler" : weg;
  const gegen = e?.art === "bieter" && props.kaufpreis != null ? Math.round((e.netto - props.kaufpreis) * 10) / 10 : null;

  return (
    <div className="vb" data-testid="tm-vb">
      <div className="vb-wahl" role="group" aria-label="Wie verkaufst du?">
        <button type="button" className={wahl === "selbst" ? "an" : ""} aria-pressed={wahl === "selbst"} disabled={Boolean(e)} onClick={() => setWeg("selbst")} data-testid="tm-vb-selbst">
          <b>Selbst verhandeln</b>
          <span>Keine Gebühr. Du führst jedes Gespräch.</span>
        </button>
        <button type="button" className={wahl === "vermittler" ? "an" : ""} aria-pressed={wahl === "vermittler"} onClick={() => setWeg("vermittler")} data-testid="tm-vb-vermittler">
          <b>Vermittler schicken</b>
          <span>{Math.round(ansicht.gebuehrAnteil * 100)} % Gebühr, nur wenn er verkauft.</span>
        </button>
      </div>

      {wahl === "selbst" ? (
        <>
          <p>Setz {pr.ihn} auf die Transferliste, dann melden sich Klubs. Du verhandelst jedes Angebot selbst, und jeder zahlt nur bis zu seiner Grenze.</p>
          {liste}
        </>
      ) : !e ? (
        <>
          <div className="vb-preis">
            <div><b>Mindestpreis</b><small>Darunter fragt er dich gar nicht erst</small></div>
            <button type="button" className="knopf" onClick={() => stelle(-0.5)} aria-label="Mindestpreis senken" data-testid="tm-vb-minus">−</button>
            <strong className="t" data-testid="tm-vb-mindest">{betragC(mindest)}</strong>
            <button type="button" className="knopf" onClick={() => stelle(0.5)} aria-label="Mindestpreis erhöhen" data-testid="tm-vb-plus">+</button>
          </div>
          <p>Er ruft jeden Klub an, der Bedarf und Geld hat{props.gameState?.schattenWelt ? ", auch im Ausland" : ""}. Die Antwort steht gleich hier und im Postfach, danach fragt er nach jedem Spieltag neu.</p>
          {ansicht.versuche > 0 ? <p data-testid="tm-vb-herum">Er war in diesem Fenster schon unterwegs. Das hat sich herumgesprochen, die Klubs sind vorsichtiger.</p> : null}
          <div className="vb-unten">
            <div className="vb-chance" data-testid="tm-vb-chance">
              <span>Chance, dass er jemanden findet</span>
              {(() => {
                const wort = chanceWort({ basis: ansicht.chanceBasis * vorsichtFaktor(ansicht.versuche + 1) ** 3, ernste: ansicht.ernste, mindestPreis: mindest, verkaufswert: ansicht.verkaufswert });
                return <b className={wort === "schwach" ? "is-schwach" : wort === "mäßig" ? "is-mittel" : undefined}>{wort}</b>;
              })()}
            </div>
            <button type="button" className={`knopf haupt${sperre ? " zu" : ""}`} disabled={Boolean(sperre) || props.busy} onClick={() => props.onLosschicken(mindest)} data-testid="tm-vb-losschicken">Losschicken</button>
            {sperre ? <small>{sperre}</small> : null}
          </div>
        </>
      ) : e.art === "keiner" ? (
        <>
          <h3 data-testid="tm-vb-keiner">Niemand beißt an</h3>
          <p className="vb-gross">{keinerSatz(e, props.name.split(" ")[0]!)}</p>
          <p>Das kostet nichts. Er fragt nach jedem Spieltag wieder mit mindestens {betragC(e.mindestPreis)}.</p>
          <p>Schickst du ihn in diesem Fenster noch einmal los, bieten die Klubs weniger, denn das spricht sich herum.</p>
          <div className="vb-unten">
            <button type="button" className="knopf haupt" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vb-preis-aendern">Anderen Preis versuchen</button>
            {liste}
          </div>
        </>
      ) : (
        <>
          <h3 data-testid="tm-vb-titel">
            {e.bieter.length === 1
              ? `Ein Klub will ${pr.ihn}`
              : `${zahl(e.bieter.length)} Klubs ${e.bieter[1]!.preis < e.bieter[0]!.preis ? "überbieten sich" : `wollen ${pr.ihn}`}`}
          </h3>
          <ul className="vb-bieter">
            {e.bieter.map((b) => (
              <li key={b.teamId} className={b.gewinnt ? "gewinnt" : undefined} data-testid="tm-vb-bieter">
                {props.gameState ? <TeamLink id={b.teamId} als="span" className="durch-link"><Wappen zeile={b} gameState={props.gameState} /></TeamLink> : <i aria-hidden="true" />}
                <span><b><TeamLink id={b.teamId} als="span">{b.name}</TeamLink></b><small>{b.gewinnt ? `bekommt ${pr.ihn}` : b.preis < e.bieter[0]!.preis ? "steigt aus" : "bietet gleich viel"}</small></span>
                <strong className="t">{betragC(b.preis)}</strong>
              </li>
            ))}
          </ul>
          <dl className="vb-rechnung">
            <div><dt>Gebühr {Math.round(ansicht.gebuehrAnteil * 100)} %</dt><dd className="t">− {betragC(e.gebuehr)}</dd></div>
            <div className="summe"><dt>Bei dir kommt an</dt><dd className="t" data-testid="tm-vb-netto">{betragC(e.netto)}</dd></div>
            {gegen != null ? <div className={gegen < 0 ? "minus" : "plus"}><dt>Gegen den Kaufpreis</dt><dd className="t">{gegen < 0 ? "− " : "+ "}{betragC(Math.abs(gegen))}</dd></div> : null}
          </dl>
          {props.dieseSaison != null ? <small data-testid="tm-vb-raten">Die Ablöse kommt in Raten, {betragC(props.dieseSaison)} davon in dieser Saison.</small> : null}
          {props.vorschau}
          <div className="vb-unten">
            {props.imPostfach?.status === "offen" ? (
              <>
                <button type="button" className="knopf haupt" disabled={!props.darfVerwalten || props.busy} onClick={() => props.onAntwort("annehmen", props.imPostfach!)} data-testid="tm-vermittler-annehmen">{betragC(props.imPostfach.betrag)} annehmen</button>
                <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vermittler-zurueck">{props.name} behalten</button>
                <small>Bei Zusage wechselt {pr.er} {props.imPostfach.wechsel ?? "sofort"}. Ohne deine Zusage wird nicht verkauft.</small>
              </>
            ) : (
              <small data-testid="tm-vb-zugesagt">Abgemacht. {pr.Er} wechselt {props.imPostfach?.wechsel ?? "jetzt"}.</small>
            )}
          </div>
        </>
      )}
    </div>
  );
}
