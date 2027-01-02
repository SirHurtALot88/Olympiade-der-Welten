"use client";

import type { ReactNode } from "react";

import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { summe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import type { KarriereDaten, KarriereVerletzung } from "@/lib/foundation/spielerprofil-karriere-typen";
import type { SichtZeile } from "./sicht";
import { de, DiszZeichen, Liste, SCHWERE, Tipp, type Eintrag } from "./teile";

const tageText = (n: number) => `${n} ${n === 1 ? "Spieltag" : "Spieltage"}`;

/** Alles, was zu einer Verletzung gespeichert ist. Nichts wird geschätzt: was fehlt, steht nicht da. */
function hover(v: KarriereVerletzung, disziplin: string | null): Eintrag[] {
  const eintraege: Eintrag[] = [];
  if (v.schwere) eintraege.push({ text: "Schwere", rechts: SCHWERE[v.schwere] });
  if (disziplin) eintraege.push({ text: "Disziplin", rechts: disziplin });
  if (v.ursache) eintraege.push({ text: "Ursache", rechts: v.ursache === "ausdauer" ? "Erschöpfung" : v.ursache === "training" ? "hartes Training" : "im Einsatz" });
  eintraege.push({ text: "Ausfall", rechts: v.dauerText ?? tageText(v.dauer) });
  if (v.rueckkehr) eintraege.push({ text: "Rückkehr", rechts: v.rueckkehr });
  if (v.aktuell) {
    eintraege.push({ text: <b>Aktuell</b>, rechts: <b>{v.aktuell.restText}</b> });
    eintraege.push({ text: "Wirkung jetzt", rechts: v.aktuell.trainiertNicht ? "nicht einsetzbar, trainiert nicht" : "nicht einsetzbar" });
  }
  if (v.halbiert) eintraege.push({ text: "Am Verletzungsspieltag", rechts: "halbe Leistung" });
  // Bleibende Schäden je Wert (kommt mit den Verletzungsfolgen): vorher, jetzt, bleibend.
  for (const f of v.attributFolgen) eintraege.push({ text: f.attribut, rechts: `${de(f.vorher, 0)} → ${de(f.jetzt, 0)} · bleibend ${de(f.bleibend, 0)}` });
  return eintraege;
}

/** Nur wenn es Verletzungen oder ein sichtbares Leiden gibt. `leiden` ist der Abschnitt „Zustand“ über der Liste. */
export function VerletzungenTafel({ daten, zeilen, leiden }: { daten: KarriereDaten; zeilen: SichtZeile[]; leiden?: ReactNode }) {
  const verpasst = summe(zeilen, (z) => z.verpasst).wert;
  return (
    <Tafel
      titel={leiden ? "Gesundheit" : "Verletzungen"}
      klein={verpasst == null ? undefined : verpasst > 0 ? `${tageText(verpasst)} verpasst` : "ohne Ausfall"}
      testId="spielerprofil-karriere-verletzungen"
      className="kr-verl"
      koerperClass="kr-spalte"
    >
      <div className="kr-scroll kr-vl" data-testid="karriere-verletzungsliste">
        {leiden}
        {daten.verletzungen.map((v) => {
          const disziplin = v.disziplinId ? daten.disziplinen[v.disziplinId] : null;
          return (
            <Tipp
              key={v.id}
              klasse="kr-vz"
              ausrichtung="rechts"
              inhalt={
                <Liste
                  titel={v.diagnose ?? "Verletzung"}
                  schild={`S${v.saisonNr}${v.spieltag != null ? ` · ST ${v.spieltag}` : ""}`}
                  eintraege={hover(v, disziplin?.label ?? (v.ausland ? "im Ausland" : null))}
                  hinweis={v.attributFolgen.length === 0 ? "Keine bleibenden Schäden an den Werten." : undefined}
                />
              }
            >
              <span className="kr-vz__was">
                <b>{v.diagnose ?? "Verletzung"}</b>
                <small>
                  {v.schwere ? <i className={`kr-sw is-${v.schwere}`}>{SCHWERE[v.schwere]}</i> : null}
                  {disziplin && v.disziplinId ? (
                    <>
                      <DiszZeichen id={v.disziplinId} label={disziplin.label} />
                      {disziplin.label}
                    </>
                  ) : v.ausland ? (
                    "im Ausland"
                  ) : null}
                </small>
              </span>
              <span className="kr-vz__aus">
                {v.dauerText ?? tageText(v.dauer)}
                <small>
                  S{v.saisonNr}
                  {v.spieltag != null ? ` · ST ${v.spieltag}` : ""}
                </small>
                {v.aktuell ? <em>aktuell</em> : null}
              </span>
            </Tipp>
          );
        })}
      </div>
    </Tafel>
  );
}
