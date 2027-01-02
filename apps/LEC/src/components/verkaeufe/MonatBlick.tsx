"use client";

import Link from "next/link";
import { monatsBlick, treppe, type PlanAusschnitt } from "@/lib/verkaeufe/ueberblick";
import type { AutoMarke } from "@/lib/verkaeufe/auto";
import type { UstQuoten, VerkaufTabelle } from "@/lib/verkaeufe/tabelle";

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const monatName = (m: string) => `${MONATE[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const eur = (n: number | null) => (n === null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const pct = (n: number | null) => (n === null ? "–" : `${(n * 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);

function Vergleich({ aktuell, vorher, label, neutral }: { aktuell: number | null; vorher: number | null; label: string; neutral?: boolean }) {
  if (aktuell === null || vorher === null) return <span className="vk-vgl">{label}: kein Wert</span>;
  if (neutral) return <span className="vk-vgl">{label} ganzer Monat {eur(vorher)}</span>;
  const d = (aktuell - vorher) / vorher;
  return <span className={`vk-vgl ${d >= 0 ? "gut" : "schlecht"}`}>{label} {eur(vorher)} ({d >= 0 ? "+" : "−"}{pct(Math.abs(d))})</span>;
}

export function MonatBlick({ marke, t, monat, setMonat, heute, quoten, plan }: { marke: AutoMarke | null; t: VerkaufTabelle; monat: string; setMonat: (m: string) => void; heute: string; quoten?: UstQuoten; plan: PlanAusschnitt | null }) {
  const b = monatsBlick(t, monat, heute, quoten, plan);
  if (!b) return null;
  const i = t.zeilen.findIndex((z) => z.monat === monat);
  const stufen = treppe(t.zeilen[i], i > 0 ? t.zeilen[i - 1] : null, heute, quoten);
  const max = Math.max(1, ...stufen.map((s) => Math.abs(s.wert)));
  const monate = t.zeilen.map((z) => z.monat).reverse().slice(0, 24);
  return (
    <section className="vk-blick" aria-label="Monat auf einen Blick">
      <div className="vk-blick-kopf">
        <h2>{monatName(monat)}{b.laufend && <span className="vk-tag">läuft noch, Stand bis Tag {b.tageBisher} von {b.tageImMonat}</span>}{marke && (marke.b || marke.c) && <span className="vk-tag auto" title={marke.schaetzung ? `Enthält ${eur(marke.schaetzung)} geschätzte Shop-Gebühr, die eBay erst später bucht.` : undefined}>automatisch von eBay, vorläufig, Stand bis {marke.standBis.slice(8, 10)}.{marke.standBis.slice(5, 7)}.</span>}</h2>
        <label className="vk-wahl">Monat
          <select value={monat} onChange={(e) => setMonat(e.target.value)}>{monate.map((m) => <option key={m} value={m}>{monatName(m)}</option>)}</select>
        </label>
      </div>
      <div className="vk-blick-raster">
        <div className="vk-gross">
          <div className="t">Umsatz eBay</div>
          <div className="w">{eur(b.umsatz)}</div>
          <div className="vk-vgls">
            <Vergleich aktuell={b.umsatz} vorher={b.vormonat} label="Vormonat" neutral={b.laufend} />
            <Vergleich aktuell={b.umsatz} vorher={b.vorjahr} label="Vorjahr" neutral={b.laufend} />
            {b.hochrechnung !== null && <span className="vk-vgl">Hochgerechnet auf den Monat: {eur(b.hochrechnung)}</span>}
          </div>
        </div>
        <div className="vk-gross">
          <div className="t">{b.zwischenstand ? "Bleibt übrig (Zwischenstand)" : "Bleibt übrig"}</div>
          <div className={`w${b.gewinn !== null && b.gewinn < 0 ? " neg" : ""}`}>{eur(b.gewinn)}</div>
          <div className="vk-vgls"><span className="vk-vgl">{b.marge === null ? "Marge erst nach den ersten Tagen" : `Marge ${pct(b.marge)} vom Umsatz nach Kosten`}</span></div>
        </div>
        <div className="vk-gross">
          <div className="t">Einkauf Cardmarket</div>
          <div className="w">{eur(b.einkauf)}</div>
          <div className="vk-vgls">
            <span className="vk-vgl">{b.einkaufQuote === null ? "Quote erst nach den ersten Tagen" : `${pct(b.einkaufQuote)} vom Umsatz`}</span>
            {b.einkaufFrei !== null && <span className={`vk-ampel ${b.ampel ?? ""}`}>{b.einkaufFrei >= 0 ? `noch ${eur(b.einkaufFrei)} frei` : `${eur(-b.einkaufFrei)} über Plan`}</span>}
          </div>
        </div>
      </div>
      {b.urteil && <p className="vk-urteil">{b.urteil}</p>}
      <h3 className="vk-h3">Wohin ging das Geld</h3>
      <div className="vk-treppe" role="list">
        {stufen.map((s) => (
          <div key={s.key} role="listitem" className={`vk-stufe ${s.art}`}>
            <span className="l">{s.art === "abzug" ? "− " : s.art === "zwischen" || s.art === "ende" ? "= " : ""}{s.label}{s.hinweis && <small> ({s.hinweis})</small>}</span>
            <span className="vk-bar"><i style={{ width: `${Math.max(1, (Math.abs(s.wert) / max) * 100)}%` }} className={s.wert < 0 ? "neg" : undefined} /></span>
            <span className="v">{eur(s.wert)}</span>
          </div>
        ))}
      </div>
      <p className="vk-bst-sub">Weitere Sichten: <Link href="/forecast">Forecast</Link> (Zukunft), <Link href="/steuer">Steuer</Link> (Zahllast), <Link href="/cockpit">Cockpit</Link> (Sortiment und Kapital).</p>
    </section>
  );
}
