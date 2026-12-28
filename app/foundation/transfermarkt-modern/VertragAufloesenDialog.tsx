"use client";

/**
 * VERTRAG AUFLOESEN (Chris 22.12., Stempel `vertragAufloesen`): der Dialog vor dem Bestaetigen. Zeigt Abfindung, Zahlweg (sofort oder in Raten je Spieltag) und die Folgen fuer
 * Kasse, Gehalt und Kader. Er rechnet nichts: alle Zahlen kommen aus der Verkaufs-Vorschau des Servers (`aufloesung`), dieselbe Rechnung wie die Buchung.
 */
import { useState } from "react";

import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import type { AufloesungVorschau } from "@/lib/market/transfermarkt-sell-service";

import { betragC, de } from "./tm-format";
import "./transfermarkt-modern.css";
import "./vertrag-aufloesen.css";

export type VertragAufloesenDialogProps = {
  name: string;
  aufloesung: AufloesungVorschau;
  kasse: number | null;
  gehaltVorher: number | null;
  gehaltSpieler: number | null;
  kaderVorher: number | null;
  busy: boolean;
  fehler?: string | null;
  /** Folge-Hinweis des Aufrufers vor dem Bestaetigen (z. B. wessen Moral leidet). */
  zusatz?: React.ReactNode;
  onBestaetigen: () => void;
  onAbbrechen: () => void;
};

const plusMinus = (wert: number | null) => (wert == null ? "—" : betragC(wert));

export default function VertragAufloesenDialog(props: VertragAufloesenDialogProps) {
  const { aufloesung: a, name } = props;
  // Ein Klick genuegt nicht versehentlich zweimal: nach dem ersten ist der Knopf bis zur Antwort gesperrt.
  const [gedrueckt, setGedrueckt] = useState(false);
  const beschaeftigt = props.busy || (gedrueckt && !props.fehler);
  useEscSchliesst(!beschaeftigt, props.onAbbrechen);

  const jahre = a.jahre ?? [];
  const inRaten = Boolean(a.raten?.length);
  const anteil = a.anteil ?? 0.8;
  const prozent = Math.round(anteil * 100);
  // Teil `verzicht`: die Jahre zeigen den Standard, darunter steht, was er erlaesst.
  const erlass = a.verzicht?.betrag ?? 0;
  const standard = a.verzicht?.standard ?? a.abfindung;
  const letzte = a.vertragBisSaison ?? null;
  const saisonName = (i: number) => {
    if (letzte == null) return i === 0 ? "Erste Spielzeit" : `Spielzeit ${i + 1}`;
    const nr = letzte - (jahre.length - 1 - i);
    return nr === a.saisonJetzt ? `Rest dieser Saison (Saison ${nr})` : `Saison ${nr}`;
  };
  const sofort = a.sofort ?? (inRaten ? 0 : a.abfindung);
  const kaderNachher = props.kaderVorher != null ? Math.max(0, props.kaderVorher - 1) : null;
  // Pflichtkader aus der Vorschau (dieselbe Regel-Funktion wie ueberall), darum folgt er jeder Aenderung am Mindestkader.
  const kaderMin = a.kaderMin ?? null;
  const zuKlein = kaderNachher != null && kaderMin != null && kaderNachher < kaderMin;
  const gehaltNachher = props.gehaltVorher != null && props.gehaltSpieler != null ? Math.max(0, props.gehaltVorher - props.gehaltSpieler) : null;

  return (
    <div className="tmk tmk-tisch-host">
      <div className="schleier va-schleier" onClick={beschaeftigt ? undefined : props.onAbbrechen}>
        <div className="va-dlg" role="dialog" aria-modal="true" aria-label={`Vertrag auflösen: ${name}`} onClick={(e) => e.stopPropagation()} data-testid="vertrag-aufloesen-dialog">
          <div className="va-kopf">
            <h2>Vertrag auflösen: {name}</h2>
            <p>{letzte != null ? `Vertrag bis einschließlich Saison ${letzte}. ` : ""}Danach sofort frei. Vom Markt gibt es kein Geld.</p>
          </div>
          <div className="va-spalten">
            <div>
              <h4>Abfindung</h4>
              <div className="fw">
                {jahre.map((betrag, i) => (
                  <div className="z" key={i}><span>{saisonName(i)} · {prozent} %</span><b className="t">{betragC(betrag)}</b></div>
                ))}
                {erlass > 0 ? <div className="z" data-testid="va-verzicht"><span>{a.verzicht?.er === "sie" ? "Sie" : a.verzicht?.er === "es" ? "Es" : "Er"} verzichtet auf</span><b className="t">−{betragC(erlass)}</b></div> : null}
                <div className="z sum"><span>Abfindung gesamt</span><b className="t" data-testid="va-abfindung">{betragC(a.abfindung)}</b></div>
              </div>
              <div className="va-hin">{prozent} % von {betragC(standard / anteil)} Restgehalt{erlass > 0 ? `, minus ${a.verzicht?.er === "sie" ? "ihr" : "sein"} Verzicht` : ""}.</div>
              {a.verzicht ? <div className="va-hin" data-testid="va-antwort"><b>{a.verzicht.er === "sie" ? "Ihre" : "Seine"} Antwort:</b> {a.verzicht.satz}</div> : null}
            </div>
            <div>
              <h4>{inRaten ? "Zahlung in Raten" : "Zahlung sofort"}</h4>
              {inRaten ? (
                <>
                  <div className="fw" data-testid="va-raten">
                    <div className="z"><span>Je Spieltag ab dem nächsten</span><b className="t">{a.rateJeSpieltag != null ? `${de(a.rateJeSpieltag, 2)} C` : "—"}</b></div>
                    <div className="z"><span>Spieltage in der ersten Spielzeit</span><b className="t">{a.rateSpieltage ?? "—"}</b></div>
                    {a.ratenSpaeter ? <div className="z"><span>Danach noch, in den folgenden Saisons</span><b className="t">{betragC(a.ratenSpaeter)}</b></div> : null}
                  </div>
                  <div className="va-hin acht">Die Kasse reicht nicht. Eine Rate ist nie höher als das Gehalt je Spieltag und geht auch ab, wenn die Kasse ins Minus rutscht.</div>
                </>
              ) : (
                <div className="va-hin">Die ganze Summe geht sofort aus der Kasse.</div>
              )}
              <h4>Folgen</h4>
              <div className="fw">
                <div className="z"><span>Kasse heute</span><b className="t">{plusMinus(props.kasse)} → {props.kasse != null ? betragC(props.kasse - sofort) : "—"}</b></div>
                <div className="z"><span>Gehalt je Saison</span><b className="t">{plusMinus(props.gehaltVorher)} → {plusMinus(gehaltNachher)}</b></div>
                <div className="z"><span>Kader{kaderMin != null ? ` (Minimum ${kaderMin})` : ""}</span><b className={`t${zuKlein ? " minus" : ""}`}>{props.kaderVorher ?? "—"} → {kaderNachher ?? "—"}</b></div>
              </div>
              {props.zusatz}
              {zuKlein ? <div className="va-hin warn" data-testid="va-kader-warnung">Dein Kader fällt unter das Minimum von {kaderMin}. Hole bald Ersatz.</div> : null}
            </div>
          </div>
          {props.fehler ? <div className="va-hin warn" data-testid="va-fehler">{props.fehler}</div> : null}
          <div className="va-fuss">
            <span><b className="va-nie" data-testid="va-endgueltig">Das lässt sich nicht zurücknehmen.</b></span>
            <button type="button" className="knopf" onClick={props.onAbbrechen} disabled={beschaeftigt}>Zurück</button>
            <button
              type="button"
              className="knopf rot"
              disabled={beschaeftigt}
              onClick={() => {
                setGedrueckt(true);
                props.onBestaetigen();
              }}
              data-testid="va-bestaetigen"
            >
              Ja, Vertrag auflösen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
