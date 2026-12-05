"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { korbTextliste, type Korb, type KorbPosition } from "@/lib/reorder/basket";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

type SortKey = "name" | "setCode" | "qty" | "ek" | "summe" | "grund" | "preis";
const VALUE: Record<SortKey, (p: KorbPosition) => string | number> = {
  name: (p) => p.name.toLowerCase(),
  setCode: (p) => p.setCode ?? "",
  qty: (p) => p.qty,
  ek: (p) => p.ek ?? -1,
  summe: (p) => p.summe,
  grund: (p) => p.grundText,
  preis: (p) => p.nachkaufPreis ?? -1,
};

/** Einkaufskorb: Kennzahlen, Entscheidung „Korb bestellen“, sortierbare Positionsliste, Liste kopieren, „bestellt“. */
export function EinkaufskorbPage({ korb }: { korb: Korb }) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "summe", dir: "desc" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const k = korb.kennzahlen;

  const rows = useMemo(() => {
    const f = VALUE[sort.key];
    const m = sort.dir === "asc" ? 1 : -1;
    return [...korb.positionen].sort((a, b) => {
      const x = f(a);
      const y = f(b);
      return (typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "de") : (x as number) - (y as number)) * m || a.name.localeCompare(b.name, "de");
    });
  }, [korb.positionen, sort]);

  const th = (key: SortKey, label: string, num = false) => (
    <th className={num ? "num" : undefined} aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="bst-sortbtn" onClick={() => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "setCode" || key === "grund" ? "asc" : "desc" }))}>
        {label}
        {sort.key === key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(korbTextliste(rows));
      setMsg(`${rows.length} ${rows.length === 1 ? "Zeile" : "Zeilen"} kopiert.`);
    } catch {
      setMsg("Kopieren hat nicht geklappt. Bitte die Liste von Hand markieren.");
    }
  }

  async function post(url: string, body: unknown): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
      else router.refresh();
      return r.ok;
    } catch {
      setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bst tax">
      <div className="bst-card">
        <div className="bst-row">
          <span className={`bst-pill ${korb.entscheidung.bestellen ? "good" : ""}`}>{korb.entscheidung.bestellen ? "Korb bestellen: ja" : "Korb bestellen: noch nicht"}</span>
          <span className="bst-sub">{korb.entscheidung.bestellen ? korb.entscheidung.grund : `(${korb.entscheidung.grund})`}</span>
        </div>
        <div className="bst-daysum" style={{ marginTop: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          <div>
            <span>Positionen</span>
            <b>{k.positionen}</b>
          </div>
          <div>
            <span>Stück</span>
            <b>{k.stueck}</b>
          </div>
          <div>
            <span>Summe zum letzten EK</span>
            <b>{eur(k.summe)}</b>
          </div>
          <div>
            <span>Porto einzeln / gebündelt</span>
            <b>
              {eur(k.portoEinzeln)} / {eur(k.portoGebuendelt)}
            </b>
          </div>
        </div>
        {k.ohneEk > 0 && (
          <p className="bst-sub" style={{ marginTop: 8 }}>
            {k.ohneEk} {k.ohneEk === 1 ? "Position hat" : "Positionen haben"} keinen bekannten Einkaufspreis und {k.ohneEk === 1 ? "zählt" : "zählen"} in der Summe 0 €.
          </p>
        )}
        <p className="bst-sub" style={{ marginTop: 8 }}>
          Porto geschätzt mit 1,15 € je Bestellung: gebündelt sparst du etwa {eur(k.portoErsparnis)} gegenüber Einzelbestellungen.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="bst-empty">Aktuell ist nichts zum Nachbestellen fällig.</div>
      ) : (
        <div className="bst-card">
          <div className="bst-row" style={{ marginBottom: 8 }}>
            <button type="button" className="bst-btn pri" onClick={() => void copy()}>
              Liste kopieren
            </button>
            <button
              type="button"
              className="bst-btn"
              disabled={busy}
              title="Setzt für alle Positionen „gerade nachbestellt“ mit der Menge. Der Hinweis „Nachbestellen“ ist dann aus, bis der Bestand steigt."
              onClick={() => {
                if (window.confirm(`Alle ${rows.length} Positionen als bestellt markieren?`)) void post("/api/einkauf-bestellt", { positionen: rows.map((p) => ({ id: p.id, qty: p.qty })) });
              }}
            >
              Bestellt
            </button>
            {msg && <span className="bst-sub">{msg}</span>}
          </div>
          <p className="bst-sub" style={{ marginBottom: 8 }}>
            In Cardmarket bei Wants → Liste einfügen; der Einkaufsassistent bündelt die Verkäufer.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table className="tax-table">
              <thead>
                <tr>
                  {th("name", "Karte")}
                  {th("setCode", "Setcode")}
                  {th("qty", "Menge", true)}
                  {th("ek", "Letzter EK", true)}
                  {th("summe", "Summe", true)}
                  {th("grund", "Grund")}
                  {th("preis", "Preis beim Nachkauf", true)}
                  <th>Cardmarket</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <a href={`/sortiment?artikel=${encodeURIComponent(p.id)}`}>{p.name}</a>
                    </td>
                    <td>{p.setCode ?? "–"}</td>
                    <td className="num">{p.qty}</td>
                    <td className="num">{p.ek !== null ? eur(p.ek) : "–"}</td>
                    <td className="num">{p.ek !== null ? eur(p.summe) : "–"}</td>
                    <td>
                      {p.grundText}
                      {p.renner && p.stock <= 0 && p.leerSeitTagen !== null ? ` · Renner, seit ${p.leerSeitTagen} ${p.leerSeitTagen === 1 ? "Tag" : "Tagen"} leer` : p.renner ? " · Renner" : ""}
                    </td>
                    <td className="num">{p.nachkaufPreis !== null ? eur(p.nachkaufPreis) : "–"}</td>
                    <td>
                      {p.cardmarketUrl ? (
                        <a href={p.cardmarketUrl} target="_blank" rel="noopener noreferrer">
                          Cardmarket ↗
                        </a>
                      ) : (
                        "–"
                      )}
                    </td>
                    <td>
                      <button type="button" className="bst-btn" disabled={busy} title="Stellt die Karte zurück (90 Tage), sie verschwindet aus dem Korb." onClick={() => void post(`/api/article-reorder/${encodeURIComponent(p.id)}`, { days: 90 })}>
                        Aus dem Korb
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
