"use client";

import { Erklaerung } from "@/components/shell/Erklaerung";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { LaufendeAenderung, RegelwerkStand } from "@/lib/ads/regelwerkLoad";
import type { Vorschlag } from "@/lib/ads/regelwerk";

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${nf(Math.abs(n), 2)} €`;
const rate = (n: number) => `${nf(n, 1)} %`;
const dmy = (k: string) => `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(0, 4)}`;

function useSort<K extends string>(first: K, firstAsc: boolean) {
  const [key, setKey] = useState<K>(first);
  const [asc, setAsc] = useState(firstAsc);
  const th = (k: K, label: string, num = false) => (
    <th className={num ? "num" : undefined} aria-sort={key === k ? (asc ? "ascending" : "descending") : undefined}>
      <button type="button" className="ads-sort" onClick={() => (key === k ? setAsc(!asc) : (setKey(k), setAsc(k === "name" || k === "grund"))) }>
        {label}
        {key === k ? (asc ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
  return { key, asc, th };
}

const order = <T,>(list: T[], value: (t: T) => number | string, asc: boolean) =>
  [...list].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const c = typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "de") : (x as number) - (y as number);
    return asc ? c : -c;
  });

type VKey = "name" | "anteil" | "rate" | "neu" | "schritt" | "aktion" | "grund";
const AKTION_RANG: Record<string, number> = { zurück: 0, senken: 1, anheben: 2, warten: 3, halten: 4 };
const AKTION_TXT: Record<string, string> = { zurück: "zurück", senken: "senken", anheben: "anheben", warten: "warten", halten: "halten" };

function vValue(v: Vorschlag, k: VKey): number | string {
  switch (k) {
    case "name": return v.name.toLowerCase();
    case "anteil": return v.organischerAnteil ?? -1;
    case "rate": return v.rate;
    case "neu": return v.neuerSatz;
    case "schritt": return v.schritt;
    case "aktion": return AKTION_RANG[v.aktion];
    case "grund": return v.grund.toLowerCase();
  }
}

type LKey = "name" | "tag" | "schritt" | "netto" | "ersparnis" | "verlust" | "status";
const lStatus = (l: LaufendeAenderung) => (l.zurueckGebucht ? 3 : l.bewertung ? (l.bewertung.entscheidung === "zurück" ? 2 : 1) : 0);
const lStatusTxt = (l: LaufendeAenderung): string => {
  if (l.zurueckGebucht) return "zurückgenommen";
  if (!l.bewertung) return `Bewertung ab KW ${l.bewertungAbKw}`;
  return l.bewertung.entscheidung === "zurück" ? "zurück vorgeschlagen" : l.bewertung.entscheidung === "weiter" ? "weiter (nächster Schritt)" : "halten";
};
function lValue(l: LaufendeAenderung, k: LKey): number | string {
  switch (k) {
    case "name": return l.name.toLowerCase();
    case "tag": return l.tag;
    case "schritt": return l.nach - l.von;
    case "netto": return l.bewertung?.netto ?? -Infinity;
    case "ersparnis": return l.bewertung?.ersparnis ?? -Infinity;
    case "verlust": return l.bewertung?.verlust ?? -Infinity;
    case "status": return lStatus(l);
  }
}

function Laufende({ list }: { list: LaufendeAenderung[] }) {
  const { key, asc, th } = useSort<LKey>("tag", false);
  const sorted = useMemo(() => order(list, (l) => lValue(l, key), asc), [list, key, asc]);
  if (list.length === 0) return <p className="bst-sub">Noch keine Änderung aus einer Runde. Die erste Bewertung steht 2 volle Wochen nach der ersten übernommenen Runde hier.</p>;
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr>
            {th("name", "Artikel")}
            {th("tag", "Runde")}
            {th("schritt", "Satz alt → neu", true)}
            {th("ersparnis", "Ersparnis €/Woche", true)}
            {th("verlust", "Verlust €/Woche", true)}
            {th("netto", "Netto €/Woche", true)}
            {th("status", "Stand")}
            <th>Begründung</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((l) => (
            <tr key={`${l.articleId}|${l.charge}`}>
              <td>{l.name}</td>
              <td>{dmy(l.tag)}</td>
              <td className="num"><span className={`bst-pill ${l.nach < l.von ? "good" : "warn"}`}>{rate(l.von)} → {rate(l.nach)}</span></td>
              <td className="num">{l.bewertung ? eur(l.bewertung.ersparnis) : "–"}</td>
              <td className="num">{l.bewertung ? eur(-l.bewertung.verlust) : "–"}</td>
              <td className="num"><b>{l.bewertung ? eur(l.bewertung.netto) : "–"}</b></td>
              <td>{lStatusTxt(l)}</td>
              <td className="ads-reason">{l.bewertung ? l.bewertung.grund : l.grund ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Wochenbericht „Regelwerk Traffic gegen Ersparnis“: Lage, laufende Änderungen mit Bewertung, Handlungsvorschläge der Runde und Bilanz. */
export function RegelwerkKarte({ stand }: { stand: RegelwerkStand }) {
  const router = useRouter();
  const { key, asc, th } = useSort<VKey>("aktion", true);
  const [nurAenderung, setNurAenderung] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [limit, setLimit] = useState(150);

  const liste = useMemo(() => stand.vorschlaege.filter((v) => !nurAenderung || ((v.aktion === "senken" || v.aktion === "anheben" || v.aktion === "zurück") && v.neuerSatz !== v.rate)), [stand.vorschlaege, nurAenderung]);
  const sorted = useMemo(() => order(liste, (v) => vValue(v, key), asc), [liste, key, asc]);

  async function uebernehmen() {
    if (!confirm(`Runde vom ${dmy(stand.rundenDatum)} mit ${stand.aenderungen} Änderungen übernehmen? Es wird nur der Satz in LEC gespeichert (zurücknehmbar), bei eBay ändert sich nichts.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ads/rates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "runde" }) });
      const d = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!r.ok) setMsg(String(d?.error ?? "Nicht gespeichert."));
      else {
        setMsg(`${d?.count} Sätze übernommen (${d?.batch}).`);
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  const b = stand.bilanz;
  const l = stand.lage;
  return (
    <>
      <section className="bst-card">
        <h3>Regelwerk „Traffic gegen Ersparnis“: Lage</h3>
        <ul className="wo-list">
          <li>
            <strong>Grundgröße der Einstufung: {stand.grundgroesse === "impressionen" ? "organische Impressions und Verkaufstempo" : "organischer Verkaufsanteil (alte Stufung, Rückweg)"}.</strong>
          </li>
          <li>
            {stand.vorschau
              ? `Vorschau: Die erste echte Runde ist am Montag, ${dmy(stand.ab)}; ${stand.heute >= stand.ab ? `die nächste am ${dmy(stand.rundenDatum)}` : "bis dahin wird nichts umgestellt"}.`
              : `Heute ist Rundentag (${dmy(stand.rundenDatum)}). ${stand.schonUebernommen ? "Die Runde ist schon übernommen." : `${stand.aenderungen} Änderungen sind übernahmebereit.`}`}
          </li>
          <li>
            {nf(l.artikel)} aktive Angebote mit Bestand: {nf(l.inSpanne)} in der Zielspanne, {nf(l.ueberSpanne)} darüber (Senken), {nf(l.unterSpanne)} darunter
            {l.schnittSatz !== null ? `; Ø Satz ${nf(l.schnittSatz, 1)} %` : ""}.
            {" "}Nach Stufe: {l.jeStufe.map((s) => `${s.anzahl}× ${s.label}`).join(", ")}.
            {" "}Davon im Zielband 4–6 %: {nf(l.jeStufe.find((s) => s.stufe === "selbstlaeufer")?.anzahl ?? 0)}, im Zielband 6–8 %: {nf(l.jeStufe.find((s) => s.stufe === "laeufer")?.anzahl ?? 0)}.
          </li>
          <li>
            {stand.bremse.aktiv
              ? `Gesamtbremse AKTIV: Das Tempo der Anzeigenverkäufe liegt bei ${stand.bremse.tempo === null ? "–" : nf(stand.bremse.tempo, 1)} Stück/Tag, unter 90 % der Basis (${nf(stand.bremse.basis, 1)}): keine Senkungen, außer wegen der Obergrenze.`
              : `Gesamtbremse aus: Tempo der Anzeigenverkäufe ${stand.bremse.tempo === null ? "noch unbekannt" : `${nf(stand.bremse.tempo, 1)} Stück/Tag`} (Basis ${nf(stand.bremse.basis, 1)}, Bremse unter ${nf(stand.bremse.basis * 0.9, 1)}).`}
          </li>
        </ul>
        <Erklaerung>
          {stand.grundgroesse === "impressionen"
            ? "Regeln: Zielspanne nach organischem Anteil der Impressions und Verkaufstempo (Renner mit hohem Tempo oder vielen organischen Impressions 4–6 %, „läuft“ 6–8 %, normal 8–10 %, kaum Verkauf und wenig Impressions 10–13 %, über 180 Tage ohne Verkauf bis 15 %), nie über 35 % des DB II vor Anzeigen, 2 bis 15 %. Achtung: Organische Impressions liegen nur für wenige Angebote vor (Stand 18.12.: 34 von 1.178) und sind die Differenz zweier eBay-Berichte, also unsicher; derzeit entscheidet praktisch das Verkaufstempo."
            : "Regeln: Zielspanne nach organischem Verkaufsanteil (≥ 50 % → 4–6 %, 25–50 % → 6–8 %, darunter 8–10 %, kaum Verkauf und wenig Impressions 10–13 %, über 180 Tage ohne Verkauf bis 15 %), nie über 35 % des DB II vor Anzeigen, 2 bis 15 %."}
          Nur montags in Runden, höchstens ein Schritt je 14 Tage, 1 bis 2 Punkte. Bewertung nach 2 vollen Wochen gegen die 2 Wochen davor, bereinigt um die unveränderten Artikel derselben Stufe.
        </Erklaerung>
      </section>

      <section className="bst-card">
        <h3>Laufende Änderungen: Stand der Bewertung</h3>
        <Laufende list={stand.laufende} />
        <Erklaerung>
          Ersparnis = (alter − neuer Satz) × Anzeigenumsatz je Woche. Verlust = fehlende Stück (bereinigt um die Vergleichsgruppe) × DB II je Stück; beim Anheben kehrt es sich um (Mehr-DB als negativer Verlust).
          Netto = Ersparnis − Verlust, € je Woche. Netto negativ oder Impressions &gt; 30 % und Stück &gt; 25 % gesunken: zurück, danach 60 Tage Sweetspot-Sperre.
        </Erklaerung>
      </section>

      <section className="bst-card">
        <h3>Handlungsvorschläge der Runde {dmy(stand.rundenDatum)}{stand.vorschau ? " (Vorschau)" : ""}</h3>
        <div className="ads-actions">
          <button
            className="bst-btn pri"
            disabled={busy || stand.vorschau || stand.schonUebernommen || stand.aenderungen === 0}
            title={stand.vorschau ? `Vorschau, erste Runde ${dmy(stand.ab)}` : stand.schonUebernommen ? "Diese Runde ist schon übernommen" : undefined}
            onClick={uebernehmen}
          >
            {stand.vorschau ? `Runde übernehmen (Vorschau, erste Runde ${dmy(stand.ab)})` : `Runde übernehmen (${stand.aenderungen})`}
          </button>
          <label className="ads-filter">
            <input type="checkbox" checked={nurAenderung} onChange={(e) => setNurAenderung(e.target.checked)} /> nur Änderungen
          </label>
          <a className="bst-btn" href="/api/ads/export">Export CSV (Seller Hub)</a>
          {msg && <small className="tax-msg">{msg}</small>}
        </div>
        <div className="tax-scroll">
          <table className="tax-table">
            <thead>
              <tr>
                {th("name", "Artikel")}
                {th("anteil", stand.grundgroesse === "impressionen" ? "Organ. Impressions" : "Organ. Verkaufsanteil", true)}
                {th("rate", "Satz jetzt", true)}
                {th("neu", "Vorschlag", true)}
                {th("aktion", "Aktion")}
                {th("grund", "Grund")}
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, limit).map((v) => (
                <tr key={v.articleId} title={`Zielspanne ${nf(v.ziel.min)}–${nf(v.ziel.max)} %, Obergrenze ${nf(v.obergrenze, 1)} %`}>
                  <td title={v.itemId}>{v.name}</td>
                  <td className="num">{v.organischerAnteil === null ? "–" : `${nf(v.organischerAnteil * 100)} %`}</td>
                  <td className="num">{rate(v.rate)}</td>
                  <td className="num">{v.neuerSatz !== v.rate ? <span className={`bst-pill ${v.neuerSatz < v.rate ? "good" : "warn"}`}>{rate(v.neuerSatz)}</span> : "–"}</td>
                  <td>{AKTION_TXT[v.aktion]}{v.schritt !== 0 ? ` (${v.schritt > 0 ? "+" : "−"}${nf(Math.abs(v.schritt), 0)})` : ""}</td>
                  <td className="ads-reason">{v.grund}</td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr><td colSpan={6} className="bst-sub">Keine Änderung vorgeschlagen.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {sorted.length > limit && (
          <p className="bst-sub">
            {limit} von {sorted.length} Vorschlägen gezeigt (übernommen wird immer die ganze Runde).{" "}
            <button type="button" className="bst-btn" onClick={() => setLimit(limit + 150)}>Mehr anzeigen</button>{" "}
            <button type="button" className="bst-btn" onClick={() => setLimit(sorted.length)}>Alle anzeigen</button>
          </p>
        )}
        <Erklaerung>Übernehmen speichert nur den Satz in LEC (eine Charge je Runde, zurücknehmbar auf der Anzeigen-Seite); bei eBay wird nichts geschrieben, die Sätze gehen weiter per CSV in den Seller Hub.</Erklaerung>
      </section>

      <section className="bst-card">
        <h3>Bilanz seit Start</h3>
        {b.bewertet === 0 ? (
          <p className="bst-sub">Noch keine bewertete Änderung. Die Bilanz zählt das Netto aller bewerteten Änderungen in € (gehaltene je Woche, dazu aufgelaufen seit der Änderung).</p>
        ) : (
          <ul className="wo-list">
            <li>
              {nf(b.bewertet)} Änderungen bewertet: {nf(b.gehalten)} gehalten, {nf(b.zurueck)} zurückgenommen.
            </li>
            <li>
              Laufende Wirkung der gehaltenen Änderungen: Ersparnis {eur(b.ersparnisWoche)} je Woche, Verlust {eur(-b.verlustWoche)} je Woche, <b>Netto {eur(b.nettoWoche)} je Woche</b>.
            </li>
            <li>
              Aufgelaufen seit Start: <b>{eur(b.aufgelaufen)}</b> (gehaltene Änderungen: Netto × Wochen seit der Änderung; zurückgenommene: Netto der 2 Testwochen).
            </li>
          </ul>
        )}
      </section>
    </>
  );
}
