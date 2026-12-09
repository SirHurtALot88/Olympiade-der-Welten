"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { filterSortiere, START_FILTER, START_SORT, type MarktFilter, type MarktSort, type MarktZeile, type Richtung, type SortKey } from "@/lib/report/marktZeilen";
import { MarktZeileAnsicht } from "./MarktZeileAnsicht";
import { setzeErledigt, useVkUebernehmen } from "./useVkUebernehmen";

const KOEPFE: { key: SortKey; text: string; rechts?: boolean }[] = [
  { key: "name", text: "Karte" },
  { key: "stock", text: "Bestand", rechts: true },
  { key: "neu", text: "MW alt → neu", rechts: true },
  { key: "eur", text: "Diff", rechts: true },
  { key: "vk", text: "VK jetzt → Vorschlag", rechts: true },
];

/** Linke Spalte der Seite „Heute“: alle Marktwert-Änderungen von heute mit Filter, Sortierung, VK-Übernahme und der Gruppe „Erst prüfen“. */
export function MarktListe({ zeilen, anzahlGesamt }: { zeilen: MarktZeile[]; anzahlGesamt?: number }) {
  const router = useRouter();
  const [filter, setFilter] = useState<MarktFilter>(START_FILTER);
  const [sort, setSort] = useState<MarktSort>(START_SORT);
  const [haken, setHaken] = useState<Record<string, boolean>>({});
  const [hakenBusy, setHakenBusy] = useState<string | null>(null);
  const [hakenFehler, setHakenFehler] = useState(false);
  const vk = useVkUebernehmen();
  const { ok, pruefen } = useMemo(() => filterSortiere(zeilen, filter, sort), [zeilen, filter, sort]);
  const sichtbar = ok.length + pruefen.length;
  const vorschlaege = ok.filter((z) => z.vorschlag != null && vk.status[z.articleId]?.art !== "ok");

  function sortiere(key: SortKey) {
    setSort((s) => ({ key, ab: s.key === key ? !s.ab : true }));
  }
  async function hake(z: MarktZeile, v: boolean) {
    setHakenBusy(z.articleId);
    setHakenFehler(false);
    setHaken((h) => ({ ...h, [z.articleId]: v }));
    const gut = await setzeErledigt(z, v);
    if (!gut) {
      setHaken((h) => ({ ...h, [z.articleId]: !v }));
      setHakenFehler(true);
    } else router.refresh();
    setHakenBusy(null);
  }
  const zeile = (z: MarktZeile) => (
    <MarktZeileAnsicht key={z.articleId} z={z} haken={haken[z.articleId] ?? z.erledigt} onHaken={(v) => void hake(z, v)} hakenBusy={hakenBusy === z.articleId} status={vk.status[z.articleId]} onVk={(preis) => void vk.setze(z, preis)} />
  );
  const rich = (v: Richtung, text: string) => (
    <button type="button" className={filter.richtung === v ? "an" : undefined} onClick={() => setFilter((f) => ({ ...f, richtung: v }))}>{text}</button>
  );
  return (
    <section className="hx-card" id="markt">
      <div className="hx-kartenkopf">
        <h3 className="hx-h3">Marktwert bewegt</h3>
        <span className="hx-pill mkt">{sichtbar} von {anzahlGesamt ?? zeilen.length}</span>
        <div className="hx-rechts">
          <div className="hx-seg" role="group" aria-label="Richtung">{rich("alle", "Alle")}{rich("hoch", "▲ Steigend")}{rich("runter", "▼ Fallend")}</div>
          <label className="hx-schalter"><input type="checkbox" checked={filter.nurBestand} onChange={(e) => setFilter((f) => ({ ...f, nurBestand: e.target.checked }))} />nur mit Bestand</label>
          <label className="hx-schalter"><input type="checkbox" checked={filter.nurVorschlag} onChange={(e) => setFilter((f) => ({ ...f, nurVorschlag: e.target.checked }))} />nur mit VK-Vorschlag</label>
          <button type="button" className="hx-btn hx-acc" disabled={vorschlaege.length === 0} onClick={() => void vk.setzeAlle(vorschlaege)}>Alle {vorschlaege.length} Vorschläge übernehmen</button>
        </div>
      </div>
      <div className="hx-rowhead" role="row">
        <span /><span />
        {KOEPFE.slice(0, 2).map((k) => <Kopf key={k.key} k={k} sort={sort} onSort={sortiere} />)}
        <span className="hx-spark">14 Tage</span>
        {KOEPFE.slice(2).map((k) => <Kopf key={k.key} k={k} sort={sort} onSort={sortiere} />)}
        <span />
      </div>
      <div>
        {ok.map(zeile)}
        {sichtbar === 0 && <p className="hx-leer-liste">{zeilen.length === 0 ? "Heute hat sich bei keiner Karte der Marktwert um 10 % und 0,30 € oder mehr verändert." : "Keine Karte passt zum Filter."}</p>}
        {pruefen.length > 0 && (
          <>
            <div className="hx-gruppe">Erst prüfen · Änderung über ±80 %, oft eine falsche Zuordnung bei Cardmarket ({pruefen.length})</div>
            {pruefen.map(zeile)}
          </>
        )}
      </div>
      {vk.summe && <p className="hx-fuss" role="status">{vk.summe}</p>}
      {hakenFehler && <p className="hx-fuss hx-fehler">Nicht gespeichert, bitte noch einmal.</p>}
      <p className="hx-fuss">Sortiert nach der Änderung in Euro (nicht in Prozent), größte zuerst; ein Klick auf eine Spaltenüberschrift sortiert um. Diff % steht klein darunter, „Ø 30“ ist der Trend gegen den 30-Tage-Schnitt (die bisherige Meldeschwelle ab 25 %), „EK“ dein letzter Einkaufspreis als Vergleich. MW ist derselbe Marktwert wie im Artikel (Cardmarket-Trend und Ø 1/7/30 plus dein EK doppelt, ohne „ab“); MW alt ist der zuletzt festgehaltene Stand vor dem neuen. Abhaken = 7 Tage Ruhe. „VK setzen“ setzt den Preis sofort direkt bei eBay (mit − und + vorher anpassen); der Vorschlag bleibt in der Zielspanne, beim Senken auf deren obere ,99-Stufe. Änderungen ab ±80 % stehen unten unter „Erst prüfen“ und bekommen keinen VK-Vorschlag.</p>
    </section>
  );
}

function Kopf({ k, sort, onSort }: { k: { key: SortKey; text: string; rechts?: boolean }; sort: MarktSort; onSort: (k: SortKey) => void }) {
  const an = sort.key === k.key;
  return (
    <span role="columnheader" aria-sort={an ? (sort.ab ? "descending" : "ascending") : "none"} className={`${k.rechts ? "r " : ""}${an ? "sort" : ""}`} onClick={() => onSort(k.key)}>
      {k.text}{an ? (sort.ab ? " ▼" : " ▲") : ""}
    </span>
  );
}
