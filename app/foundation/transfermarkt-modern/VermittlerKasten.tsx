"use client";

import { pronomen } from "@/lib/text/pronomen";
import { betragC, de } from "./tm-format";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";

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
};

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
  imPostfach?: { status: "offen" | "angenommen"; klubName: string; betrag: number } | null;
};

export const VERMITTLER_GRUND: Record<string, string> = {
  regel_aus: "Den Spielervermittler gibt es in diesem Spielstand nicht.",
  fenster_offen_direkt_verkaufen: "Das Fenster ist offen: Der Spieler lässt sich direkt verkaufen.",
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
    ...(u.ohneGeld > 0 ? [`${u.ohneGeld} ${u.ohneGeld === 1 ? "kann" : "können"} mindestens ${betragC(auftrag.preisMin ?? 0)} nicht zahlen`] : []),
  ];
  return `Er hat ${u.gefragt} Klubs gefragt${gruende.length ? `: ${gruende.join(", ")}` : ", keiner will"}.`;
}

export default function VermittlerKasten(props: {
  name: string;
  /** Geschlecht des Spielers für die Pronomen in den Texten. */
  gender?: string | null;
  angebot: VermittlerAngebotAnzeige | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  auftrag: VermittlerAuftragAnzeige | null;
  /** Der Vermittler verkauft nur mit Zusage aus dem Postfach. */
  mitZusage?: boolean;
  anzahl: number;
  max: number;
  verletzt: boolean;
  darfVerwalten: boolean;
  busy: boolean;
  onBeauftragen: () => void;
  onZurueck: () => void;
}) {
  const { angebot, auftrag } = props;
  const pr = pronomen(props.gender);
  const voll = props.anzahl >= props.max;
  const prozent = (f: number) => Math.round(f * 100);
  if (auftrag?.mitZusage) {
    const da = auftrag.imPostfach;
    return (
      <div className="vorst ok" data-testid="tm-vermittler-beauftragt">
        <b>{da ? (da.status === "offen" ? `Angebot im Postfach: ${da.klubName}, ${betragC(da.betrag)}` : `Abgemacht: ${da.klubName} für ${betragC(da.betrag)}`) : "Vermittler beauftragt"}</b>
        <small data-testid={da ? "tm-vermittler-angebote" : "tm-vermittler-keine-angebote"}>
          {da
            ? da.status === "offen"
              ? `Nimm es im Postfach an oder lehne es ab. Ohne deine Zusage wird ${pr.er} nicht verkauft.`
              : `${pr.Er} wechselt im Transferfenster zu diesem Betrag.`
            : `${umfrageSatz(auftrag, pr)} Er fragt wieder nach jedem Spieltag.`}
        </small>
        {/* Eine Zusage steht: die laesst sich nicht mehr zuruecknehmen. */}
        {da?.status === "angenommen" ? null : (
          <div className="akt">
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
            {liste.map((a) => `${a.teamName} ${betragC(a.preis)}`).join(" · ")}. Ausgeführt wird im nächsten Fenster, mit dem Team, das dann am meisten zahlt und kauft.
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
  return (
    <div className="vorst vermittler" data-testid="tm-vermittler" title={props.mitZusage ? `Der Vermittler fragt die anderen Klubs sofort und nach jedem Spieltag, ob sie ${props.name} zu einem Preis am unteren Ende des Marktwerts (heute ${betragC(angebot.mwFix)}) nehmen. Findet er einen, kommt das Angebot ins Postfach. Verkauft wird nur mit deiner Zusage. Keine Garantie.` : `Der Vermittler bietet ${props.name} im nächsten Fenster (Saisonmitte oder Saisonende) den anderen Klubs an (auch Auslandsklubs, wenn der Spielstand welche führt), zu einem Preis am unteren Ende des Marktwerts (heute ${betragC(angebot.mwFix)}). ${pr.Er} geht nur zu einem Team, das Bedarf UND Geld hat und ${pr.ihn} wirklich kauft. Keine Garantie: Findet sich keins, bleibt der Spieler.`}>
      <b>Spielervermittler: {betragC(angebot.preisMin)} bis {betragC(angebot.preisMax)}</b>
      <small>
        {prozent(angebot.faktorMin)} bis {prozent(angebot.faktorMax)} % des Marktwerts (Vertrag <VertragsEnde saison={props.vertragBis} />). {props.mitZusage ? "Fragt sofort und nach jedem Spieltag. Angebote kommen ins Postfach." : `Sucht im nächsten Fenster ein Team, das ${pr.ihn} wirklich nimmt. Keine Garantie.`}
      </small>
      <div className="akt">
        <button
          type="button"
          className={`knopf${props.verletzt || voll ? " zu" : ""}`}
          disabled={!props.darfVerwalten || props.verletzt || voll || props.busy}
          title={props.verletzt ? VERMITTLER_GRUND.verletzt : voll ? VERMITTLER_GRUND.zu_viele : undefined}
          onClick={props.onBeauftragen}
          data-testid="tm-vermittler-knopf"
        >
          Spielervermittler
        </button>
      </div>
    </div>
  );
}
