"use client";

import type { ReactNode } from "react";

import "./wachstums-rechnung.css";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { LERNTEMPO_WORT, alterGrund, potenzialGrund, type WachstumsRechnung } from "@/lib/training/wachstums-rechnung";

/**
 * HOVER „WORAUS DER ZUWACHS ENTSTEHT" (Chris, 22.12.): (Training + Leistung + Grundentwicklung) x Alter x Lerntempo x Potenzial = Zuwachs, je Zeile Zahl und
 * kurzer Grund. Keine eigene Flaeche auf der Seite, nur beim Drueberfahren. Zahlen aus `lib/training/wachstums-rechnung.ts` (dieselbe Rechnung wie die Buchung).
 */
const zahl = (v: number, stellen = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const mitVorzeichen = (v: number, stellen = 1) => {
  const r = Math.round(v * 10 ** stellen) / 10 ** stellen;
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${zahl(Math.abs(r), stellen)}`;
};

/** „Stärke 61 auf 67 zum Saisonende“; liegen beide auf derselben ganzen Zahl, mit einer Nachkommastelle. */
function staerkeSaisonText({ von, bis }: { von: number; bis: number }) {
  const stellen = Math.round(von) === Math.round(bis) ? 1 : 0;
  return `Stärke ${zahl(von, stellen)} auf ${zahl(bis, stellen)} zum Saisonende`;
}

function Zeile({ op, name, wert, grund, klasse }: { op?: string; name: string; wert: string; grund?: ReactNode; klasse?: string }) {
  return (
    <div className={`wr-zeile${klasse ? ` ${klasse}` : ""}`}>
      <span className="wr-op">{op ?? ""}</span>
      <span className="wr-name">{name}</span>
      <b className="wr-wert">{wert}</b>
      <span className="wr-grund">{grund}</span>
    </div>
  );
}

export function WachstumsRechnungInhalt({ rechnung: r, trainingGrund }: { rechnung: WachstumsRechnung; trainingGrund?: ReactNode }) {
  const mengen = r.training + r.leistung + r.grund;
  return (
    <div className="wr" data-testid="wachstums-rechnung">
      <div className="bc-hk__kopf">
        <b>Woraus der Zuwachs entsteht</b>
        <span>ganze Saison</span>
      </div>
      <Zeile name="Training" wert={zahl(r.training)} grund={trainingGrund} />
      <Zeile
        op="+"
        name="Leistung"
        wert={zahl(r.leistung)}
        grund={`${r.einsaetze} Einsätze bisher · ${r.rang ? `Rang ${r.rang.rang} von ${r.rang.von} in seiner Klasse` : "Rang noch offen"}`}
      />
      <Zeile op="+" name="Grundentwicklung" wert={zahl(r.grund)} grund="wächst von allein, auch ohne Einsatz" />
      <Zeile name="zusammen" wert={zahl(mengen)} klasse="wr-summe" />
      <Zeile op="×" name="Alter" wert={`×${zahl(r.alter, 2)}`} grund={alterGrund(r.alterJahre, r.alter, r.verlaufWort)} klasse="wr-faktor" />
      <Zeile op="×" name="Lerntempo" wert={`×${zahl(r.lerntempo, 2)}`} grund={LERNTEMPO_WORT[r.lerntempoTyp]} klasse="wr-faktor" />
      <Zeile
        op="×"
        name="Potenzial"
        wert={`×${zahl(r.potenzial, 2)}`}
        grund={`${potenzialGrund(r.staerke, r.potenzialWert, r.potenzialHeute)}${Math.abs(r.potenzial - r.potenzialHeute) >= 0.03 ? ` (heute ×${zahl(r.potenzialHeute, 2)})` : ""}`}
        klasse="wr-faktor"
      />
      {(r.ansehen ?? 1) > 1.0005 ? <Zeile op="×" name="Liga-Ansehen" wert={`×${zahl(r.ansehen!, 2)}`} grund="bessere Ausbildung, seit unsere Ligen mehr gelten" klasse="wr-faktor" /> : null}
      {Math.abs(r.grenze) >= 0.05 ? <Zeile op={r.grenze < 0 ? "−" : "+"} name="Tempo- und Obergrenze" wert={zahl(Math.abs(r.grenze))} grund="mehr geht in einer Saison nicht" klasse="wr-abzug" /> : null}
      {r.abbau >= 0.05 ? <Zeile op="−" name="Abbau" wert={zahl(r.abbau)} grund="Alter und allgemeiner Abbau" klasse="wr-abzug" /> : null}
      {r.sonstiges !== 0 ? <Zeile op={r.sonstiges < 0 ? "−" : "+"} name="Sonstiges" wert={zahl(Math.abs(r.sonstiges))} /> : null}
      <Zeile op="=" name="Zuwachs" wert={mitVorzeichen(r.zuwachs)} grund={staerkeSaisonText(r.staerkeSaison)} klasse="wr-ergebnis" />
      <p className="wr-fuss">
        Attributpunkte. Schon gebucht {mitVorzeichen(r.gebucht)}, der Rest ist Prognose bis Saisonende.
      </p>
    </div>
  );
}

/** Ausloeser mit Hover: `children` wird gepunktet unterstrichen und per Tastatur erreichbar. */
export function WachstumsHover({ rechnung, trainingGrund, children, ausrichtung }: { rechnung: WachstumsRechnung; trainingGrund?: ReactNode; children: ReactNode; ausrichtung?: "links" | "rechts" | "mitte" }) {
  return (
    <HoverKarte<HTMLSpanElement> ausrichtung={ausrichtung} klasse="wr-karte" inhalt={<WachstumsRechnungInhalt rechnung={rechnung} trainingGrund={trainingGrund} />}>
      {(ausloeser) => (
        <span {...ausloeser} className="wr-ausloeser" tabIndex={0} data-testid="wachstums-hover">
          {children}
        </span>
      )}
    </HoverKarte>
  );
}
