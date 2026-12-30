"use client";

import { Erklaerung } from "@/components/shell/Erklaerung";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { filterSortiere, START_FILTER, START_SORT, type MarktFilter, type MarktSort, type MarktZeile, type Richtung, type SortKey } from "@/lib/report/marktZeilen";
import { MarktZeileAnsicht } from "./MarktZeileAnsicht";
import { NEU_LADEN_NACH_MS, setzeErledigt, useVkUebernehmen } from "./useVkUebernehmen";

/** So viele Zeilen zeigt die Liste zuerst; Sortierung und Filter wirken weiter auf alle. */
const ZEILEN_ZUERST = 40;

const KOEPFE: { key: SortKey; text: string; rechts?: boolean }[] = [
  { key: "name", text: "Karte" },
  { key: "stock", text: "Bestand", rechts: true },
  { key: "neu", text: "MW alt → neu", rechts: true },
  { key: "eur", text: "Diff", rechts: true },
  { key: "vk", text: "VK jetzt → Vorschlag", rechts: true },
];

/** Linke Spalte der Seite „Heute“: die Marktwert-Änderungen der letzten 14 Tage, je Karte eine Zeile, mit Filter, Sortierung, VK-Übernahme und der Gruppe „Erst prüfen“. */
export function MarktListe({ zeilen, abweichungen = [], anzahlGesamt }: { zeilen: MarktZeile[]; abweichungen?: MarktZeile[]; anzahlGesamt?: number }) {
  const router = useRouter();
  // Nach „Gecheckt“ erst neu laden, wenn eine Weile nichts mehr abgehakt wurde (Chris 30.12.2026: „müsste ZACK fertig sein“): die Zeile ist
  // sofort weg, das Neuladen von „Heute“ dauert dagegen gemessen 10 bis 18 s und lief bisher nach JEDEM Haken.
  const neuLaden = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (neuLaden.current) clearTimeout(neuLaden.current);
  }, []);
  const [filter, setFilter] = useState<MarktFilter>(START_FILTER);
  const [sort, setSort] = useState<MarktSort>(START_SORT);
  const [haken, setHaken] = useState<Record<string, boolean>>({});
  const [hakenBusy, setHakenBusy] = useState<string | null>(null);
  const [hakenFehler, setHakenFehler] = useState<string | null>(null);
  // Gecheckt in dieser Sitzung: sofort ausblenden (Chris 09.12.: „die sollen dann erstmal in der Liste ausgeblendet werden“), mit Rückgängig.
  const [weg, setWeg] = useState<MarktZeile[]>([]);
  const vk = useVkUebernehmen();
  // Lange Listen (Last-Test 29.12.2026: 338 Zeilen = 26.900 px) zeigen zuerst die größten Änderungen; nichts wird gelöscht oder ausgeblendet, „Alle anzeigen“ holt den Rest.
  const [alleZeigen, setAlleZeigen] = useState(false);
  const wegIds = useMemo(() => new Set(weg.map((z) => z.articleId)), [weg]);
  const { ok, pruefen } = useMemo(() => filterSortiere(zeilen.filter((z) => !wegIds.has(z.articleId)), filter, sort), [zeilen, filter, sort, wegIds]);
  // Preisprüfung (29.12.2026): VK weit von der VK-Formel; eigene Gruppe, nicht in „Alle Vorschläge übernehmen“ (große Preissprünge setzt Chris je Karte).
  const abwAlle = useMemo(() => abweichungen.filter((z) => !wegIds.has(z.articleId)), [abweichungen, wegIds]);
  const nurPreis = filter.richtung === "guenstig" || filter.richtung === "teuer";
  const abwFilter = filter.richtung === "guenstig" ? "zu_guenstig" : filter.richtung === "teuer" ? "zu_teuer" : null;
  // Sortierung wie die übrigen Zeilen; bei „Diff“ nach dem Abstand zur Formel.
  const abw = useMemo(() => filterSortiere(abwAlle.filter((z) => !abwFilter || z.abweichung === abwFilter), { richtung: "alle", nurBestand: filter.nurBestand, nurVorschlag: filter.nurVorschlag }, sort).ok, [abwAlle, abwFilter, filter.nurBestand, filter.nurVorschlag, sort]);
  const anzG = abwAlle.filter((z) => z.abweichung === "zu_guenstig").length;
  const anzT = abwAlle.filter((z) => z.abweichung === "zu_teuer").length;
  const sichtbar = (nurPreis ? 0 : ok.length + pruefen.length) + abw.length;
  const vorschlaege = ok.filter((z) => z.vorschlag != null && vk.status[z.articleId]?.art !== "ok");

  function sortiere(key: SortKey) {
    setSort((s) => ({ key, ab: s.key === key ? !s.ab : true }));
  }
  async function hake(z: MarktZeile, v: boolean) {
    setHakenBusy(z.articleId);
    setHakenFehler(null);
    setHaken((h) => ({ ...h, [z.articleId]: v }));
    if (v) setWeg((w) => [...w.filter((x) => x.articleId !== z.articleId), z]);
    else setWeg((w) => w.filter((x) => x.articleId !== z.articleId));
    const gut = await setzeErledigt(z, v);
    if (!gut) {
      setHaken((h) => ({ ...h, [z.articleId]: !v }));
      setWeg((w) => (v ? w.filter((x) => x.articleId !== z.articleId) : [...w, z]));
      setHakenFehler(`${z.name}: nicht gespeichert, bitte noch einmal.`);
    } else {
      if (neuLaden.current) clearTimeout(neuLaden.current);
      neuLaden.current = setTimeout(() => {
        neuLaden.current = null;
        router.refresh();
      }, NEU_LADEN_NACH_MS);
    }
    setHakenBusy(null);
  }
  const zeile = (z: MarktZeile) => (
    <MarktZeileAnsicht key={z.articleId} z={z} haken={haken[z.articleId] ?? z.erledigt} onHaken={(v) => void hake(z, v)} hakenBusy={hakenBusy === z.articleId} status={vk.status[z.articleId]} onVk={(preis) => void vk.setze(z, preis)} />
  );
  const rich = (v: Richtung, text: string) => (
    <button type="button" className={filter.richtung === v ? "an" : undefined} onClick={() => setFilter((f) => ({ ...f, richtung: v }))}>{text}</button>
  );
  // Leerer Zustand klein (Review 13.12.2026): ohne Bewegung eine Zeile statt Filterleiste und leerer Tabelle.
  if (zeilen.length === 0 && abweichungen.length === 0 && weg.length === 0) {
    return (
      <section className="hx-card hx-einzeiler" id="markt">
        <h3 className="hx-h3">Marktwert bewegt · 14 Tage</h3>
        <span className="hx-mute">Nichts offen: keine Karte mit Bestand hat sich um 10 % und 0,30 € oder mehr bewegt. Ein länger laufender Trend steht, falls vorhanden, unten bei „Weitere Hinweise“.</span>
      </section>
    );
  }
  return (
    <section className="hx-card" id="markt">
      <div className="hx-kartenkopf">
        <h3 className="hx-h3">Marktwert bewegt · 14 Tage</h3>
        <span className="hx-pill mkt">{sichtbar} von {anzahlGesamt ?? zeilen.length + abweichungen.length}</span>
        <div className="hx-rechts">
          <div className="hx-seg" role="group" aria-label="Richtung">{rich("alle", "Alle")}{rich("hoch", "▲ Steigend")}{rich("runter", "▼ Fallend")}{rich("guenstig", `Zu günstig (${anzG})`)}{rich("teuer", `Zu teuer (${anzT})`)}</div>
          <label className="hx-schalter"><input type="checkbox" checked={filter.nurBestand} onChange={(e) => setFilter((f) => ({ ...f, nurBestand: e.target.checked }))} />nur mit Bestand</label>
          <label className="hx-schalter"><input type="checkbox" checked={filter.nurVorschlag} onChange={(e) => setFilter((f) => ({ ...f, nurVorschlag: e.target.checked }))} />nur mit VK-Vorschlag</label>
          <button type="button" className="hx-btn hx-acc" disabled={vorschlaege.length === 0} onClick={() => void vk.setzeAlle(vorschlaege)}>Alle {vorschlaege.length} Vorschläge übernehmen</button>
        </div>
      </div>
      {!nurPreis && abwAlle.length > 0 && (
        <p className="hx-fuss" role="note">Preisprüfung: {anzG} zu günstig, {anzT} überteuert ohne Verkauf (weit von der VK-Formel). <button type="button" className="hx-gecheckt" onClick={() => setFilter((f) => ({ ...f, richtung: "guenstig" }))}>Zu günstig zeigen</button> <button type="button" className="hx-gecheckt" onClick={() => setFilter((f) => ({ ...f, richtung: "teuer" }))}>Zu teuer zeigen</button></p>
      )}
      <div className="hx-rowhead" role="row">
        <span /><span />
        {KOEPFE.slice(0, 2).map((k) => <Kopf key={k.key} k={k} sort={sort} onSort={sortiere} />)}
        <span className="hx-spark">14 Tage</span>
        {KOEPFE.slice(2).map((k) => <Kopf key={k.key} k={k} sort={sort} onSort={sortiere} />)}
        <span />
      </div>
      {(weg.length > 0 || hakenFehler) && (
        <div className="hx-weg" role="status">
          {hakenFehler && <span className="hx-fehler">{hakenFehler}</span>}
          {weg.length > 0 && (
            <>
              <span>✓ {weg.length === 1 ? `${weg[0].name} gecheckt und ausgeblendet` : `${weg.length} Karten gecheckt und ausgeblendet`}</span>
              <button type="button" className="hx-gecheckt" disabled={hakenBusy !== null} onClick={() => void hake(weg[weg.length - 1], false)}>Rückgängig{weg.length > 1 ? " (letzte)" : ""}</button>
            </>
          )}
        </div>
      )}
      <div>
        {!nurPreis && (alleZeigen ? ok : ok.slice(0, ZEILEN_ZUERST)).map(zeile)}
        {!nurPreis && !alleZeigen && ok.length > ZEILEN_ZUERST && (
          <button type="button" className="hx-btn" style={{ margin: "10px 0" }} onClick={() => setAlleZeigen(true)}>Alle {ok.length} Zeilen anzeigen (zuerst die {ZEILEN_ZUERST} größten Änderungen)</button>
        )}
        {sichtbar === 0 && <p className="hx-leer-liste">{zeilen.length === 0 ? "In den letzten 14 Tagen hat sich bei keiner offenen Karte der Marktwert um 10 % und 0,30 € oder mehr verändert." : "Keine Karte passt zum Filter."}</p>}
        {abw.length > 0 && (
          <>
            <div className="hx-gruppe">Preis weit von der VK-Formel · {abwFilter === "zu_guenstig" ? "zu günstig" : abwFilter === "zu_teuer" ? "überteuert ohne Verkauf" : "zu günstig oder überteuert ohne Verkauf"} ({abw.length})</div>
            {abw.map(zeile)}
          </>
        )}
        {!nurPreis && pruefen.length > 0 && (
          <>
            <div className="hx-gruppe">Erst prüfen · Änderung über ±80 %, oft eine falsche Zuordnung bei Cardmarket ({pruefen.length})</div>
            {pruefen.map(zeile)}
          </>
        )}
      </div>
      {vk.summe && <p className="hx-fuss" role="status">{vk.summe}</p>}
      {hakenFehler && <p className="hx-fuss hx-fehler" role="alert">{hakenFehler}</p>}
      <Erklaerung>Je Karte eine Zeile über die letzten 14 Tage: MW alt ist der Stand vor 14 Tagen (bzw. vom Tag, an dem du die Karte zuletzt abgehakt oder ihren VK gesetzt hast), MW neu der jüngste Stand. Abhaken = gecheckt: die Karte verschwindet und kommt erst wieder, wenn sich der Marktwert danach erneut um 10 % und 0,30 € bewegt; „VK setzen“ hakt mit ab. Sortiert nach der Änderung in Euro, ein Klick auf eine Spaltenüberschrift sortiert um. „Ø 30“ ist der Trend gegen den 30-Tage-Schnitt, „EK“ dein letzter Einkaufspreis als Vergleich. MW ist derselbe Marktwert wie im Artikel (Cardmarket-Trend und Ø 1/7/30 plus dein EK doppelt, ohne „ab“). „VK setzen“ setzt den Preis sofort bei eBay (mit − und + vorher anpassen); der Vorschlag bleibt in der Zielspanne, beim Senken auf deren obere ,99-Stufe. Darunter steht die Gruppe „Preis weit von der VK-Formel“: Karten mit Bestand, deren VK mindestens 25 % und 2 € von der Empfehlung abweicht (zu günstig) bzw. mehr als 25 % darüber liegt und seit 90 Tagen nicht verkauft wurde (überteuert); Artikel in laufenden Versuchen (Ladenhüter-Werbung, Sichtbarkeitstest, frische Handsätze ab 15 %) fehlen bewusst. Diese Karten bewegen sich nicht über den Marktwert und stehen deshalb nicht im „Alle übernehmen“. Änderungen ab ±80 % stehen unten unter „Erst prüfen“ und bekommen keinen VK-Vorschlag.</Erklaerung>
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
