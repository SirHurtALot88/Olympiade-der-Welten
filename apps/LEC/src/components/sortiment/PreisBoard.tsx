"use client";

import type { BoardSortKey } from "@/lib/dashboard/board";
import type { SortimentRow } from "@/lib/dashboard/viewModel";
import { LIFECYCLE_LABEL } from "@/lib/dashboard/lifecycle";
import { boardGap, boardVk, cleanTitle, ebayLinks, formatQty, lifetimeAvgVk, vkAbweichung, type VkTrend } from "@/lib/dashboard/board";
import { rowPriceStep } from "@/lib/dashboard/rowPriceStep";
import type { TaskKey } from "@/lib/dashboard/tasks";
import { CopyCode } from "./CopyCode";
import { rarityFromTitle } from "@/lib/market/rarity";
import { reportDaysOf, viewedButRarelyBought } from "@/lib/traffic/assess";
import { angebotIsTask } from "@/lib/traffic/angebotCheck";
import { formatEuroCents, formatPercent } from "@/lib/format";
import { auslistText } from "@/lib/dashboard/auslisten";

const LETZTER_VERKAUF_FMT = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Preis-Board: die Ansicht "Kompakt" des Sortiments. Eine Frage je Zeile — steht der VK dort,
 * wo er bei heutigem Marktwert stehen sollte (25 % bis 33 % Deckungsbeitrag)? Alles andere
 * (Verkaeufe, DB I-III, Klassen) liegt in der Ansicht "Alle Spalten".
 */

type Verdict = "zu_guenstig" | "im_korridor" | "zu_teuer";

const VERDICT: Record<Verdict, { label: string; cls: string; color: string }> = {
  zu_guenstig: { label: "↑ zu günstig", cls: "bd-v-low", color: "var(--warn)" },
  im_korridor: { label: "im Rahmen", cls: "bd-v-ok", color: "var(--good)" },
  zu_teuer: { label: "↓ zu teuer", cls: "bd-v-high", color: "var(--warn)" },
};

const eur = (v: number) => `${formatEuroCents(v)} €`;

/** Spanne als Balken: gruenes Band = 25–33 %, Punkt = dein VK, Raute = Marktwert (heutiger EK). */
export function PriceRange({ row }: { row: SortimentRow }) {
  const m = row.market;
  const vk = boardVk(row);
  if (!m || m.targetMin === null || m.targetOpt === null || !(vk > 0)) {
    return <span className="bd-none">{m?.range ? "Seltenheit nicht eindeutig" : "kein Marktwert"}</span>;
  }
  const points = [vk, m.targetMin, m.targetOpt, m.value ?? m.targetMin];
  const lo = Math.min(...points) * 0.88;
  const hi = Math.max(...points) * 1.06;
  const pos = (x: number) => `${Math.max(1, Math.min(99, ((x - lo) / (hi - lo)) * 100))}%`;
  const verdict: Verdict = m.rated ? m.status : "im_korridor";
  const rated = m.rated;
  return (
    <div
      className="bd-range"
      title={`${m.marginReachable ? "Zielspanne" : "Verkaufszone"} ${eur(m.targetMin)} – ${eur(m.targetOpt)} · dein VK ${eur(vk)}${m.value !== null ? ` · Marktwert ${eur(m.value)}` : ""}${
        m.capped ? " · Marktdeckel: teure Karten gehen selten über das 1,5-fache vom Marktwert" : ""
      }`}
    >
      <div className="bd-track">
        <div className="bd-band" style={{ left: pos(m.targetMin), width: `calc(${pos(m.targetOpt)} - ${pos(m.targetMin)})` }} />
        {m.value !== null && <div className="bd-mk" style={{ left: pos(m.value) }} />}
        <div className="bd-me" style={{ left: pos(vk), background: rated ? VERDICT[verdict].color : "var(--faint)" }} />
      </div>
      <div className="bd-rangelabel">
        <b>{m.targetMin === m.targetOpt ? eur(m.targetMin) : `${formatEuroCents(m.targetMin)} – ${eur(m.targetOpt)}`}</b>
        {m.capped && (
          <span className="bd-cap" title="Marktdeckel: teure Karten gehen selten über das 1,5-fache vom Marktwert. Die 25-%-Marge ist dort nicht immer erreichbar.">
            {m.marginReachable ? "Marktdeckel" : "Markt gibt keine 25 % her"}
          </span>
        )}
      </div>
    </div>
  );
}

/** Kleiner Link zum eBay-Angebot (oeffnet in neuem Tab); ohne Artikelnummer die Suche im eigenen Shop. */
export function EbayLink({ row }: { row: SortimentRow }) {
  const l = ebayLinks(row);
  return (
    <a
      className="bd-ebay"
      href={l.view ?? l.search}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={l.view ? "Angebot bei eBay öffnen" : "Im eigenen eBay-Shop suchen (Artikelnummer unbekannt)"}
    >
      eBay ↗
    </a>
  );
}

/** eBay-Traffic: nur die zwei Faelle mit Aufgabe bekommen eine Marke (der Text steht im Artikel). */
export function TrafficPill({ row }: { row: SortimentRow }) {
  const t = row.traffic;
  if (!t || !t.action || (t.kind !== "unsichtbar" && t.kind !== "angesehen")) return null;
  const color = t.kind === "unsichtbar" ? "var(--crit)" : "var(--warn)";
  return (
    <div className="bd-verdict" style={{ marginTop: 4 }}>
      <span className="bd-pill" title={t.text} style={{ color, borderColor: color }}>
        <i style={{ background: color }} />
        {t.kind === "unsichtbar" ? "0 Aufrufe" : `${t.views} Aufrufe, 0 Verkäufe`}
      </span>
    </div>
  );
}

export function VerdictBadge({ row }: { row: SortimentRow }) {
  const m = row.market;
  // Lange nicht verkauft: statt „zu günstig“ der Lebenszyklus (zu dem Preis kauft ihn niemand)
  if (row.lifecycle) {
    const l = LIFECYCLE_LABEL[row.lifecycle];
    const color = row.lifecycle === "auslisten" ? "var(--crit)" : "var(--warn)";
    return (
      <div className="bd-verdict">
        <span className="bd-pill" title={l.hint} style={{ color, borderColor: color }}>
          <i style={{ background: color }} />
          {l.label}
        </span>
      </div>
    );
  }
  if (!m || !m.rated) return <span className="bd-none">{m ? "ohne Urteil" : "—"}</span>;
  const v = VERDICT[m.status];
  const gap = boardGap(row);
  const step = rowPriceStep(row);
  return (
    <div className="bd-verdict">
      <span className={`bd-pill ${v.cls}`} title={m.provenByDemand && m.soldAt ? `${m.soldAt.qty} Verkäufe in ${m.soldAt.days} Tagen im Schnitt für ${eur(m.soldAt.avg)}: der Markt nimmt den Preis` : undefined}>
        <i />
        {m.provenByDemand ? "verkauft sich so" : v.label}
      </span>
      {gap && gap.target !== null && step && step.step.action !== "halten" && (
        <span className="bd-delta" title={step.step.reason}>
          {step.step.action === "+1" ? "↑" : "↓"} auf {eur(step.step.newPrice)}
        </span>
      )}
    </div>
  );
}

interface Props {
  rows: SortimentRow[];
  /** Nur im Doppelte-Filter gesetzt: zeigt eBay-Nummer und letzten Verkauf direkt in der Zeile. */
  dupGroups?: Map<string, string>;
  sortKey?: BoardSortKey;
  reversed?: boolean;
  onSort?: (key: BoardSortKey) => void;
  imageVersions: Record<string, string>;
  imageSrc: (articleId: string, version: string) => string;
  onPreview: (p: { src: string; x: number; y: number } | null) => void;
  onOpen: (articleId: string) => void;
  /** Aktiver Aufgaben-Reiter: ausser "alle" gibt es Auswahlkaesten und die Spalte "Aktion". */
  task?: TaskKey;
  selected?: ReadonlySet<string>;
  onToggleSelect?: (articleId: string) => void;
  onToggleAll?: (articleIds: string[], on: boolean) => void;
  /** Lokaler Stand der Vormerkung (nach dem Klick, bis die Seite neu geladen hat). */
  marked?: ReadonlyMap<string, boolean>;
  onMark?: (articleId: string, marked: boolean) => void;
  busyMark?: boolean;
}

/** Tage seit dem letzten Verkauf; null ohne Verkauf. */
export function daysSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 86_400_000));
}

const DEV_ARROW: Record<VkTrend, string> = { hoch: "▲", hoch_leicht: "↗", gleich: "≈", runter_leicht: "↘", runter: "▼" };

/** Farbstufe nach „Top x %“: 1 grün (bis 25), 2 neutral (bis 50), 3 gelb (bis 75), 4 orange (bis 90), 5 rot. */
export function trafficTier(top: number | null | undefined): 1 | 2 | 3 | 4 | 5 | 0 {
  if (top == null) return 0;
  return top <= 25 ? 1 : top <= 50 ? 2 : top <= 75 ? 3 : top <= 90 ? 4 : 5;
}

/**
 * Schwächster der vier Traffic-Werte (größtes „Top x %“) als Ampel für die Handy-Ansicht. Die Conversion zählt erst ab 10 Aufrufen.
 * rot = schwächster Wert schlechter als Top 75 %, gelb = bis Top 75 %, grün = alle bis Top 50 %.
 */
export function weakestTraffic(t: SortimentRow["traffic"]): { label: string; text: string; tone: "good" | "warn" | "crit"; top: number } | null {
  const r = t?.ranks;
  if (!t || !r) return null;
  const parts: { label: string; top: number | undefined }[] = [
    { label: "Impr.", top: r.impressions?.top },
    { label: "Aufrufe", top: r.views?.top },
    { label: "Klickrate", top: r.ctr?.top },
    { label: "Conv.", top: t.views >= 10 ? r.conv?.top : undefined },
  ];
  let worst: { label: string; top: number } | null = null;
  for (const p of parts) if (p.top != null && (!worst || p.top > worst.top)) worst = { label: p.label, top: p.top };
  if (!worst) return null;
  if (worst.top > 75) return { label: worst.label, text: `${worst.label} schwach`, tone: "crit", top: worst.top };
  if (worst.top > 50) return { label: worst.label, text: `${worst.label} mittel`, tone: "warn", top: worst.top };
  return { label: worst.label, text: "Traffic gut", tone: "good", top: worst.top };
}

const nf = new Intl.NumberFormat("de-DE");
/** "2026-12-02" -> "02.12." */
const deDay = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const pf = (n: number) => `${n.toFixed(n < 10 ? 2 : 1).replace(".", ",")} %`;

/**
 * Kompakte Traffic-Zelle (Chris, 02.12.2026: „die vier wichtigen Kennzahlen in Prozent reichen für eine Entscheidung“):
 * Impressions, Aufrufe, Klickrate und Conversion jeweils als „Top x %“ gegen alle anderen aktiven Artikel, nach Platz gefärbt.
 * Die echten Werte stehen im Hinweis beim Darüberfahren und im Artikel.
 */
function TrafficCell({ t }: { t: SortimentRow["traffic"] }) {
  if (!t) return <span className="bd-none">—</span>;
  if (t.stale) return <span className="bd-none" title={`Zahlen vom ${t.at.slice(8, 10)}.${t.at.slice(5, 7)}.${t.at.slice(0, 4)}: der Artikel steht nicht im aktuellen Bericht, deshalb kein Vergleich.`}>Stand {deDay(t.at)}</span>;
  const r = t.ranks;
  const part = (label: string, value: string, rank: { rank: number; of: number; top: number } | null | undefined) => (
    <span className={`bd-tr-n bd-tr-t${trafficTier(rank?.top)}`} title={rank ? `${label}: ${value} · Top ${rank.top} % (Platz ${rank.rank} von ${rank.of.toLocaleString("de-DE")} aktiven Artikeln)` : `${label}: ${value} (kein Vergleich)`}>
      {rank ? <>{rank.top}<i className="bd-pc"> %</i></> : "–"}
    </span>
  );
  const stars = t.stars;
  const weak = weakestTraffic(t);
  return (
    <span className="bd-trw">
    {/* Handy (bis 760 px, Kartenansicht): nur Ampel des schwächsten Werts statt vier Zahlen; die Zahlen stehen im Artikel */}
    {weak && <span className={`bd-trm bd-trm-${weak.tone}`}>{weak.text}</span>}
    <span className="bd-trc">
      {part("Impressions", nf.format(t.impressions), r?.impressions)}
      {part("Aufrufe", nf.format(t.views), r?.views)}
      {part("Klickrate", t.ctr != null ? pf(t.ctr) : "–", r?.ctr)}
      {part("Conversion", t.views >= 10 && t.conv != null ? pf(t.conv) : "– (unter 10 Aufrufen nicht aussagekräftig)", t.views >= 10 ? r?.conv : null)}
    </span>
    {stars ? (
      <span className="bd-stars" title={`Traffic-Sterne ${stars.value} von 5 (Punktzahl ${stars.score}): organische Klickrate Top ${r?.ctr?.top} % (40 %) und Conversion Top ${r?.conv?.top} % (60 %) gegen alle anderen aktiven Artikel`}>
        {"★".repeat(stars.value)}
        <i>{"★".repeat(5 - stars.value)}</i>
      </span>
    ) : null}
    </span>
  );
}

export function PreisBoard({ rows, dupGroups, sortKey, reversed, onSort, imageVersions, imageSrc, onPreview, onOpen, task = "alle", selected, onToggleSelect, onToggleAll, marked, onMark, busyMark }: Props) {
  const trafficDays = reportDaysOf(rows);
  const withTask = task !== "alle";
  // In den Aufgaben-Reitern ohne Preisfrage entfaellt der Marktwert, damit die Spalte "Aktion" Platz hat
  const showMarkt = task === "alle" || task === "preis";
  // Eigene Spalte "Letzter Verkauf" nur ohne Aufgaben-Reiter; dort bleibt es unter den Verkaeufen (Platz fuer "Aktion")
  const showLast = !withTask;
  const showAvg = !withTask;
  const allSelected = withTask && rows.length > 0 && rows.every((r) => selected?.has(r.articleId));
  const head = (key: BoardSortKey, label: React.ReactNode, cls?: string, title?: string) => (
    <th className={`${cls ?? ""}${onSort ? " bd-th-sort" : ""}`.trim()} title={title} onClick={onSort ? () => onSort(key) : undefined} aria-sort={sortKey === key ? (reversed ? "ascending" : "descending") : undefined}>
      {label}
      {sortKey === key && <span className="bd-sort-arrow">{reversed ? "▲" : "▼"}</span>}
    </th>
  );
  return (
    <div className="bd-wrap">
      <table className={withTask ? "bd bd-task" : "bd"}>
        <thead>
          <tr>
            {withTask && (
              <th className="bd-th-sel">
                <input type="checkbox" aria-label="Alle sichtbaren auswählen" checked={allSelected} onChange={(e) => onToggleAll?.(rows.map((r) => r.articleId), e.target.checked)} />
              </th>
            )}
            {head("name", "Artikel")}
            {head("bestand", "Bestand", "r", "Lagerbestand in Stück")}
            {head("verkaeufe", "Verkäufe", "r", "Verkaufte Stück in 365 Tagen (darunter 90 Tage), darunter wann zuletzt verkauft (grün bis 90 Tage, gelb bis 365, rot älter)")}
            {showLast && head("letzterVerkauf", "Letzter Verkauf", "r", "Datum des letzten Verkaufs (grün bis 90 Tage, gelb bis 365, rot älter). Nie verkauft: Mindestalter des eBay-Angebots")}
            {head("traffic", <>Traffic %<small className="bd-th-sub bd-trc"><span><b>Impr.</b><i>I</i></span><span><b>Aufr.</b><i>A</i></span><span><b>Klick</b><i>K</i></span><span><b>Conv.</b><i>C</i></span></small></>, "r bd-th-tr", `eBay-Traffic der letzten ${trafficDays} Tage (Zeitraum des Kampagnenberichts), je Kennzahl als Platz gegen alle anderen aktiven Artikel aus demselben Bericht: Impressions, Seitenaufrufe, Klickrate (Aufrufe je Impression; der Rang zählt die organische Klickrate ohne Anzeigen) und Conversion (Verkäufe je Aufruf). Top 10 % = unter den besten zehn Prozent, kleiner ist besser. Farbe: grün bis Top 25 %, neutral bis 50 %, gelb bis 75 %, orange bis 90 %, rot darüber. Die echten Werte stehen im Hinweis und im Artikel.`)}
            {head("vk", "Dein VK", "r")}
            {showAvg && head("avgvk", "Ø VK", "r", "Durchschnittlicher Verkaufspreis je Stück über die ganze Verkaufszeit des Artikels. Darunter: wie weit dein heutiger VK davon abweicht (grün = darüber, rot = darunter)")}
            {head("abweichung", "Zielspanne", undefined, "Sortiert nach der größten Abweichung deines VK von der Zielspanne")}
            {head("abweichung", "Urteil")}
            {showMarkt && head("marktwert", "Marktwert", "r")}
            {head("marge", "Marge", "r", "Deckungsbeitrags-Marge, die dein heutiger VK bringt, wenn du die Karte jetzt zum Marktwert nachkaufst")}
            {head("ek", "Ø EK", "r", "Durchschnittlicher Einkaufspreis je Stück laut Verkäufen (365 T)")}
            {withTask && <th className="bd-th-act">Aktion</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const m = row.market;
            const rarity = rarityFromTitle(row.nameRaw);
            const clean = cleanTitle(row.nameRaw);
            const v = imageVersions[row.articleId];
            return (
              <tr key={row.articleId} className={withTask && (marked?.get(row.articleId) ?? !!row.delistMarkedAt) && task === "auslisten" ? "bd-row-marked" : undefined} onClick={() => onOpen(row.articleId)}>
                {withTask && (
                  <td className="bd-c-sel" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label="Zeile auswählen" checked={selected?.has(row.articleId) ?? false} onChange={() => onToggleSelect?.(row.articleId)} />
                  </td>
                )}
                <td className="bd-c-art">
                  <div className="bd-art">
                    {v ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="bd-thumb"
                        src={imageSrc(row.articleId, v)}
                        alt=""
                        loading="lazy"
                        onMouseEnter={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          onPreview({ src: e.currentTarget.src, x: r.right + 12, y: Math.max(8, Math.min(r.top - 60, window.innerHeight - 390)) });
                        }}
                        onMouseLeave={() => onPreview(null)}
                      />
                    ) : (
                      <span className="bd-thumb bd-thumb-none" />
                    )}
                    <div className="bd-arttext">
                      <div className="bd-name" title={row.nameRaw}>
                        {clean.name || row.nameRaw}
                      </div>
                      <div className="bd-sub">
                        {row.setCode && <CopyCode setCode={row.setCode} />}
                        {rarity && <span className="bd-rar">{rarity}</span>}
                        {row.kartenart && <span className="bd-rar" title={row.ordner ?? undefined}>{row.kartenart}</span>}
                        {row.delistMarkedAt && <span className="bd-rar" style={{ color: "var(--crit)" }} title={`${auslistText(row.delistMarkedAt)}. Der Artikel bleibt in allen Auswertungen und über Suche und Filter „Zum Auslisten markiert“ auffindbar.`}>Auslisten vorgemerkt</span>}
                        {clean.pack > 1 && <span className="bd-rar bd-pack">{clean.pack}er-Pack</span>}
                        {clean.edition && <span className="bd-ed">{clean.edition}</span>}
                        {!row.active && <span className="bd-rar">ausgelaufen</span>}
                        {row.ebayEndedAt && <span className="bd-rar" title={`Seit ${row.ebayEndedAt.slice(0, 10)} nicht mehr im eBay-Shop`}>bei eBay beendet</span>}
                        {viewedButRarelyBought(row.traffic, row.active, row.stock) && (
                          <span className="bd-rar" style={{ color: "var(--warn)" }} title={`Viele Aufrufe (Top ${row.traffic?.ranks?.views?.top} %), aber eine schwache Conversion (Top ${row.traffic?.ranks?.conv?.top} %): der Preis oder das Foto ist wahrscheinlich zu hoch.`}>viel angesehen, kaum gekauft</span>
                        )}
                        {angebotIsTask(row.angebot) && row.angebot && (
                          <span className="bd-rar" style={{ color: "var(--warn)" }} title={`${row.angebot.reasons.map((x) => x.text).join(" ")}${row.angebot.title ? ` Titel: ${row.angebot.title.check.missing.length ? `es fehlt ${row.angebot.title.check.missingText}` : "alle Merkmale vorhanden"}, ${row.angebot.title.check.free} Zeichen frei.` : ""}`}>
                            Angebot prüfen: {row.angebot.reasons.map((x) => x.label).join(", ")}
                            {row.angebot.title && row.angebot.title.check.missing.length > 0 ? ` · es fehlt ${row.angebot.title.check.missingText}` : ""}
                          </span>
                        )}
                        {row.today?.atSale?.belowMin && <span className="bd-rar" style={{ color: "var(--crit)" }} title={`Bei Aktionspreis ${eur(row.today.atSale.price)}: Gewinn ${eur(row.today.atSale.profitPerUnit)}, Marge ${formatPercent(row.today.atSale.marginPct)} % (Grenze 25 %).`}>Aktion unter Mindestmarge</span>}
                        {dupGroups?.has(row.articleId) && (
                          <span className="bd-rar" title={row.nameRaw}>
                            Doppelt? · Bestand {row.stock} · eBay {row.ebayItemId ?? "–"} · {row.lastSoldAt ? `letzter Verkauf vor ${daysSince(row.lastSoldAt)} T` : "nie verkauft"}
                          </span>
                        )}
                        {row.codeName?.mismatch && (
                          <span
                            className="bd-rar bd-namewarn"
                            title={`Name und Set-Code passen nicht zusammen. Der Code ${row.setCode} gehört zu: ${row.codeName.de ?? row.codeName.en}${row.codeName.de && row.codeName.en ? ` (${row.codeName.en})` : ""}.${row.codeName.hint ? ` Zum Namen im Titel passt: ${row.codeName.hint}.` : ""} ${row.codeName.usedCode ? `Der Marktwert gilt für ${row.codeName.usedCode} (Name wird als richtig angenommen).` : "Ohne eindeutigen Code kein Marktwert."} Code in Billbee und bei eBay korrigieren.`}
                          >
                            Code ≠ Name
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td data-label="Bestand" className="r bd-num bd-c-stock">
                  {row.stock > 0 ? formatQty(row.stock) : <span className="bd-none">0</span>}
                  {row.reorderDue && (
                    <small
                      className="bd-reorder"
                      title={row.reorderReason === "mindestbestand" ? `Bestand ${row.stock} liegt auf oder unter dem Mindestbestand ${row.minStock} (aus Billbee)${row.reorderQty ? `, Soll ${row.desiredStock}: ${row.reorderQty} Stk fehlen` : ""}` : row.reorderReason === "ausverkauft" ? "Ausverkauft, der Artikel verkauft sich" : "Bestand reicht nur noch etwa 1,5 Monate"}
                    >
                      nachbestellen
                    </small>
                  )}
                </td>
                <td data-label="Verkäufe 365 T" className="r bd-num bd-c-sales" title="Verkäufe in 365 Tagen, darunter in 90 Tagen">
                  {formatQty(row.windows["365"]?.qty ?? 0)}
                  <small className="bd-sub90"> · 90 T: {formatQty(row.windows["90"]?.qty ?? 0)}</small>
                  {!showLast && (
                  <small className="bd-sub90" style={{ display: "block" }} title="Letzter Verkauf">
                      {(() => {
                        const d = daysSince(row.lastSoldAt);
                        if (d === null)
                          return row.listedDays != null ? (
                            <span className="bd-none" title="Nie verkauft. Mindestalter des eBay-Angebots, geschätzt aus der Artikelnummer: so lange ist er mindestens eingestellt.">
                              nie · ≥ {row.listedDays >= 365 ? `${(row.listedDays / 365).toFixed(1).replace(".", ",")} J` : `${row.listedDays} T`} online
                            </span>
                          ) : (
                            <span className="bd-none">—</span>
                          );
                        return <span style={{ color: d <= 90 ? "var(--good)" : d <= 365 ? "var(--warn)" : "var(--crit)" }}>{d === 0 ? "heute" : `vor ${d} Tagen`}</span>;
                      })()}
                    </small>
                  )}
                </td>
                {showLast && (
                  <td data-label="Letzter Verkauf" className="r bd-num bd-c-last" title="Datum des letzten Verkaufs">
                    {(() => {
                      const d = daysSince(row.lastSoldAt);
                      if (d === null)
                        return row.listedDays != null ? (
                          <span className="bd-none" title="Nie verkauft. Mindestalter des eBay-Angebots, geschätzt aus der Artikelnummer.">
                            nie · ≥ {row.listedDays >= 365 ? `${(row.listedDays / 365).toFixed(1).replace(".", ",")} J` : `${row.listedDays} T`} online
                          </span>
                        ) : (
                          <span className="bd-none">—</span>
                        );
                      const color = d <= 90 ? "var(--good)" : d <= 365 ? "var(--warn)" : "var(--crit)";
                      const date = LETZTER_VERKAUF_FMT.format(new Date(row.lastSoldAt as string));
                      return <span style={{ color }} title={`Letzter Verkauf am ${date}`}>{d === 0 ? "heute" : d === 1 ? "vor 1 Tag" : `vor ${d} Tagen`}</span>;
                    })()}
                  </td>
                )}
                <td data-label="Traffic" className="r bd-c-tr">
                  <TrafficCell t={row.traffic} />
                </td>
                <td data-label="Dein VK" className="r bd-vk bd-c-vk" title={row.listingVkSource === "ebay" ? "eBay-Shoppreis (Rückfall, wenn Billbee keinen VK hat)" : row.listingVkSource === "billbee" ? "Aus dem Billbee-Artikelstamm" : undefined}>
                  {boardVk(row) > 0 ? eur(boardVk(row)) : "—"}
                  {row.listingVkSource === "ebay" && <span className="vksrc" />}
                  <EbayLink row={row} />
                  {row.salePrice != null && boardVk(row) > 0 && (
                    <small style={{ display: "block", color: "var(--warn)" }} title={`Aktionspreis bei eBay laut Kampagnenbericht${row.salePriceAt ? ` vom ${deDay(row.salePriceAt)}` : ""}; der Normalpreis zählt für alle Berechnungen.`}>
                      Aktion {eur(row.salePrice)} · −{Math.round((1 - row.salePrice / boardVk(row)) * 100)} %
                      {row.salePriceAt && <i style={{ display: "block", fontStyle: "normal", opacity: 0.8 }}>laut Bericht vom {deDay(row.salePriceAt)}</i>}
                    </small>
                  )}
                  {(() => {
                    // Letzte Preisanpassung: nur wenn aufgezeichnet (Billbee- und eBay-Shop-Abgleich), farbig in Tagen
                    const d = daysSince(row.lastPriceChangeAt);
                    if (d === null) return null;
                    return (
                      <small className="bd-pchg" title="Letzte aufgezeichnete Preisänderung (grün bis 30 Tage, gelb bis 90, rot älter)" style={{ display: "block", color: d <= 30 ? "var(--good)" : d <= 90 ? "var(--warn)" : "var(--crit)" }}>
                        {d === 0 ? "Preis heute geändert" : `Preis vor ${d} T geändert`}
                      </small>
                    );
                  })()}
                </td>
                {showAvg && (
                  <td data-label="Ø VK" className="r bd-num bd-c-avg">
                    {(() => {
                      const avg = lifetimeAvgVk(row);
                      if (avg <= 0) return <span className="bd-none">—</span>;
                      const dev = vkAbweichung(boardVk(row), avg);
                      return (
                        <>
                          {eur(avg)}
                          {dev && (
                            <small className={`bd-dev bd-dev-${dev.trend}`} style={{ display: "block" }} title={`Dein heutiger VK liegt ${Math.abs(dev.pct).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % ${dev.pct >= 0 ? "über" : "unter"} dem Durchschnitt aller bisherigen Verkäufe`}>
                              {DEV_ARROW[dev.trend]} {dev.pct > 0 ? "+" : dev.pct < 0 ? "−" : ""}
                              {Math.abs(Math.round(dev.pct)).toLocaleString("de-DE")} %
                            </small>
                          )}
                        </>
                      );
                    })()}
                  </td>
                )}
                <td data-label="Zielspanne" className="bd-c-rec">
                  <PriceRange row={row} />
                </td>
                <td data-label="Urteil" className="bd-c-verdict">
                  <VerdictBadge row={row} />
                  <TrafficPill row={row} />
                </td>
{showMarkt && (                <td data-label="Marktwert" className="r bd-num bd-c-mk" title={m ? marketTitle(m) : undefined}>
                  {m?.value != null ? eur(m.value) : m?.range ? `${formatEuroCents(m.range.min)}–${formatEuroCents(m.range.max)} €` : <span className="bd-none">—</span>}
                </td>)}
                <td
                  data-label="Marge bei Nachkauf"
                  className="r bd-num bd-c-margin"
                  style={{ color: m?.margin != null && m.margin < 0 ? "var(--crit)" : undefined }}
                >
                  {m?.margin != null ? `${formatPercent(m.margin)} %` : <span className="bd-none">—</span>}
                </td>
                <td data-label="Ø EK" className="r bd-num bd-c-ek">
                  {row.ek > 0 ? eur(row.ek) : <span className="bd-none">—</span>}
                  {(() => {
                    // Wie aktuell ist der EK? Letzte EK-Aenderung (Billbee) oder letzter Einkauf, farbig in Tagen
                    const d = daysSince(row.lastEkAt);
                    if (d === null) return null;
                    return (
                      <small className="bd-pchg" title="Letzte EK-Änderung oder letzter Einkauf (grün bis 30 Tage = sehr aktuell, gelb bis 90, rot älter)" style={{ display: "block", color: d <= 30 ? "var(--good)" : d <= 90 ? "var(--warn)" : "var(--crit)" }}>
                        {d === 0 ? "EK heute" : `EK vor ${d} T`}
                      </small>
                    );
                  })()}
                  {!showAvg && (
                    <small className="bd-pchg" style={{ display: "block", color: "var(--muted)" }} title="Durchschnittlicher Verkaufspreis je Stück (365 T)">
                      Ø VK {row.avgVkRealized > 0 ? eur(row.avgVkRealized) : "—"}
                    </small>
                  )}
                </td>
                {withTask && (
                  <td data-label="Aktion" className="bd-c-act" onClick={(e) => e.stopPropagation()}>
                    {(() => {
                      const l = ebayLinks(row);
                      const isMarked = marked?.get(row.articleId) ?? !!row.delistMarkedAt;
                      return (
                        <>
                          {task === "auslisten" && onMark && (
                            <button type="button" className={`chip${isMarked ? " on" : ""}`} disabled={busyMark} onClick={() => onMark(row.articleId, !isMarked)} title={isMarked ? "Vormerkung zurücknehmen." : "Zum Auslisten vormerken: bleibt 30 Tage in der Übersicht, danach nur noch über Suche und Filter; in allen Auswertungen bleibt der Artikel. Bei eBay passiert nichts, dort beendest du das Angebot selbst."}>
                              {isMarked ? "Vorgemerkt · Rückgängig" : "Vormerken"}
                            </button>
                          )}
                          <a className="chip" href={l.revise ?? l.view ?? l.search} target="_blank" rel="noopener noreferrer" title={l.revise ? "Öffnet das Bearbeiten-Formular des Angebots bei eBay." : "Öffnet das Angebot bzw. die Suche im eBay-Shop."}>
                            eBay ↗
                          </a>
                        </>
                      );
                    })()}
                  </td>
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={(withTask ? 11 : 9) - (showMarkt ? 0 : 1)} className="bd-empty">
                Keine Artikel für diese Auswahl.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function marketTitle(m: NonNullable<SortimentRow["market"]>): string {
  if (m.range) return `${m.range.variants} Varianten im Set, die Seltenheit lässt sich nicht eindeutig zuordnen — Spanne statt Einzelwert`;
  if (m.how === "seltenheit") return "Mittelwert (Cardmarket-Trend, Ø 1/7/30 Tage, letzter EK) der Variante mit der Seltenheit aus deinem Titel";
  if (m.how === "einzige_variante") return "Mittelwert aus Cardmarket und deinem Ø EK (die Karte hat im Set nur eine Variante)";
  return "Mittelwert aus Cardmarket-Trend, Ø 1/7/30 Tage und deinem EK (doppelt)";
}
