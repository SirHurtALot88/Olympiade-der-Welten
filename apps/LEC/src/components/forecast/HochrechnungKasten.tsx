"use client";

import { useMemo, useState } from "react";
import { eur0, MONTHS } from "@/lib/forecast/format";
import type { HochrechnungDaten } from "@/lib/forecast/hochrechnungLoad";
import { SET_KALENDER_2027 } from "@/lib/forecast/setKalender";
import { hochrechnung } from "@/lib/forecast/wasWaere";
import { Spielwiese, type SpielwieseProps } from "./Spielwiese";

const STANDARD_JE_SET = 4;

const LANG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const QUELLE: Record<HochrechnungDaten["istQuelle"], string> = { "ebay-auto": "automatischer Wert von eBay", tabelle: "Wert aus der Tabelle eBay Verkäufe", bestellungen: "Summe der Bestellungen" };

const kurz = (monat: string) => `${MONTHS[Number(monat.slice(5, 7)) - 1]} ${monat.slice(2, 4)}`;

export function HochrechnungKasten({ daten, ...spielwiese }: { daten: HochrechnungDaten } & Omit<SpielwieseProps, "heuteMonat" | "ende" | "einkaufIst" | "onUmsatz">) {
  const h = useMemo(() => hochrechnung(daten), [daten]);
  const [dU, setDU] = useState<Record<string, number>>({});

  const heuteNr = Number(daten.heuteMonat.slice(5, 7));
  const zusatz = h.folge.map((f) => dU[f.monat] ?? 0);
  const mitAnnahme = zusatz.some((z) => Math.round(z) !== 0);
  const hoechst = Math.max(1, ...h.folge.map((f, i) => Math.max(f.hoch, f.plan + zusatz[i])));
  const y = (v: number) => 90 - (Math.max(0, v) / hoechst) * 88;

  return (
    <section className="card hr" aria-label="Hochrechnung und Was-wäre-wenn">
      <h3>Hochrechnung und Was-wäre-wenn <span className="r">ändert den Forecast nur über den Übernehmen-Knopf</span></h3>

      <div className="pad">
        <div className="grp">Monatsende</div>
        <p className="hr-gross">{LANG[heuteNr - 1]}: etwa <b className="num">{eur0(h.ende.mitte)}</b></p>
        <p className="hr-spanne">Wahrscheinlich zwischen {eur0(h.ende.tief)} und {eur0(h.ende.hoch)}.</p>
        <p className="note">
          Ist bis {daten.tag}.{heuteNr}.: {eur0(daten.istBisHeute)} · Tempo {eur0(h.tempo)}/Tag · Plan für den Rest {eur0(h.rest)}. Quelle: {QUELLE[daten.istQuelle]}.
        </p>

        <div className="grp">Nächste 6 Monate</div>
        <div className="hr-monate">
          {h.folge.map((f, i) => (
            <div key={f.monat} className="hr-monat">
              <b>{kurz(f.monat)}</b>
              <svg viewBox="0 0 100 90" preserveAspectRatio="none" role="img" aria-label={`${kurz(f.monat)}: Plan ${eur0(f.plan)}, zwischen ${eur0(f.tief)} und ${eur0(f.hoch)}`}>
                <rect x={mitAnnahme ? 14 : 30} y={y(f.plan)} width={mitAnnahme ? 32 : 40} height={90 - y(f.plan)} fill="var(--accent)" />
                {mitAnnahme && <rect x={54} y={y(f.plan + zusatz[i])} width={32} height={90 - y(f.plan + zusatz[i])} fill="var(--market)" />}
                <g stroke="var(--ink)" strokeWidth={1.5}>
                  {[
                    [0, f.tief, 0, f.hoch],
                    [-7, f.tief, 7, f.tief],
                    [-7, f.hoch, 7, f.hoch],
                  ].map(([x1, v1, x2, v2], k) => (
                    <line key={k} x1={(mitAnnahme ? 30 : 50) + x1} y1={y(v1)} x2={(mitAnnahme ? 30 : 50) + x2} y2={y(v2)} vectorEffect="non-scaling-stroke" />
                  ))}
                </g>
              </svg>
              <span className="num">{eur0(f.plan)}</span>
              <small>{eur0(f.tief)} bis {eur0(f.hoch)}</small>
              {mitAnnahme && <small className="hr-annahme">Spielwiese {eur0(f.plan + zusatz[i])}</small>}
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--accent)" }} />Plan mit Spanne</span>
          {mitAnnahme && <span><i style={{ background: "var(--market)" }} />Spielwiese</span>}
        </div>

        <Spielwiese {...spielwiese} heuteMonat={daten.heuteMonat} ende={h.ende} einkaufIst={daten.einkaufIst} onUmsatz={setDU} />
      </div>

      <details className="more">
        <summary>Annahmen</summary>
        <div className="pad hr-annahmen">
          <p>Standard-Displays: {STANDARD_JE_SET} je Yu-Gi-Oh-Set, bezahlt etwa eine Woche vor Erscheinen. Pokémon und Magic je 120 € im Februar und März 2027. Für 2028 gibt es noch keine Set-Termine.</p>
          <p>Gebühren, Porto und der Nachkauf folgen dem Umsatz über die Quoten des Forecasts. Bei „vorsichtig“ und „gut“ liegt der Umsatz am unteren bzw. oberen Rand der Spanne.</p>
          <p>Zusätzliche Displays haben 19 % Vorsteuer, zusätzliche Einzelkarten werden wie privat gekauft gerechnet (§ 25a).</p>
          <p>Die Spannen stammen aus der Rückrechnung vom 02.01.2027.</p>
          <p>
            Quellen der bestätigten Sets:{" "}
            {SET_KALENDER_2027.filter((s) => s.quelle).map((s) => (
              <a key={s.id} href={s.quelle} target="_blank" rel="noreferrer">{s.name}</a>
            ))}
          </p>
        </div>
      </details>
    </section>
  );
}
