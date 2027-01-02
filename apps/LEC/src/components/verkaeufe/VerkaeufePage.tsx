"use client";

import { useEffect, useRef, useState } from "react";
import "./verkaeufe.css";
import { berechneSummen, berechneZeile, type EingabeFeld, type VerkaufTabelle } from "@/lib/verkaeufe/tabelle";

const f2 = (n: number | null) => (n === null ? "–" : n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const eur = (n: number | null) => (n === null ? "–" : `${f2(n)} €`);
const pct = (n: number | null) => (n === null ? "–" : `${(n * 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);
const anzeige = (roh: string | null) => (roh ?? "").replace(/\./g, ",");

const SPALTEN: { feld: EingabeFeld | null; key: string; kopf: string }[] = [
  { feld: "b", key: "b", kopf: "Umsatz eBay" },
  { feld: "c", key: "c", kopf: "Verkaufskosten inkl. Shopgebühr" },
  { feld: null, key: "e", kopf: "Umsatz nach Kosten" },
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

export function VerkaeufePage({ tabelle: start, heute }: { tabelle: VerkaufTabelle | null; heute: string }) {
  const [t, setT] = useState<VerkaufTabelle | null>(start);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [t === null]);

  async function setze(monat: string, feld: string, wert: string): Promise<string | null> {
    const r = await fetch("/api/ebay-verkaeufe/zelle", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ monat, feld, wert }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { tabelle?: VerkaufTabelle; error?: string } | null;
    if (!r || !r.ok || !d?.tabelle) return d?.error ?? "Nicht gespeichert.";
    setT(d.tabelle);
    setInfo("Gespeichert.");
    return null;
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

  const ber = t.zeilen.map((z, i) => berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute));
  const sum = berechneSummen(t, heute);
  const letzter = t.zeilen[t.zeilen.length - 1];
  const [ly, lm] = letzter.monat.split("-").map(Number);
  const naechster = lm === 12 ? `${ly + 1}-01` : `${ly}-${String(lm + 1).padStart(2, "0")}`;
  const zahl = (z: (typeof t.zeilen)[number], r: (typeof ber)[number], key: string): number | null => (key in r ? (r as unknown as Record<string, number | null>)[key] : null) ?? null;

  return (
    <div className="vk-wrap">
      {t.notizen.length > 0 && <div className="bst-sub">{t.notizen.join(" · ")}</div>}
      <div className="vk-tools">
        <span>Gelb = Eingabe (Zahl oder Rechnung wie =10+20). Mit Enter oder beim Verlassen der Zelle gespeichert, jede Änderung bleibt im Protokoll.</span>
        {(
          <button type="button" className="vk-btn" onClick={() => void setze(naechster, "s", letzter.s ?? "")}>Monat {naechster} anlegen</button>
        )}
        {info && <span role="status">{info}</span>}
      </div>
      <div className="vk-scroll" ref={scroll}>
        <table className="vk-table">
          <thead>
            <tr>
              <th className="mon">Monat</th>
              {SPALTEN.map((s) => <th key={s.key}>{s.kopf}</th>)}
            </tr>
          </thead>
          <tbody>
            {t.zeilen.map((z, i) => {
              const r = ber[i];
              return (
                <tr key={z.monat} className={z.monat === heute.slice(0, 7) ? "akt" : undefined}>
                  <td className="mon">{z.monat}</td>
                  {SPALTEN.map((s) => {
                    if (s.feld) return <td key={s.key} className="ein"><ZelleEingabe roh={z[s.feld]} onSave={(w) => setze(z.monat, s.feld as string, w)} /></td>;
                    const v = zahl(z, r, s.key);
                    return <td key={s.key} className={v !== null && v < 0 ? "neg" : undefined}>{formatiere(s.key, v)}</td>;
                  })}
                </tr>
              );
            })}
            <tr className="sum">
              <td className="mon">Summe</td>
              {SPALTEN.map((s) => {
                const v = s.key === "m" || s.key === "n" || s.key === "o" || s.key === "v" || s.key === "w" ? null : ((sum as unknown as Record<string, number | null>)[s.key] ?? null);
                return <td key={s.key}>{s.key === "m" || s.key === "n" || s.key === "o" || s.key === "v" || s.key === "w" ? "" : formatiere(s.key, v)}</td>;
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="bst-sub">Summen wie in der Excel: Umsatz und Kosten über alle Monate, Einkauf und Gewinn von {t.bereiche.pqrsu.von} bis {t.bereiche.pqrsu.bis}, Tagesschnitt von {t.bereiche.jk.von} bis {t.bereiche.jk.bis}.</div>
    </div>
  );
}
