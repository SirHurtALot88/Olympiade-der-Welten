"use client";

import { useEffect, useMemo, useState } from "react";
import { eur0, MONTHS, signed } from "@/lib/forecast/format";
import type { HochrechnungDaten } from "@/lib/forecast/hochrechnungLoad";
import type { Settings } from "@/lib/forecast/model";
import { displayEinkaufJahr, SET_KALENDER_2027, UMSATZ_FAKTOR, type SetArt, type SetStatus } from "@/lib/forecast/setKalender";
import { displaysVon, hochrechnung, horizont, liesAnnahme, monatPlus, preisVon, STANDARD_ANNAHME, STANDARD_JE_SET, wirkung, type Annahme } from "@/lib/forecast/wasWaere";

const SPEICHER = "lec.forecast.wasWaere";
const LANG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const ART: Record<SetArt | "einzel", string> = { core: "Core-Set", sonder: "Sonderset", premium: "Premium", deckbuild: "Deck Build Pack", magic: "Magic", pokemon: "Pokémon", einzel: "Einzelkarten" };
const STATUS: Record<SetStatus, [string, string]> = { bestaetigt: ["bestätigt", "p-good"], erwartet: ["erwartet", ""], moeglich: ["möglich", "p-leise"], gekauft: ["im Ist", ""] };
const QUELLE: Record<HochrechnungDaten["istQuelle"], string> = { "ebay-auto": "automatischer Wert von eBay", tabelle: "Wert aus der Tabelle eBay Verkäufe", bestellungen: "Summe der Bestellungen" };

const kurz = (monat: string) => `${MONTHS[Number(monat.slice(5, 7)) - 1]} ${monat.slice(2, 4)}`;
const vorz = (n: number) => (Math.round(n) > 0 ? "pos" : Math.round(n) < 0 ? "neg" : "");
const mitZeichen = (n: number) => signed(Math.round(n), eur0);

function Regler({ label, wert, min, max, step, onChange, einheit }: { label: string; wert: number; min: number; max: number; step: number; onChange: (n: number) => void; einheit: string }) {
  const setze = (roh: string) => {
    const n = Number(roh);
    if (roh !== "" && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
  };
  return (
    <label className="hr-regler">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={wert} onChange={(e) => setze(e.target.value)} />
      <input type="number" min={min} max={max} step={step} value={wert} onChange={(e) => setze(e.target.value)} />
      <small>{einheit}</small>
    </label>
  );
}

export function HochrechnungKasten({ daten, settings }: { daten: HochrechnungDaten; settings: Settings }) {
  const [annahme, setAnnahme] = useState<Annahme>(STANDARD_ANNAHME);
  const [geladen, setGeladen] = useState(false);

  // Erst nach dem ersten Zeichnen lesen, damit Server und Browser gleich starten.
  useEffect(() => {
    try {
      setAnnahme(liesAnnahme(window.localStorage.getItem(SPEICHER)));
    } catch {
      /* Speicher gesperrt: Standard */
    }
    setGeladen(true);
  }, []);
  useEffect(() => {
    if (!geladen) return;
    try {
      window.localStorage.setItem(SPEICHER, JSON.stringify(annahme));
    } catch {
      /* Speicher gesperrt: gilt nur bis zum Neuladen */
    }
  }, [annahme, geladen]);

  const h = useMemo(() => hochrechnung(daten), [daten]);
  const w = useMemo(() => wirkung(annahme, settings, daten.heuteMonat), [annahme, settings, daten.heuteMonat]);
  const aendere = (t: Partial<Annahme>) => setAnnahme((a) => ({ ...a, ...t }));

  const heuteNr = Number(daten.heuteMonat.slice(5, 7));
  const zusatz = h.folge.map((_, i) => w[i + 1]?.umsatz ?? 0);
  const mitAnnahme = zusatz.some((z) => Math.round(z) !== 0);
  const hoechst = Math.max(1, ...h.folge.map((f, i) => Math.max(f.hoch, f.plan + zusatz[i])));
  const y = (v: number) => 90 - (Math.max(0, v) / hoechst) * 88;
  const ab = annahme.ab && annahme.ab > daten.heuteMonat ? annahme.ab : daten.heuteMonat;
  const abListe = Array.from({ length: 12 }, (_, i) => monatPlus(daten.heuteMonat, i));
  const sets = [...SET_KALENDER_2027].sort((a, b) => a.monat.localeCompare(b.monat));
  const standardJahr = displayEinkaufJahr(SET_KALENDER_2027, 2027);

  return (
    <section className="card hr" aria-label="Hochrechnung und Was-wäre-wenn">
      <h3>Hochrechnung und Was-wäre-wenn <span className="r">ändert keine Prognosewerte</span></h3>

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
              {mitAnnahme && <small className="hr-annahme">mit Annahme {eur0(f.plan + zusatz[i])}</small>}
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--accent)" }} />Plan mit Spanne</span>
          {mitAnnahme && <span><i style={{ background: "var(--market)" }} />deine Annahme</span>}
        </div>

        <div className="grp">Was wäre, wenn</div>
        <div className="hr-regeln">
          <Regler label="Einzelkarten-Einkauf je Monat mehr oder weniger" wert={annahme.einzel} min={-500} max={1000} step={50} einheit="€" onChange={(einzel) => aendere({ einzel })} />
          <label className="hr-regler">
            <span>Ab Monat</span>
            <select value={ab} onChange={(e) => aendere({ ab: e.target.value === daten.heuteMonat ? null : e.target.value })}>
              {abListe.map((m) => <option key={m} value={m}>{LANG[Number(m.slice(5, 7)) - 1]} {m.slice(0, 4)}</option>)}
            </select>
          </label>
          <Regler label="Dauer" wert={annahme.dauer} min={1} max={12} step={1} einheit="Monate" onChange={(n) => aendere({ dauer: Math.round(n) })} />
          <Regler label="Displays je Yu-Gi-Oh-Set" wert={annahme.jeSet} min={0} max={8} step={1} einheit="Stück" onChange={(n) => aendere({ jeSet: Math.round(n) })} />
        </div>

        <div className="hr-horizonte">
          {[2, 6, 12].map((n) => {
            const s = horizont(w, n);
            return (
              <div key={n} className="hr-kachel">
                <b>In {n} Monaten</b>
                <span><small>Umsatz</small><b className={`num ${vorz(s.umsatz)}`}>{mitZeichen(s.umsatz)}</b></span>
                <span><small>Gewinn nach Steuer, zugleich Geld in der Kasse</small><b className={`num ${vorz(s.gewinn)}`}>{mitZeichen(s.gewinn)}</b></span>
                <span><small>Tiefster Kassenstand unterwegs</small><b className={`num ${vorz(s.tief)}`}>{mitZeichen(s.tief)}</b></span>
              </div>
            );
          })}
        </div>
        <p className="note">
          Alle drei Zahlen sind der Unterschied zum Standard. Standard: {STANDARD_JE_SET} Displays je Set, zusammen {eur0(standardJahr)} im Jahr (steckt schon in der Einkaufsquote).
        </p>

        <div className="tablewrap">
          <table className="hr-sets">
            <thead>
              <tr><th>Bezahlt</th><th>Set</th><th>Art</th><th>Status</th><th className="r">Displays</th><th className="r">Preis je Display</th><th className="r">Einkauf</th></tr>
            </thead>
            <tbody>
              {sets.map((s) => {
                const fest = s.status === "gekauft";
                const anzahl = displaysVon(s, annahme);
                const preis = preisVon(s, annahme);
                const feld = (liste: "displays" | "preise", wert: number, max: number, label: string) => (
                  <input
                    type="number"
                    min={0}
                    max={max}
                    step={1}
                    value={wert}
                    disabled={fest}
                    aria-label={`${label} ${s.name}`}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (e.target.value !== "" && Number.isFinite(n)) aendere({ [liste]: { ...annahme[liste], [s.id]: Math.min(max, Math.max(0, n)) } });
                    }}
                  />
                );
                return (
                  <tr key={s.id}>
                    <td>{kurz(s.monat)}</td>
                    <td className="hr-name">{s.name}</td>
                    <td>{ART[s.art]}</td>
                    <td><span className={`pill ${STATUS[s.status][1]}`}>{STATUS[s.status][0]}</span></td>
                    <td className="r" data-label="Displays">{feld("displays", anzahl, 99, "Displays")}</td>
                    <td className="r" data-label="Preis">{feld("preise", preis, 9999, "Preis je Display")}</td>
                    <td className="r num" data-label="Einkauf">{fest ? "im Ist" : eur0(anzahl * preis)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grp">Umsatz im ersten Jahr je Euro Einkauf</div>
        <div className="hr-faktoren">
          {(Object.keys(UMSATZ_FAKTOR) as (keyof typeof UMSATZ_FAKTOR)[]).map((k) => (
            <label key={k}>
              <span>{ART[k]}</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={annahme.faktoren[k]}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== "" && Number.isFinite(n)) aendere({ faktoren: { ...annahme.faktoren, [k]: Math.min(10, Math.max(0, n)) } });
                }}
              />
            </label>
          ))}
        </div>
        <p className="note">Von Hand eingetragene Displays haben Vorrang vor dem Regler. Ein Faktor wirkt nur auf den Einkauf, der vom Standard abweicht.</p>
        <button type="button" className="btn" onClick={() => setAnnahme(STANDARD_ANNAHME)}>Zurück zum Standard</button>
      </div>

      <details className="more">
        <summary>Annahmen</summary>
        <div className="pad hr-annahmen">
          <p>Verkaufskurve: 45 % des ersten Jahresumsatzes kommen im Monat der Zahlung, 70 % sind nach 3 Monaten erreicht und 80 % nach 6 Monaten.</p>
          <p>Faktoren: Der Wert für Core-Sets ist der Median aus 7 Sets, der Wert für Sondersets stammt aus 4 Sets und der Wert für Einzelkarten aus der Jahreseinkaufsquote.</p>
          <p>Bezahlt wird etwa eine Woche vor Erscheinen, bei Terminen am Monatsanfang also im Vormonat. Sets ohne festen Termin stehen im erwarteten Monat. Bei Displays gibt es 19 % Vorsteuer, bei Einzelkarten nicht.</p>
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
