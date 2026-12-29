"use client";

/**
 * Das Persönlichkeits-Netz aus dem Spielerprofil (Chris, 26.12.), dieselbe Komponente und dieselbe Rechnung,
 * live aus den eingestellten Werten. Ein Vorschlag hat noch keinen Kader, deshalb ohne Vergleichslinie.
 */
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import {
  beiwortFuer,
  passendeBegriffe,
  PERSOENLICHKEIT_AUFFAELLIG,
  PERSOENLICHKEITS_WERT_NAME,
  PERSOENLICHKEITS_WERTE,
  persoenlichkeitsHerleitung,
  persoenlichkeitsText,
  type PersoenlichkeitsWerte,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import type { WerkstattAchsenGrund, WerkstattWerte } from "@/lib/werkstatt/typen";

import { HaltKnopf } from "@/app/werkstatt/HaltKnopf";
import { Netz, type NetzAchse } from "@/app/foundation/spielerprofil/charakter/Netz";
import "@/app/foundation/spielerprofil/charakter/charakter.css";

const vz = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function PersoenlichkeitsNetz({
  werte, gruende, onChange, onZeig, eigen, klasse,
}: {
  /** Selbst angelegte Figur: kein Text als Vorlage. */
  eigen?: boolean;
  /** Spieler, die schon im Spiel sind, behalten ihre Klasse, bis sich Werte ändern. */
  klasse?: string;
  werte: WerkstattWerte;
  gruende: WerkstattAchsenGrund[];
  onChange: (persoenlichkeit: WerkstattWerte["persoenlichkeit"]) => void;
  /** Zeigt die Textstelle zu einer Achse in dem Text. */
  onZeig: (achse: string | null) => void;
}) {
  const herleitung = persoenlichkeitsHerleitung({
    traitsPositive: werte.traitsPositive,
    traitsNegative: werte.traitsNegative,
    className: klasse ?? klasseAusWerten(werte),
    subclasses: werte.subclasses,
    alignment: werte.alignment,
    attributeSheetStats: { ...werte.attributes },
  });
  // Festgelegte Achsen sind eine feste Zahl, alle anderen folgen weiter Eigenschaften, Unterklassen und Reglern.
  const neun = Object.fromEntries(PERSOENLICHKEITS_WERTE.map((k) => [k, werte.persoenlichkeit[k] ?? herleitung[k].wert])) as PersoenlichkeitsWerte;
  const begriff = passendeBegriffe(neun)[0]!.name;

  const achsen: NetzAchse[] = PERSOENLICHKEITS_WERTE.map((k) => {
    const h = herleitung[k];
    const teile: Array<[string, number]> = [["Klasse", h.klasse], ["Unterklassen", h.unterklassen], ["Attribute", h.attribute], ["Gesinnung", h.gesinnung]];
    return {
      key: k,
      zahl: neun[k],
      wort: null,
      auffaellig: Math.abs(neun[k] - 50) >= PERSOENLICHKEIT_AUFFAELLIG,
      hover: {
        titel: PERSOENLICHKEITS_WERT_NAME[k],
        zeilen: [
          ["Ausgangswert", String(h.basis)],
          ...h.traitBeitraege.map((b) => [traitAnzeige(b.name), vz(b.delta)] as [string, string]),
          ...teile.filter(([, v]) => Math.abs(v) >= 0.5).map(([n, v]) => [n, vz(Math.round(v))] as [string, string]),
          ["Aus den Eigenschaften", String(h.wert)],
          ...(werte.persoenlichkeit[k] === undefined ? [] : [["Festgelegt", String(werte.persoenlichkeit[k])] as [string, string]]),
        ],
      },
    };
  });

  return (
    <div className="ww-netz" data-testid="werkstatt-netz">
      <div className="ww-netz-titel">
        <span>Persönlichkeit</span>
        <b>{persoenlichkeitsText({ begriff, beiwort: beiwortFuer(neun, begriff) })}</b>
      </div>
      <Netz achsen={achsen} kader={null} mitteText={null} />
      <div className="ww-achsen">
        {PERSOENLICHKEITS_WERTE.map((k) => {
          const fest = werte.persoenlichkeit[k] !== undefined;
          const name = PERSOENLICHKEITS_WERT_NAME[k];
          const zitat = gruende.find((g) => g.feld === k && g.wert === werte.persoenlichkeit[k])?.zitat;
          const setze = (x: number) => onChange({ ...werte.persoenlichkeit, [k]: Math.min(100, Math.max(1, x)) });
          const freigeben = () => {
            const rest = { ...werte.persoenlichkeit };
            delete rest[k];
            onChange(rest);
          };
          return (
            <div key={k} className={`ww-achse${fest ? " ww-fest" : ""}`} onMouseEnter={() => onZeig(k)} onMouseLeave={() => onZeig(null)} onFocus={() => onZeig(k)}>
              <span>{name}</span>
              <HaltKnopf label={`${name} weniger`} onSchritt={() => setze(neun[k] - 1)}>−</HaltKnopf>
              {fest ? (
                <button type="button" className="ww-zahl" title={`${zitat ? `Im Text: „${zitat}“. ` : ""}Antippen: wieder aus den Eigenschaften rechnen`} onClick={freigeben}>{neun[k]}</button>
              ) : (
                <output title="Aus Eigenschaften und Werten gerechnet">{neun[k]}</output>
              )}
              <HaltKnopf label={`${name} mehr`} onSchritt={() => setze(neun[k] + 1)}>+</HaltKnopf>
            </div>
          );
        })}
      </div>
      <p className="ww-achsen-legende"><b>Gold</b>: festgelegt {eigen ? "von dir" : "nach dem Text oder von dir"}, Antippen der Zahl gibt sie frei. Rest: aus Eigenschaften und Werten gerechnet.</p>
    </div>
  );
}
