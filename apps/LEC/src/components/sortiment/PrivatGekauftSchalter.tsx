"use client";

import { useEffect, useState } from "react";

/**
 * Haken „privat gekauft“ (Chris 09.12.2026, neu gefasst 13.12.2026): zeigt den echten Steuer-Topf. Angehakt = § 25a, ob nach der Regel
 * (schon verkauft, neu mit EK) oder von Hand. Ein Klick stellt den Artikel gegen die Regel um („außer ich sage was anderes“); ein zweiter
 * Klick bringt ihn zurück zur Regel. Gilt für den Stichtag und für den ersten Zugang neuer Artikel.
 */
type Stand = { privat: boolean; topf: string | null; grund: string | null; vonHand?: boolean; regelTopf?: string | null };
export function PrivatGekauftSchalter({ articleId }: { articleId: string }) {
  const [privat, setPrivat] = useState<boolean | null>(null);
  const [prognose, setPrognose] = useState<{ topf: string | null; grund: string | null; vonHand: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => {
    let ab = false;
    fetch(`/api/tax/privat?articleId=${encodeURIComponent(articleId)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Stand>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (!ab) {
          setPrivat(d.privat);
          setPrognose({ topf: d.topf, grund: d.grund, vonHand: d.vonHand === true });
        }
      })
      .catch(() => {
        if (!ab) setPrivat(false);
      });
    return () => {
      ab = true;
    };
  }, [articleId]);
  async function umschalten(v: boolean) {
    setBusy(true);
    setFehler(null);
    try {
      const r = await fetch("/api/tax/privat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleId, privat: v }) });
      const b = (await r.json().catch(() => ({}))) as Partial<Stand> & { error?: string };
      if (r.ok) {
        setPrivat(b.privat === true);
        setPrognose({ topf: b.topf ?? null, grund: b.grund ?? null, vonHand: b.vonHand === true });
      }
      else setFehler(b.error ?? `Fehler ${r.status}`);
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="bd-kurz-kv" title="Regel (Chris 12./13.12.): alles § 25a, außer nie verkauft oder ab 12.12. neu eingestellt ohne EK (Display-Ware, 19 %). Neu eingestellt mit EK = privat gekauft (§ 25a). Der Haken zeigt den Topf; ein Klick stellt den Artikel gegen die Regel um, ein zweiter zurück.">
      <span>Steuer-Topf</span>
      <b>
        {prognose?.topf && (
          <span style={{ marginRight: 10, color: prognose.topf === "25a" ? "var(--good)" : "var(--warn)" }}>
            {prognose.topf === "25a" ? "§ 25a" : "19 %"}
            <span style={{ fontWeight: 400, color: "var(--muted)" }}> · {prognose.grund}</span>
          </span>
        )}
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer", fontWeight: 600 }}>
          <input type="checkbox" checked={privat === true} disabled={privat === null || busy} onChange={(e) => void umschalten(e.target.checked)} />
          privat gekauft
          {prognose?.vonHand && <span style={{ fontWeight: 400, color: "var(--muted)" }}> (von Hand)</span>}
        </label>
        {fehler && <span style={{ color: "var(--crit)", marginLeft: 8, fontWeight: 400 }}>{fehler}</span>}
      </b>
    </div>
  );
}
