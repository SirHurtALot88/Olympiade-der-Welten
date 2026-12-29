"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

/** Zeile der Angebotsliste (Zahlen und Texte schon fertig, Daten kommen als Text über die Server-Grenze). */
export interface AdsRowView {
  articleId: string;
  name: string;
  itemId: string;
  price: number;
  stock: number;
  db: number | null;
  cap: number;
  rate: number;
  source: string;
  action: "+1" | "-1" | "halten" | "warten";
  newRate: number;
  reason: string;
  sold: number | null;
  impressions: number | null;
  /** Änderung der Anzeigengebühr je 30 Tage durch den Vorschlag in Euro (negativ = spart); null = keine Änderung oder keine Zahl. */
  wirkung: number | null;
}

type SortKey = "name" | "price" | "stock" | "db" | "cap" | "rate" | "action" | "newRate" | "sold" | "wirkung";

/** Zeilen je Schub: die Liste hat über tausend Angebote, alle auf einmal zu zeichnen macht die Seite zäh. */
const SEITE = 150;
const fmt = (n: number, d = 2) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n: number) => `${n.toFixed(1).replace(".", ",")} %`;
const SOURCES: Record<string, string> = { start: "Start", regel: "Regel", hand: "von Hand", test: "Test" };
const ACTION_ORDER: Record<string, number> = { "+1": 0, "-1": 1, halten: 2, warten: 3 };

function sortValue(r: AdsRowView, k: SortKey): number | string {
  switch (k) {
    case "name": return r.name.toLowerCase();
    case "action": return ACTION_ORDER[r.action];
    case "db": return r.db ?? -Infinity;
    case "sold": return r.sold ?? -1;
    case "wirkung": return r.wirkung ?? Infinity;
    default: return r[k];
  }
}

/** Sortierbare Liste je Angebot mit Satz, Vorschlag und Satz von Hand. */
export function AdsTable({ rows }: { rows: AdsRowView[] }) {
  const router = useRouter();
  const [key, setKey] = useState<SortKey>("action");
  const [asc, setAsc] = useState(true);
  const [filter, setFilter] = useState<"alle" | "aenderung">("alle");
  const [suche, setSuche] = useState("");
  const [limit, setLimit] = useState(SEITE);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const q = suche.trim().toLowerCase();
    const list = rows.filter((r) => (filter === "alle" || r.action === "+1" || r.action === "-1") && (!q || r.name.toLowerCase().includes(q) || r.itemId.includes(q)));
    return [...list].sort((a, b) => {
      const x = sortValue(a, key);
      const y = sortValue(b, key);
      const c = typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "de") : (x as number) - (y as number);
      return asc ? c : -c;
    });
  }, [rows, key, asc, filter, suche]);

  const changes = rows.filter((r) => r.action === "+1" || r.action === "-1").length;

  async function post(body: Record<string, unknown>, ok: (d: Record<string, unknown>) => string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ads/rates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!r.ok) setMsg(String(d?.error ?? "Nicht gespeichert."));
      else {
        setMsg(ok(d ?? {}));
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  const th = (k: SortKey, label: string, num = false) => (
    <th className={num ? "num" : undefined} aria-sort={key === k ? (asc ? "ascending" : "descending") : undefined}>
      <button type="button" className="ads-sort" onClick={() => (key === k ? setAsc(!asc) : (setKey(k), setAsc(true)))}>
        {label}
        {key === k ? (asc ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );

  return (
    <>
      <div className="ads-actions">
        <button className="bst-btn pri" disabled={busy || changes === 0} onClick={() => post({ action: "apply" }, (d) => `${d.count} Sätze übernommen.`)}>
          Vorschläge übernehmen ({changes})
        </button>
        <button className="bst-btn" disabled={busy} onClick={() => confirm("Die letzte Übernahme zurücknehmen?") && post({ action: "undo" }, (d) => `${d.count} Sätze zurückgenommen.`)}>
          Letzte Übernahme zurücknehmen
        </button>
        <a className="bst-btn" href="/api/ads/export">Export CSV</a>
        <input
          type="search"
          className="ads-suche"
          placeholder="Karte oder Artikelnummer suchen"
          aria-label="Angebote durchsuchen"
          value={suche}
          onChange={(e) => { setSuche(e.target.value); setLimit(SEITE); }}
        />
        <label className="ads-filter">
          <input type="checkbox" checked={filter === "aenderung"} onChange={(e) => setFilter(e.target.checked ? "aenderung" : "alle")} /> nur Änderungen
        </label>
        {msg && <small className="tax-msg">{msg}</small>}
      </div>
      <div className="tax-scroll">
        <table className="tax-table ads-table">
          <thead>
            <tr>
              {th("name", "Karte")}
              {th("price", "Preis", true)}
              {th("stock", "Bestand", true)}
              {th("db", "DB vor Anz.", true)}
              {th("cap", "Obergrenze", true)}
              {th("rate", "Satz", true)}
              {th("action", "Vorschlag")}
              {th("newRate", "Neuer Satz", true)}
              {th("wirkung", "Wirkung €/30 T", true)}
              <th>Grund</th>
              {th("sold", "Verkäufe / Impr.", true)}
              <th>Satz von Hand</th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((r) => (
              <tr key={r.articleId}>
                <td title={r.itemId}>{r.name}</td>
                <td className="num">{fmt(r.price)} €</td>
                <td className="num">{r.stock}</td>
                <td className="num">{r.db === null ? "EK fehlt" : `${fmt(r.db)} €`}</td>
                <td className="num">{pct(r.cap)}</td>
                <td className="num" title={SOURCES[r.source] ?? r.source}>{pct(r.rate)}</td>
                <td><span className={`bst-pill ${r.action === "+1" ? "warn" : r.action === "-1" ? "good" : ""}`}>{r.action === "+1" || r.action === "-1" ? `${r.action === "+1" ? "+" : "−"}${fmt(Math.abs(r.newRate - r.rate), 0)} ${Math.abs(r.newRate - r.rate) >= 1.5 ? "Punkte" : "Punkt"}` : r.action === "warten" ? "warten" : "halten"}</span></td>
                <td className="num">{r.action === "+1" || r.action === "-1" ? pct(r.newRate) : "–"}</td>
                <td className="num" title="Satzänderung × Anzeigenumsatz des Angebots im neuesten Bericht, auf 30 Tage umgerechnet. Minus = weniger Gebühr.">{r.wirkung === null ? "–" : `${r.wirkung > 0 ? "+" : r.wirkung < 0 ? "−" : ""}${fmt(Math.abs(r.wirkung))} €`}</td>
                <td className="ads-reason">{r.reason}</td>
                <td className="num">{r.sold === null ? "–" : `${r.sold} / ${r.impressions ?? 0}`}</td>
                <td className="ads-hand">
                  <input
                    inputMode="decimal"
                    aria-label={`Satz für ${r.name}`}
                    placeholder="2 bis 20"
                    value={edit[r.articleId] ?? ""}
                    onChange={(e) => setEdit({ ...edit, [r.articleId]: e.target.value })}
                  />
                  <button
                    className="bst-btn"
                    disabled={busy || !(edit[r.articleId] ?? "").trim()}
                    onClick={() => post({ action: "hand", articleId: r.articleId, rate: (edit[r.articleId] ?? "").replace(",", ".") }, (d) => `Satz auf ${pct(Number(d.rate))} gesetzt.`).then(() => setEdit((e) => ({ ...e, [r.articleId]: "" })))}
                  >
                    Setzen
                  </button>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr><td colSpan={12} className="bst-sub">Keine Angebote in dieser Ansicht.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <p className="bst-sub">
          {limit} von {sorted.length} Angeboten gezeigt.{" "}
          <button type="button" className="bst-btn" onClick={() => setLimit(limit + SEITE)}>Mehr anzeigen</button>{" "}
          <button type="button" className="bst-btn" onClick={() => setLimit(sorted.length)}>Alle anzeigen</button>
        </p>
      )}
    </>
  );
}
