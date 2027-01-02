"use client";

import { useEffect, useState, type ReactNode } from "react";

import { pronomen } from "@/lib/text/pronomen";
import { betragC, de } from "./tm-format";
import { TeamLink } from "@/components/foundation/broadcast";

/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): zeigt die Preisspanne am unteren Ende des Marktwerts und beauftragt den Vermittler.
 * KEIN garantierter Verkauf (Chris 17:35): er sucht im naechsten Fenster einen echten Klub (KI-Team oder Ausland) mit Bedarf und Geld; findet er keins, bleibt der Spieler.
 * Reine Anzeige; die Zahlen kommen aus `/api/transfermarkt/sell-vermittler`.
 */
export type VermittlerAngebotAnzeige = {
  mwFix: number;
  faktorMin: number;
  faktorMax: number;
  preisMin: number;
  preisMax: number;
  restSaisons: number;
  /** Worauf sich die Prozente beziehen; ohne Angabe der Marktwert. */
  basis?: "marktwert" | "verkaufswert";
  /** VERKAUFSWEGE: was der Vermittler erwartet; das echte Angebot liegt etwas darueber oder darunter. */
  schaetzung?: number;
};

/** VERKAUFSWEGE: Chance bis zum naechsten Fenster je Weg und der Preisrahmen der Liste (nur mit der Regel, sonst `null`). */
export type VerkaufsWegeAnzeige = { chanceVermittler: number; chanceListe: number; listeMin: number; listeMax: number; gebuehrAnteil: number };

/** „Chance bis zum Fenster: etwa 75 %“, auf 5 gerundet. */
export function chanceText(chance: number): string {
  return `Chance bis zum nächsten Fenster: etwa ${Math.min(95, Math.max(5, Math.round((chance * 100) / 5) * 5))} %`;
}

export type VermittlerImPostfach = { angebotId: string; ausland: boolean; status: "offen" | "angenommen"; klubName: string; betrag: number; wechsel: string | null };

export type VermittlerAuftragAnzeige = {
  activePlayerId: string;
  preisMin?: number;
  preisMax?: number;
  faktorMin?: number;
  faktorMax?: number;
  /** Echte Klubs (KI-Teams und Ausland) mit Bedarf und Geld, beste zuerst (innerhalb eines Spieltags nach dem Beauftragen geholt). */
  angebote?: Array<{ teamId: string; teamName: string; preis: number }>;
  geprueftAm?: string | null;
  /** Untergrenze des Preises heute (steht schon oben) und die Antworten der gefragten Klubs. */
  umfrage?: { gefragt: number; ohneBedarf: number; ohneGeld: number } | null;
  /** Mit Zusage: verkauft wird nur, was du im Postfach annimmst. */
  mitZusage?: boolean;
  imPostfach?: VermittlerImPostfach | null;
};

/** „−17,1 bis −15,6 C gegen den Kaufpreis“; `null` ohne Kaufpreis. */
export function gegenKaufpreis(von: number, bis: number, kaufpreis: number | null | undefined): { text: string; minus: boolean } | null {
  if (kaufpreis == null || !Number.isFinite(kaufpreis)) return null;
  const zahl = (wert: number) => `${wert - kaufpreis >= 0 ? "+" : "−"}${de(Math.abs(wert - kaufpreis), 1)}`;
  const spanne = zahl(von) === zahl(bis) ? zahl(von) : `${zahl(von)} bis ${zahl(bis)}`;
  return { text: `${spanne} C gegen den Kaufpreis`, minus: bis < kaufpreis };
}

export const VERMITTLER_GRUND: Record<string, string> = {
  regel_aus: "Den Spielervermittler gibt es in diesem Spielstand nicht.",
    spieler_nicht_im_team: "Der Spieler gehört nicht zu diesem Team.",
  unverkaeuflich: "Unverkäuflich: Project Suicide gibt Nula nie her.",
  verletzt: "Verletzte nimmt der Vermittler nicht.",
  schon_beauftragt: "Der Vermittler ist schon beauftragt.",
  zu_viele: "Höchstens drei Aufträge gleichzeitig.",
  kein_marktwert: "Für diesen Spieler gibt es keinen Marktwert.",
};

/** Wen er gefragt hat und woran es lag, in einem bis zwei Saetzen. */
function umfrageSatz(auftrag: VermittlerAuftragAnzeige, pr: ReturnType<typeof pronomen>): string {
  const namen = (auftrag.angebote ?? []).map((a) => a.teamName);
  if (namen.length > 0) return `Interesse hatten ${namen.join(", ")}. Ein neues Angebot liegt noch nicht vor.`;
  const u = auftrag.umfrage;
  if (!u || u.gefragt === 0) return "Er fragt die Klubs bis zum nächsten Spieltag.";
  const gruende = [
    ...(u.ohneBedarf > 0 ? [`${u.ohneBedarf} ${u.ohneBedarf === 1 ? "braucht" : "brauchen"} ${pr.ihn} nicht`] : []),
    ...(u.ohneGeld > 0 ? [`${u.ohneGeld} ${u.ohneGeld === 1 ? "hat" : "haben"} den Mindestpreis von ${betragC(auftrag.preisMin ?? 0)} nicht übrig`] : []),
  ];
  return `Er hat ${u.gefragt} Klubs gefragt${gruende.length ? `: ${gruende.join(", ")}` : ", keiner will"}.`;
}

export default function VermittlerKasten(props: {
  name: string;
  /** Geschlecht des Spielers für die Pronomen in den Texten. */
  gender?: string | null;
  angebot: VermittlerAngebotAnzeige | null;
  wege?: VerkaufsWegeAnzeige | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  kaufpreis: number | null;
  /** „zur Saisonmitte (Spieltag 10)“; `null` = das Fenster ist jetzt offen, dann verkauft er sofort. */
  wechselZeit: string | null;
  auftrag: VermittlerAuftragAnzeige | null;
  /** Der Vermittler verkauft nur mit Zusage aus dem Postfach. */
  mitZusage?: boolean;
  /** Profil und Folgen über den Knöpfen, wenn „Annehmen“ die Bestätigung ist. */
  vorschau?: ReactNode;
  anzahl: number;
  max: number;
  verletzt: boolean;
  darfVerwalten: boolean;
  busy: boolean;
  onBeauftragen: () => void;
  onZurueck: () => void;
  onAntwort: (antwort: "annehmen" | "ablehnen", angebot: VermittlerImPostfach) => void;
}) {
  const { angebot, auftrag } = props;
  const pr = pronomen(props.gender);
  const voll = props.anzahl >= props.max;
  const prozent = (f: number) => Math.round(f * 100);
  const [bestaetigen, setBestaetigen] = useState(false);
  useEffect(() => setBestaetigen(false), [props.name]);
  if (auftrag?.mitZusage) {
    const da = auftrag.imPostfach;
    // VERKAUFSWEGE: was nach der Gebuehr bei dir ankommt, steht daneben, und der Abstand zum Kaufpreis rechnet damit.
    const netto = da ? da.betrag * (1 - (props.wege?.gebuehrAnteil ?? 0)) : 0;
    const abstand = da ? gegenKaufpreis(netto, netto, props.kaufpreis) : null;
    return (
      <div className="vorst ok" data-testid="tm-vermittler-beauftragt">
        <b>{da ? (da.status === "offen" ? `Angebot: ${da.klubName} zahlt ${betragC(da.betrag)}` : `Abgemacht: ${da.klubName} für ${betragC(da.betrag)}`) : "Vermittler beauftragt"}</b>
        {da && props.wege ? <small className="t" data-testid="tm-vermittler-netto">Davon {prozent(props.wege.gebuehrAnteil)} % Gebühr an den Vermittler: Für dich {betragC(netto)}.</small> : null}
        {abstand ? <small className={`t ${abstand.minus ? "minus" : "plus"}`} data-testid="tm-vermittler-abstand">{abstand.text}</small> : null}
        <small data-testid={da ? "tm-vermittler-angebote" : "tm-vermittler-keine-angebote"}>
          {da
            ? da.status === "offen"
              ? `Bei Zusage wechselt der Spieler ${da.wechsel ?? "sofort"}. Ohne deine Zusage wird der Spieler nicht verkauft.`
              : `Der Spieler wechselt ${da.wechsel ?? "jetzt"} zu diesem Betrag.`
            : props.wege
              ? `Noch hat sich niemand gemeldet. Er fragt nach jedem Spieltag wieder. ${chanceText(props.wege.chanceVermittler)}.`
              : `${umfrageSatz(auftrag, pr)} Er fragt wieder nach jedem Spieltag.`}
        </small>
        {props.vorschau}
        {/* Eine Zusage steht: die laesst sich nicht mehr zuruecknehmen. */}
        {da?.status === "angenommen" ? null : (
          <div className="akt">
            {da ? (
              <>
                <button type="button" className="knopf haupt" disabled={!props.darfVerwalten || props.busy} onClick={() => props.onAntwort("annehmen", da)} data-testid="tm-vermittler-annehmen">Annehmen</button>
                <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={() => props.onAntwort("ablehnen", da)} data-testid="tm-vermittler-ablehnen">Ablehnen</button>
              </>
            ) : null}
            <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vermittler-zurueck">Auftrag zurücknehmen</button>
          </div>
        )}
      </div>
    );
  }
  if (auftrag) {
    const liste = auftrag.angebote ?? [];
    return (
      <div className="vorst ok" data-testid="tm-vermittler-beauftragt">
        <b>{liste.length > 0 ? `Vermittler: ${liste.length} ${liste.length === 1 ? "Angebot" : "Angebote"} für ${props.name}` : "Vermittler beauftragt"}</b>
        {liste.length > 0 ? (
          <small data-testid="tm-vermittler-angebote">
            {liste.map((a, i) => <span key={a.teamId}>{i > 0 ? " · " : ""}<TeamLink id={a.teamId} als="span">{a.teamName}</TeamLink> {betragC(a.preis)}</span>)}. Ausgeführt wird im nächsten Fenster, mit dem Team, das dann am meisten zahlt und kauft.
          </small>
        ) : (
          <small data-testid="tm-vermittler-keine-angebote">
            {auftrag.geprueftAm ? `Zurzeit hat kein Team Bedarf und Geld für ${pr.ihn}. Der Vermittler fragt bei jedem Spieltag neu.` : "Der Vermittler fragt die Teams bis zum nächsten Spieltag."} Findet sich bis zum Fenster keins, bleibt {pr.er} hier.
          </small>
        )}
        <div className="akt">
          <button type="button" className="knopf" disabled={!props.darfVerwalten || props.busy} onClick={props.onZurueck} data-testid="tm-vermittler-zurueck">Auftrag zurücknehmen</button>
        </div>
      </div>
    );
  }
  if (!angebot) return null;
  const jetzt = props.wechselZeit == null;
  // Mit Zusage (Chris 22.12.) verkauft er nie von selbst: erst das Angebot, dann ein Klick.
  const mitZusage = props.mitZusage === true;
  const unterschied = gegenKaufpreis(angebot.preisMin, angebot.preisMax, props.kaufpreis);
  const aufVerkaufswert = angebot.basis === "verkaufswert";
  const anteil = aufVerkaufswert ? "des Verkaufswerts" : "des Marktwerts";
  const erklaerung = `Der Vermittler ist der schnelle, bequeme Weg und zahlt deshalb weniger (${prozent(angebot.faktorMin)} bis ${prozent(angebot.faktorMax)} % ${anteil}). Der Spieler geht nur zu einem Klub mit Bedarf und Geld; findet sich keiner, bleibt der Spieler hier.`;
  // Grauer Knopf nie ohne Grund (23.12.): der Satz steht sichtbar darunter, nicht nur beim Überfahren.
  const grauGrund = !props.darfVerwalten ? "Dieses Team ist nur zum Ansehen freigegeben." : props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : null;
  const knoepfe = (
    <>
    <div className="akt">
      {bestaetigen ? (
        <>
          <button type="button" className="knopf rot" disabled={props.busy} onClick={() => { setBestaetigen(false); props.onBeauftragen(); }} data-testid="tm-vermittler-bestaetigen">Ja, jetzt verkaufen</button>
          <button type="button" className="knopf" onClick={() => setBestaetigen(false)}>Zurück</button>
        </>
      ) : (
        <button
          type="button"
          className={`knopf${props.verletzt || voll ? " zu" : ""}`}
          disabled={!props.darfVerwalten || props.verletzt || voll || props.busy}
          title={props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : undefined}
          onClick={jetzt && !mitZusage ? () => setBestaetigen(true) : props.onBeauftragen}
          data-testid="tm-vermittler-knopf"
        >
          {jetzt && !mitZusage ? "Jetzt verkaufen lassen" : "Vermittler beauftragen"}
        </button>
      )}
    </div>
    {grauGrund ? <small data-testid="tm-vermittler-grund">{grauGrund}</small> : null}
    </>
  );
  const wege = props.wege;
  if (wege && angebot.schaetzung != null) {
    const netto = angebot.schaetzung * (1 - wege.gebuehrAnteil);
    const vorteil = gegenKaufpreis(netto, netto, props.kaufpreis);
    return (
      <div className="vorst vk-weg vermittler" data-testid="tm-vermittler" title={`Der Vermittler fragt alle Klubs, auch im Ausland. Er ist der sicherere Weg, bringt aber weniger und bekommt ${prozent(wege.gebuehrAnteil)} % Gebühr, nur bei Erfolg. Das echte Angebot liegt etwas über oder unter seiner Schätzung.`}>
        <span className="vk-weg-kopf"><b>Spielervermittler</b><em>der sicherere Weg</em></span>
        <strong className="t">etwa {betragC(netto)}</strong>
        {vorteil ? <small className={`t ${vorteil.minus ? "minus" : "plus"}`}>{vorteil.text}</small> : null}
        <small data-testid="tm-vermittler-chance">{chanceText(wege.chanceVermittler)}</small>
        <small data-testid="tm-vermittler-rechnung">Angebot etwa {betragC(angebot.schaetzung)}, davon {prozent(wege.gebuehrAnteil)} % Gebühr bei Erfolg.</small>
        {knoepfe}
      </div>
    );
  }
  return (
    <div className="vorst vk-weg vermittler" data-testid="tm-vermittler" title={erklaerung}>
      <span className="vk-weg-kopf"><b>Spielervermittler</b><em>schnell und bequem</em></span>
      <strong className="t">{betragC(angebot.preisMin)} bis {betragC(angebot.preisMax)}</strong>
      {unterschied ? <small className={`t ${unterschied.minus ? "minus" : "plus"}`}>{unterschied.text}</small> : null}
      <small>
        {prozent(angebot.faktorMin)} bis {prozent(angebot.faktorMax)} % {anteil}. {mitZusage
          ? jetzt ? "Du bekommst ein Angebot mit Klub und Betrag und entscheidest selbst." : `Du bekommst ein Angebot und entscheidest selbst, Wechsel ${props.wechselZeit}.`
          : jetzt ? "Verkauft sofort an einen Klub, der zahlt." : `Er sucht einen Klub, ${pr.er} geht ${props.wechselZeit}.`} Keine Garantie.
      </small>
      {knoepfe}
    </div>
  );
}
