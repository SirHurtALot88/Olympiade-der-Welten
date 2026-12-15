"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HAND_RATE_MAX, RATE_MIN } from "@/lib/ads/step";

const pc = (n: number) => `${n.toFixed(1).replace(".", ",")} %`;

/**
 * Regler für den Anzeigensatz neben dem Preis (Chris 15.12.2026): von Hand hoch- oder runtersetzen, 2 bis 20 % in 0,5er-Schritten.
 * „Satz setzen“ speichert den Satz in LEC (`/api/ads/rates`, action hand) und überträgt danach nur dieses eine Angebot zu eBay
 * (`/api/ebay/anzeigen-setzen`, action einzeln). Klappt die Übertragung nicht, bleibt der Satz in LEC und die Automatik holt ihn beim nächsten Lauf nach.
 */
export function AnzeigenSatzRegler({ articleId, aktuell, hatAngebot }: { articleId: string; aktuell: number; hatAngebot: boolean }) {
  const router = useRouter();
  const [satz, setSatz] = useState(Math.min(HAND_RATE_MAX, Math.max(RATE_MIN, Math.round(aktuell * 2) / 2)));
  const [gesetzt, setGesetzt] = useState(aktuell);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function setzen() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ads/rates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "hand", articleId, rate: satz }) });
      const b = (await res.json().catch(() => ({}))) as { error?: string; rate?: number };
      if (!res.ok) {
        setMsg({ ok: false, text: b.error ?? `Fehler ${res.status}` });
        return;
      }
      const neu = b.rate ?? satz;
      setGesetzt(neu);
      if (!hatAngebot) {
        setMsg({ ok: true, text: `Satz ${pc(neu)} in LEC gesetzt (kein aktives eBay-Angebot).` });
        router.refresh();
        return;
      }
      const r2 = await fetch("/api/ebay/anzeigen-setzen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "einzeln", articleId }) });
      const c = (await r2.json().catch(() => ({}))) as { message?: string; error?: string; status?: string; hinweis?: string | null };
      if (!r2.ok || c.status === "fehler" || c.status === "blockiert") {
        const grund = c.message ?? c.hinweis ?? c.error ?? `Fehler ${r2.status}`;
        setMsg({ ok: false, text: `Satz ${pc(neu)} in LEC gespeichert, aber nicht bei eBay: ${grund}. Die Anzeigen-Automatik überträgt ihn beim nächsten Lauf (montags ab 10 Uhr, nachts 2 bis 5 Uhr).` });
      } else {
        setMsg({ ok: true, text: `Satz ${pc(neu)} gesetzt und bei eBay übertragen.${c.hinweis ? ` ${c.hinweis}` : ""}` });
      }
      router.refresh();
    } catch {
      setMsg({ ok: false, text: "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bd-preis" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Anzeigensatz {pc(gesetzt)} →</span>
      <input type="range" min={RATE_MIN} max={HAND_RATE_MAX} step={0.5} value={satz} disabled={busy} onChange={(e) => setSatz(Number(e.target.value))} aria-label="Anzeigensatz in Prozent" style={{ width: 130 }} />
      <b style={{ fontVariantNumeric: "tabular-nums", minWidth: 52, textAlign: "center" }}>{pc(satz)}</b>
      <button type="button" className="chip bd-dt-primary" disabled={busy || Math.abs(satz - gesetzt) < 0.05} onClick={() => void setzen()} title="Speichert den Satz in LEC und überträgt nur dieses Angebot zu eBay.">
        {busy ? "Setze …" : "Satz setzen"}
      </button>
      {msg && <small style={{ color: msg.ok ? "var(--good)" : "var(--crit)", flexBasis: "100%" }}>{msg.text}</small>}
    </div>
  );
}
