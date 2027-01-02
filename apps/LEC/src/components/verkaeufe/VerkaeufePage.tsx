"use client";

import { Fragment, useEffect, useState } from "react";
import "./verkaeufe.css";
import { JahresVergleich, MaterialQuote, VerlaufDiagramm } from "./Diagramme";
import { MonatBlick, monatName } from "./MonatBlick";
import { EurGegenueber } from "./EurGegenueber";
import { ForecastVerbindung } from "./ForecastVerbindung";
import { SchnellEintrag } from "./SchnellEintrag";
import { standardMonat, ZWISCHENSTAND_BIS_TAG, type PlanAusschnitt } from "@/lib/verkaeufe/ueberblick";
import type { BestellSumme } from "@/lib/verkaeufe/ust";
import { STUFEN_NAMEN, stufeFuer, type Stufe } from "@/lib/verkaeufe/farben";
import type { AutoMarke } from "@/lib/verkaeufe/auto";
import { gesamtSumme, jahresSumme, monatsWerte, zwoelfMonate, type Vergleich } from "@/lib/verkaeufe/auswertung";
import { berechneSummen, berechneZeile, rechne, type EingabeFeld, type UstQuoten, type VerkaufTabelle, type VerkaufZeile } from "@/lib/verkaeufe/tabelle";

const f2 = (n: number | null) => (n === null ? "–" : n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const eur = (n: number | null) => (n === null ? "–" : `${f2(n)} €`);
const pct = (n: number | null) => (n === null ? "–" : `${(n * 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);
const anzeige = (roh: string | null) => (roh ?? "").replace(/\./g, ",");

const SPALTEN: { feld: EingabeFeld | null; key: string; kopf: string }[] = [
  { feld: "b", key: "b", kopf: "Umsatz eBay" },
  { feld: "c", key: "c", kopf: "Verkaufskosten inkl. Shopgebühr" },
  { feld: null, key: "ust", kopf: "Umsatzsteuer (ab 2027)" },
  { feld: null, key: "e", kopf: "Netto nach Kosten" },
  { feld: null, key: "g", kopf: "VK-Kosten in %" },
  { feld: null, key: "i", kopf: "VK inkl. Briefmarken in %" },
  { feld: null, key: "j", kopf: "Umsatz / Tag" },
  { feld: null, key: "k", kopf: "Netto / Tag" },
  { feld: "m", key: "m", kopf: "Inventar in €" },
  { feld: null, key: "n", kopf: "Inventarwert" },
  { feld: "o", key: "o", kopf: "Artikel" },
  { feld: "p", key: "p", kopf: "EK eBay etc." },
  { feld: "q", key: "q", kopf: "EK Cardmarket" },
  { feld: "r", key: "r", kopf: "EK Briefmarken / Büromaterial" },
  { feld: "s", key: "s", kopf: "Fixkosten" },
  { feld: "t", key: "t", kopf: "Sonstiges" },
  { feld: null, key: "u", kopf: "Gewinn" },
  { feld: null, key: "v", kopf: "Marge % inkl. BVÄ" },
  { feld: null, key: "w", kopf: "Marge %" },
  { feld: null, key: "x", kopf: "Mat-Quote" },
];

function formatiere(key: string, v: number | null): string {
  if (key === "g" || key === "i" || key === "v" || key === "w" || key === "x") return pct(v);
  if (key === "o") return v === null ? "–" : String(Math.round(v));
  return eur(v);
}

function Kachel({ titel, v, wenigerIstGut }: { titel: string; v: Vergleich; wenigerIstGut?: boolean }) {
  const delta = v.vorher === null || v.vorher === 0 ? null : (v.aktuell - v.vorher) / Math.abs(v.vorher);
  const gut = delta === null ? null : wenigerIstGut ? delta <= 0 : delta >= 0;
  return (
    <div className="vk-kachel">
      <div className="t">{titel}</div>
      <div className="w">{eur(v.aktuell)}</div>
      <div className={`d${gut === null ? "" : gut ? " gut" : " schlecht"}`}>{delta === null ? "kein Vorjahresvergleich" : `${delta >= 0 ? "+" : ""}${pct(delta)} zu den 12 Monaten davor`}</div>
    </div>
  );
}

function ZelleEingabe({ roh, onSave }: { roh: string | null; onSave: (text: string) => Promise<string | null> }) {
  const [text, setText] = useState(anzeige(roh));
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => setText(anzeige(roh)), [roh]);
  async function speichern() {
    if (text.trim() === anzeige(roh).trim()) return;
    const f = await onSave(text);
    setFehler(f);
    if (f) setText(anzeige(roh));
  }
  return <input value={text} title={fehler ?? undefined} aria-invalid={fehler ? true : undefined} style={fehler ? { outline: "2px solid var(--crit)" } : undefined} onChange={(e) => setText(e.target.value)} onBlur={() => void speichern()} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} inputMode="decimal" />;
}

/** Kurze Ansicht: die Spalten, nach denen man entscheidet; „Alle Spalten“ zeigt die Excel-Ansicht. */
const KURZ = new Set(["b", "c", "e", "q", "u", "w", "x"]);

export function VerkaeufePage({ tabelle: start, heute, quoten, bestellungen, plan, marken: startMarken }: { tabelle: VerkaufTabelle | null; heute: string; quoten?: UstQuoten; bestellungen?: Record<string, BestellSumme>; marken?: Record<string, AutoMarke>; plan?: (PlanAusschnitt & { laufenderMonat: string }) | null }) {
  const [t, setT] = useState<VerkaufTabelle | null>(start);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [monat, setMonat] = useState<string>(() => (start ? standardMonat(start, heute) : ""));
  const [alle, setAlle] = useState(false);
  const [marken, setMarken] = useState<Record<string, AutoMarke>>(startMarken ?? {});
  // Aktuelles und voriges Jahr offen, ältere eingeklappt.
  const [offen, setOffen] = useState<Record<string, boolean>>({});
  const istOffen = (j: string) => offen[j] ?? Number(j) >= Number(heute.slice(0, 4)) - 1;

  async function setze(monat: string, feld: string, wert: string): Promise<string | null> {
    const r = await fetch("/api/ebay-verkaeufe/zelle", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ monat, feld, wert }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { tabelle?: VerkaufTabelle; marken?: Record<string, AutoMarke>; error?: string } | null;
    if (!r || !r.ok || !d?.tabelle) return d?.error ?? "Nicht gespeichert.";
    setT(d.tabelle);
    setMarken(d.marken ?? {});
    setInfo("Gespeichert.");
    return null;
  }

  async function jetztHolen() {
    setBusy(true);
    setInfo(null);
    const r = await fetch("/api/ebay-verkaeufe/auto", { method: "POST" }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r?.ok && d?.ok) window.location.reload();
    else setInfo(d?.error ?? "Abruf bei eBay fehlgeschlagen.");
    setBusy(false);
  }

  async function uebernehmen() {
    setBusy(true);
    setInfo(null);
    const r = await fetch("/api/ebay-verkaeufe/uebernahme", { method: "POST" }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string; zeilen?: number } | null;
    if (r?.ok && d?.ok) window.location.reload();
    else setInfo(d?.error ?? "Übernahme fehlgeschlagen.");
    setBusy(false);
  }

  if (!t) {
    return (
      <div className="bst-card" style={{ maxWidth: 640 }}>
        <h3>Tabelle noch nicht übernommen</h3>
        <p className="bst-sub">LEC liest einmalig das Blatt „eBay Verkäufe“ aus der verknüpften Excel (Einstellungen › Porto und Einkauf) und führt die Tabelle danach selbst. Die Excel wird dabei nur gelesen.</p>
        <div className="vk-tools">
          <button type="button" className="vk-btn" disabled={busy} onClick={() => void uebernehmen()}>Jetzt aus der Excel übernehmen</button>
          {info && <span className="vk-err" role="status">{info}</span>}
        </div>
      </div>
    );
  }

  const ber = t.zeilen.map((z, i) => berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute, quoten));
  const sum = berechneSummen(t, heute, quoten);
  const ges = gesamtSumme(t, heute, quoten);
  const letzter = t.zeilen[t.zeilen.length - 1];
  const [ly, lm] = letzter.monat.split("-").map(Number);
  const naechster = lm === 12 ? `${ly + 1}-01` : `${ly}-${String(lm + 1).padStart(2, "0")}`;
  const werte = monatsWerte(t, heute, quoten);
  const jahre = [...new Set(t.zeilen.map((z) => z.monat.slice(0, 4)))].reverse();
  const zahl = (z: VerkaufZeile, r: (typeof ber)[number], key: string): number | null => (key in r ? (r as unknown as Record<string, number | null>)[key] : null) ?? null;

  // Farbe je Zelle: Rang unter den letzten 24 abgeschlossenen Monaten derselben Spalte. Kosten-Beträge und Einkauf werden über ihre Quote bewertet (Betrag hängt vom Umsatz ab).
  const WERT: Record<string, (r: (typeof ber)[number], z: VerkaufZeile) => number | null> = {
    b: (_r, z) => rechne(z.b), c: (r) => r.g, e: (r) => r.e, g: (r) => r.g, i: (r) => r.i, j: (r) => r.j, k: (r) => r.k, q: (r) => r.x, u: (r) => r.u, v: (r) => r.v, w: (r) => r.w, x: (r) => r.x,
  };
  const NIEDRIG_BESSER = new Set(["c", "g", "i", "q", "x"]);
  const abgeschlossen = t.zeilen.map((z, i) => ({ z, r: ber[i] })).filter(({ z }) => z.monat < heute.slice(0, 7) && (rechne(z.b) ?? 0) > 0).slice(-24);
  const referenz: Record<string, number[]> = {};
  for (const [key, f] of Object.entries(WERT)) referenz[key] = abgeschlossen.flatMap(({ z, r }) => { const v = f(r, z); return v === null ? [] : [v]; });
  const stufe = (key: string, z: (typeof t.zeilen)[number], r: (typeof ber)[number]): Stufe | null => {
    if (z.monat >= heute.slice(0, 7) || !WERT[key]) return null;
    return stufeFuer(WERT[key](r, z), referenz[key], NIEDRIG_BESSER.has(key));
  };
  const spalten = alle ? SPALTEN : SPALTEN.filter((s) => KURZ.has(s.key));
  const planMonat = plan && plan.laufenderMonat === monat ? { revenue: plan.revenue, purchase: plan.purchase } : null;
  const abgleich = Object.entries(bestellungen ?? {}).sort().reverse().slice(0, 3).map(([m, s]) => ({ monat: m, brutto: s.brutto, anzahl: s.anzahl, eingetragen: (() => { const z = t.zeilen.find((x) => x.monat === m); return z ? (rechne(z.b) ?? null) : null; })() }));
  const kartenMonate = t.zeilen.slice(-13).reverse();

  return (
    <div className="vk-wrap">
      <MonatBlick marke={marken[monat] ?? null} t={t} monat={monat} setMonat={setMonat} heute={heute} quoten={quoten} plan={planMonat} />
      <SchnellEintrag t={t} monat={monat} setze={setze} />
      <div className="vk-kacheln">
        <Kachel titel="Umsatz, letzte 12 Monate" v={zwoelfMonate(werte, (w) => w.umsatz)} />
        <Kachel titel="Netto nach Verkaufskosten" v={zwoelfMonate(werte, (w) => w.netto)} />
        <Kachel titel="Gewinn" v={zwoelfMonate(werte, (w) => w.gewinn)} />
        <Kachel titel="Einkauf Cardmarket" v={zwoelfMonate(werte, (w) => w.einkauf)} wenigerIstGut />
      </div>
      <div className="vk-grafiken">
        <div className="vk-grafik">
          <h3>Verlauf, letzte 24 Monate</h3>
          <VerlaufDiagramm werte={werte} />
          <div className="vk-legende"><span><i className="l-umsatz" />Umsatz</span><span><i className="l-netto" />nach Verkaufskosten</span><span><i className="l-gewinn" />Gewinn</span></div>
        </div>
        <div className="vk-grafik">
          <h3>Umsatz im Jahresvergleich</h3>
          <JahresVergleich werte={werte} />
        </div>
        <div className="vk-grafik">
          <h3>Einkauf in Prozent vom Umsatz</h3>
          <MaterialQuote werte={werte} />
        </div>
      </div>
      <div className="bst-sub">Grafiken und Kennzahlen zählen nur abgeschlossene Monate, der laufende steht in der Tabelle unten. Ab Januar 2027 rechnet „Netto“ und „Gewinn“ ohne Umsatzsteuer, davor galten Bruttowerte (Kleinunternehmer). Umsatz und Verkaufskosten kommen jeden Morgen um 6 Uhr bis gestern automatisch von eBay (blau, vorläufig, brutto wie bei eBay); zum Monatsabschluss holen wir den genauen Wert aus „Prüfen Sie Ihren Umsatz“. Was von Hand eingetragen ist, hat Vorrang und wird nie überschrieben. Die Umsatzsteuer rechnet LEC heraus, die Verkaufskosten ohne ihre 19 % Vorsteuer.</div>
      {t.notizen.length > 0 && <div className="bst-sub">{t.notizen.join(" · ")}</div>}
      <div className="vk-tools">
        <span>Unterstrichen = Eingabe (Zahl oder Rechnung wie =10+20). Mit Enter oder beim Verlassen der Zelle gespeichert, jede Änderung bleibt im Protokoll.</span>
        {(
          <button type="button" className="vk-btn" onClick={() => void setze(naechster, "s", letzter.s ?? "")}>Monat {naechster} anlegen</button>
        )}
        {info && <span role="status">{info}</span>}
      </div>
      <div className="vk-tools"><button type="button" className="vk-btn" disabled={busy} onClick={() => void jetztHolen()} title="Holt Umsatz und Kosten bis gestern von eBay, wie jeden Morgen um 6 Uhr. Von Hand gesetzte Werte bleiben.">Jetzt von eBay holen</button>
        <span className="vk-skala" title="Farbe nach Rang unter den letzten 24 abgeschlossenen Monaten der Spalte; bei Kosten und Einkauf zählt die Quote vom Umsatz, niedrig ist gut.">{STUFEN_NAMEN.map((n, i) => <span key={n} className={`st${i}`}>{n}</span>)}</span>
        <button type="button" className="vk-btn" aria-pressed={alle} onClick={() => setAlle(!alle)}>{alle ? "Kurze Ansicht" : "Alle Spalten (Excel-Ansicht)"}</button></div>
      <div className="vk-karten">
        {kartenMonate.map((z) => {
          const i = t.zeilen.indexOf(z);
          const r = ber[i];
          return (
            <div key={z.monat} className="vk-karte">
              <h4>{monatName(z.monat)}</h4>
              <div className="zeile"><span>Umsatz eBay</span><span className={`ein${marken[z.monat]?.b ? " auto" : ""}`}><ZelleEingabe roh={z.b} onSave={(w) => setze(z.monat, "b", w)} /></span></div>
              <div className="zeile"><span>Verkaufskosten</span><span className={`ein${marken[z.monat]?.c ? " auto" : ""}`}><ZelleEingabe roh={z.c} onSave={(w) => setze(z.monat, "c", w)} /></span></div>
              <div className="zeile"><span>EK Cardmarket</span><span className="ein"><ZelleEingabe roh={z.q} onSave={(w) => setze(z.monat, "q", w)} /></span></div>
              <div className="zeile"><span>Netto nach Kosten</span><b>{eur(r.e)}</b></div>
              <div className="zeile"><span>Gewinn</span><b className={r.u < 0 ? "neg" : undefined}>{eur(r.u)}</b></div>
              <div className="zeile"><span>Mat-Quote</span><b>{z.monat === heute.slice(0, 7) && Number(heute.slice(8, 10)) - 1 < ZWISCHENSTAND_BIS_TAG ? "–" : pct(r.x)}</b></div>
            </div>
          );
        })}
      </div>
      <div className="vk-scroll">
        <table className="vk-table">
          <thead>
            <tr>
              <th className="mon">Monat</th>
              {spalten.map((s) => <th key={s.key}>{s.kopf}</th>)}
            </tr>
          </thead>
          <tbody>
            {jahre.map((j) => {
              const js = jahresSumme(t, j, heute, quoten);
              const jw: Record<string, number> = { b: js.umsatz, c: js.kosten, e: js.netto, p: js.p, q: js.q, r: js.r, s: js.s, t: js.t, u: js.gewinn };
              return (
                <Fragment key={j}>
                  <tr className="jahr">
                    <td className="mon"><button type="button" aria-expanded={istOffen(j)} onClick={() => setOffen({ ...offen, [j]: !istOffen(j) })}>{istOffen(j) ? "▾" : "▸"} {j}</button></td>
                    {spalten.map((s) => <td key={s.key}>{s.key in jw ? eur(jw[s.key]) : ""}</td>)}
                  </tr>
                  {istOffen(j) && t.zeilen.map((z, i) => ({ z, r: ber[i] })).filter(({ z }) => z.monat.startsWith(j)).reverse().map(({ z, r }) => (
                    <tr key={z.monat} className={z.monat === heute.slice(0, 7) ? "akt" : undefined}>
                      <td className="mon">{z.monat}</td>
                      {spalten.map((s) => {
                        if (s.feld) return <td key={s.key} className={`ein${stufe(s.key, z, r) !== null ? ` st${stufe(s.key, z, r)}` : ""}${(s.feld === "b" || s.feld === "c") && marken[z.monat]?.[s.feld] ? " auto" : ""}`} title={(s.feld === "b" || s.feld === "c") && marken[z.monat]?.[s.feld] ? `automatisch von eBay, vorläufig, Stand bis ${marken[z.monat].standBis}` : undefined}><ZelleEingabe roh={z[s.feld]} onSave={(w) => setze(z.monat, s.feld as string, w)} /></td>;
                        const v = zahl(z, r, s.key);
                        const teilMonat = z.monat === heute.slice(0, 7) && Number(heute.slice(8, 10)) - 1 < ZWISCHENSTAND_BIS_TAG && (s.key === "v" || s.key === "w" || s.key === "x");
                        return <td key={s.key} className={v !== null && v < 0 && !teilMonat ? "neg" : undefined}>{teilMonat ? "–" : formatiere(s.key, v)}</td>;
                      })}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            <tr className="sum">
              <td className="mon">Gesamt</td>
              {spalten.map((s) => {
                const w: Record<string, number | null> = { b: ges.umsatz, c: ges.kosten, e: ges.netto, p: ges.p, q: ges.q, r: ges.r, s: ges.s, t: ges.t, u: ges.gewinn, g: ges.umsatz ? ges.kosten / ges.umsatz : null, x: ges.umsatz ? ges.q / ges.umsatz : null };
                return <td key={s.key}>{s.key in w ? formatiere(s.key, w[s.key]) : ""}</td>;
              })}
            </tr>
            {alle && (
              <tr className="sum excel">
                <td className="mon">Excel-Bereiche</td>
                {spalten.map((s) => {
                  const ausgeschlossen = s.key === "m" || s.key === "n" || s.key === "o" || s.key === "v" || s.key === "w";
                  return <td key={s.key}>{ausgeschlossen ? "" : formatiere(s.key, ((sum as unknown as Record<string, number | null>)[s.key] ?? null))}</td>;
                })}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="bst-sub">Zeile „Gesamt“ zählt alle Monate der Tabelle und passt zu den Jahreszeilen. In der Excel-Ansicht steht darunter die alte Zeile mit den festen Excel-Bereichen (Einkauf und Gewinn von {t.bereiche.pqrsu.von} bis {t.bereiche.pqrsu.bis}, Tagesschnitt von {t.bereiche.jk.von} bis {t.bereiche.jk.bis}, „Netto nach Kosten“ als fest eingetippter Excel-Wert).</div>
      <EurGegenueber t={t} heute={heute} quoten={quoten} />
      <ForecastVerbindung />
      {abgleich.length > 0 && (
        <details className="vk-abgleich">
          <summary>Abgleich: Tabelle gegen die Bestellungen in LEC</summary>
          <table className="vk-mini">
            <thead><tr><th>Monat</th><th>Tabelle (brutto)</th><th>Bestellungen (brutto)</th><th>Unterschied</th></tr></thead>
            <tbody>
              {abgleich.map((a) => (
                <tr key={a.monat}><td>{monatName(a.monat)}</td><td>{eur(a.eingetragen)}</td><td>{eur(a.brutto)} ({a.anzahl})</td><td className={a.eingetragen !== null && Math.abs(a.eingetragen - a.brutto) > 50 ? "neg" : undefined}>{a.eingetragen === null ? "noch nicht eingetragen" : eur(a.eingetragen - a.brutto)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="bst-sub">Kleine Unterschiede sind normal (Erstattungen, Zeitpunkt der Auszahlung). Ab etwa 50 € lohnt ein Blick.</p>
        </details>
      )}
    </div>
  );
}
