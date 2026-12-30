"use client";

import { reorderVerdict } from "@/lib/dashboard/reorderVerdict";
import { tageSeitVerkaufVonZeile } from "@/lib/dashboard/ladenhueter";
import { SchwundBlock, type KennzahlenData, type LossRow } from "./ArtikelKennzahlen";
import { SORTIMENT_LABEL } from "@/lib/dashboard/lifecycle";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ArtikelVerlauf } from "@/lib/ads/vergleichLoad";
import { useRouter } from "next/navigation";
import type { SortimentRow } from "@/lib/dashboard/viewModel";
import { classifyStockLog } from "@/lib/dashboard/stockMoves";
import { boardVk, cardmarketDirektLink, cardmarketHint, cardmarketLink, cleanTitle, ebayLinks } from "@/lib/dashboard/board";
import { CopyCode } from "./CopyCode";
import { EbayPreisSetzen } from "./EbayPreisSetzen";
import { AnzeigenSatzRegler } from "./AnzeigenSatzRegler";
import { PrivatGekauftSchalter } from "./PrivatGekauftSchalter";
import { NachkaufHinweis } from "@/components/orders/NachkaufHinweis";
import { rowPriceStep } from "@/lib/dashboard/rowPriceStep";
import { stepLine } from "@/lib/pricing/priceStep";
import { rarityFromTitle } from "@/lib/market/rarity";
import { conditionOf } from "@/lib/market/condition";
import { formatEuroCents, formatPercent } from "@/lib/format";
import { angebotIsTask, seitPruefungText } from "@/lib/traffic/angebotCheck";
import { salesPattern, type PriceEffect } from "@/lib/dashboard/kennzahlen";
import { auslistText } from "@/lib/dashboard/auslisten";

/** Detail-Fenster zu einem Artikel: Preise, Verkaeufe, Einkauf, Bestand. Rein lesend. */

interface Detail {
  /** Anzeigen-Verlauf Woche für Woche (null: nie getrackt). */
  adsVerlauf?: ArtikelVerlauf | null;
  /** Aktueller Anzeigensatz in % (neuester Eintrag, sonst Startsatz) für den Regler. */
  adSatz?: number;
  billbeeId?: string | null;
  cardmarketPfad?: string | null;
  kennzahlen: KennzahlenData | null;
  losses: LossRow[];
  lossCost: number;
  purchases: { id: string; date: string; qty: number; unitEk: number; buyShipping: number; source: string }[];
  sales: { soldAt: string; qty: number; unitPrice: number }[];
  /** Positionen der Billbee-Bestellungen dieses Artikels (erklären Bestandsabgänge als Verkauf). */
  orderSales?: { soldAt: string; qty: number; ref: string }[];
  reports: { from: string; to: string; qtySold: number; revenue: number; avgPrice: number }[];
  priceLog: { at: string; before: number; after: number }[];
  stockLog: { at: string; before: number; after: number; ek?: number | null }[];
  ekLog: { at: string; before: number; after: number }[];
  market: { avg1: number | null; avg7: number | null; avg30: number | null; trend: number | null; low: number | null; fetchedAt: string } | null;
}

const eur = (v: number | null | undefined) => (v == null ? "—" : `${formatEuroCents(v)} €`);
const DAY_FMT = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
const day = (iso: string) => DAY_FMT.format(new Date(iso));
const DM_FMT = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });
const dm = (iso: string) => DM_FMT.format(new Date(iso));
const de1 = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const WINDOWS = [
  { key: "30", label: "30 T" },
  { key: "90", label: "90 T" },
  { key: "365", label: "365 T" },
  { key: "all", label: "Gesamt" },
] as const;
const PRICE_VERDICT: Record<PriceEffect["verdict"], string> = { schneller: "seitdem schneller", langsamer: "seitdem langsamer", unveraendert: "ohne Wirkung", zu_wenig_daten: "zu wenig Daten" };
const MOVE_KIND = { zugang: "Zugang", abgang: "Abgang ungeklärt", abgleich: "Abgleich", einkauf: "Einkauf", verkauf: "Verkauf", ekAenderung: "EK-Änderung" } as const;

export function ArtikelDetail({ row: zeile, imageSrc, onClose, onRefresh }: { row: SortimentRow; imageSrc: string | null; onClose: () => void; /** Außerhalb des Sortiments (Heute): Zeile nach einer Änderung neu laden. */ onRefresh?: () => void }) {
  // Die Liste schickt Plätze (`ranks`) und die Heute-Rechnung (`today.heute`) nicht mit (nur hier gebraucht, spart ~10 % Seitengröße):
  // sie kommen beim Öffnen aus /api/sortiment-row nach. Fehlt der Nachtrag, zeigt der Drawer sie einfach nicht.
  const [nachtrag, setNachtrag] = useState<{ id: string; ranks?: SortimentRow["ranks"]; heute?: NonNullable<SortimentRow["today"]>["heute"] } | null>(null);
  const row = useMemo<SortimentRow>(() => {
    if (!nachtrag || nachtrag.id !== zeile.articleId) return zeile;
    return { ...zeile, ranks: zeile.ranks ?? nachtrag.ranks, today: zeile.today ? { ...zeile.today, heute: zeile.today.heute ?? nachtrag.heute } : zeile.today };
  }, [zeile, nachtrag]);
  useEffect(() => {
    let alive = true;
    if (zeile.ranks) return;
    fetch(`/api/sortiment-row/${encodeURIComponent(zeile.articleId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { row: SortimentRow }) => alive && setNachtrag({ id: zeile.articleId, ranks: d.row.ranks, heute: d.row.today?.heute }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [zeile.articleId, zeile.ranks]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const refresh = () => {
    router.refresh();
    onRefresh?.();
  };

  const [snoozeDays, setSnoozeDays] = useState(90);
  async function setSnooze(days: number | null) {
    setBusy(true);
    try {
      const r = await fetch(`/api/article-reorder/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ days }),
      });
      if (r.ok) {
        refresh();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  const [reorderQty, setReorderQty] = useState(3);
  const [reorderEk, setReorderEk] = useState("");
  /** EK-Eingabe ("2,50" oder "2.5") als Zahl; leer oder ungültig = kein EK. */
  function ekZahl(v: string): number | null {
    const n = Number(v.trim().replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  async function setReordered(reordered: boolean) {
    setBusy(true);
    try {
      const r = await fetch(`/api/article-reordered/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reordered, qty: reordered ? reorderQty : null, ek: reordered && ekZahl(reorderEk) !== null ? ekZahl(reorderEk) : null }),
      });
      if (r.ok) {
        refresh();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  const nachbestelltAktion = (
    <div className="bd-dec-act">
      <button type="button" className="chip" disabled={busy} onClick={() => void setReordered(true)} title="Du hast gerade nachbestellt: der Hinweis „Nachbestellen“ verschwindet, bis der Bestand steigt. Mit EK: der Zugang wird mit diesem Einkaufspreis bewertet, solange Billbee den EK nicht selbst ändert.">
        Gerade nachbestellt
      </button>
      <select value={reorderQty} onChange={(e) => setReorderQty(Number(e.target.value))} aria-label="Menge nachbestellt">
        {[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => (
          <option key={n} value={n}>
            {n} Stk
          </option>
        ))}
      </select>
      <input type="text" inputMode="decimal" className="chip" style={{ width: "6.5em" }} placeholder="EK je Stk €" value={reorderEk} onChange={(e) => setReorderEk(e.target.value)} aria-label="Neuer Einkaufspreis je Stück" />
    </div>
  );

  const [ovInput, setOvInput] = useState("");
  const [ovOpen, setOvOpen] = useState(false);
  const [ovMeldung, setOvMeldung] = useState<string | null>(null);
  async function saveOverride(value: number | null) {
    setBusy(true);
    try {
      const r = await fetch(`/api/article-market-override/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (r.ok) {
        setOvOpen(false);
        setOvInput("");
        setOvMeldung(value == null ? "Marktwert von Hand zurückgenommen, es zählt wieder der automatisch abgeglichene Marktwert." : `Marktwert von Hand gesetzt: ${eur(value)} (90 Tage).`);
        refresh();
      } else {
        const b = (await r.json().catch(() => ({}))) as { error?: string };
        setOvMeldung(`Nicht gespeichert: ${b.error ?? `Fehler ${r.status}`}`);
      }
    } catch {
      setOvMeldung("Nicht gespeichert: keine Verbindung zum Server.");
    } finally {
      setBusy(false);
    }
  }

  async function setDelist(marked: boolean) {
    setBusy(true);
    try {
      const r = await fetch(`/api/article-delist/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ marked }),
      });
      if (r.ok) {
        refresh();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  /** Angebots-Check abhaken (mit den Zahlen von jetzt) oder zurücknehmen. */
  async function setAngebotErledigt(done: boolean) {
    setBusy(true);
    try {
      const t = row.traffic;
      const r = await fetch(`/api/angebot-erledigt/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ done, views: t?.views ?? 0, impressions: t?.impressions ?? 0, sold: t?.sold ?? 0, reportAt: t?.at ?? "" }),
      });
      if (r.ok) refresh();
    } finally {
      setBusy(false);
    }
  }

  async function setHidden(hidden: boolean) {
    setBusy(true);
    try {
      const r = await fetch(`/api/article-hide/${encodeURIComponent(row.articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hidden }),
      });
      if (r.ok) {
        refresh();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  const reloadDetail = () => {
    fetch(`/api/article-detail/${encodeURIComponent(row.articleId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Detail) => setDetail(d))
      .catch(() => undefined);
  };

  useEffect(() => {
    let alive = true;
    setDetail(null);
    setFailed(false);
    fetch(`/api/article-detail/${encodeURIComponent(row.articleId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Detail) => alive && setDetail(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [row.articleId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);


  const m = row.market;
  const cmPack = cleanTitle(row.nameRaw).pack;
  const cmLink = detail?.cardmarketPfad ? cardmarketDirektLink(row, detail.cardmarketPfad, cmPack) : cardmarketLink(row, cmPack);
  const clean = cleanTitle(row.nameRaw);
  const rarity = rarityFromTitle(row.nameRaw);
  const vk = boardVk(row);
  const k = detail?.kennzahlen ?? null;
  const sales = detail?.sales ?? [];
  const mk = detail?.market ?? null;
  const lastSale = sales[0] ?? null;
  const lastSaleDays = lastSale ? Math.max(0, Math.floor((Date.now() - new Date(lastSale.soldAt).getTime()) / 86_400_000)) : null;
  const w30 = row.windows["30"]?.qty ?? 0;
  const w90 = row.windows["90"]?.qty ?? 0;
  const prev60 = w90 - w30;
  const trend: { label: string; tone: Tone } | null =
    w90 < 3 ? null : w30 / 30 > (prev60 / 60) * 1.25 ? { label: "↑ steigen", tone: "good" } : w30 / 30 < (prev60 / 60) * 0.75 ? { label: "↓ lassen nach", tone: "warn" } : { label: "→ stabil", tone: undefined };
  const marketDir = mk && mk.avg7 != null && mk.avg30 != null && mk.avg30 > 0 ? (mk.avg7 > mk.avg30 * 1.05 ? { label: "↑ steigt", tone: "good" as Tone } : mk.avg7 < mk.avg30 * 0.95 ? { label: "↓ fällt", tone: "warn" as Tone } : { label: "→ stabil", tone: undefined }) : null;
  const noSale90 = row.stock > 0 && w90 === 0;
  // Lagermenge steht in der Lager-Kachel immer mit da, nicht nur die Nachbestellmenge (Chris, 07.12.).
  const bestandZeile = `Bestand ${row.stock} Stk${row.stock > 0 && row.stockMonthsCover ? ` · reicht ${de1(row.stockMonthsCover)} Monate` : ""}`;
  const pattern = salesPattern(sales);

  // Lagerbewegungen: Zugänge, Einkäufe, Verkäufe (Bestandsabgang mit passendem Verkauf oder passender Bestellung, 3 Tage davor bis 1 Tag danach)
  // und nur der Rest als ungeklärter Abgang. Neueste oben, damit der aktuelle Bestand zuerst steht (Chris, 01.12.2026).
  type Move = { at: string; kind: (typeof MOVE_KIND)[keyof typeof MOVE_KIND]; delta: number; note: string; tip: string; ek?: string };
  const moves: Move[] = detail
    ? (() => {
        const stock = classifyStockLog(detail.stockLog, [...detail.sales, ...(detail.orderSales ?? [])], row.stock).map((m): Move => {
          const note = `${m.before} → ${m.after}`;
          if (m.kind === "abgleich") return { at: m.at, kind: MOVE_KIND.abgleich, delta: 0, note, tip: "Billbee-Abgleich ohne Mengenänderung." };
          if (m.kind === "zugang") return { at: m.at, kind: MOVE_KIND.zugang, delta: m.delta, note, ek: m.ek != null && m.ek > 0 ? eur(m.ek) : undefined, tip: `Bestand laut Billbee gestiegen (Einkauf oder Korrektur)${row.currentEk != null ? `, ca. ${eur(m.delta * row.currentEk)} zum aktuellen EK` : ""}.` };
          if (m.kind === "verkauf") return { at: m.at, kind: MOVE_KIND.verkauf, delta: m.delta, note, tip: "Bestand laut Billbee gesunken, dazu gibt es einen Verkauf oder eine Bestellung (3 Tage davor bis 1 Tag danach)." };
          return { at: m.at, kind: MOVE_KIND.abgang, delta: m.delta, note, tip: "Bestand laut Billbee gesunken, ohne passenden Verkauf (3 Tage davor bis 1 Tag danach)." };
        });
        // Ein erkannter Einkauf ist derselbe Vorgang wie der Zugang am selben Tag mit derselben Menge: eine Zeile statt zwei (Chris, 02.12.2026).
        const extra: Move[] = [];
        for (const p of detail.purchases) {
          const z = stock.find((m) => m.kind === MOVE_KIND.zugang && m.at.slice(0, 10) === p.date.slice(0, 10) && m.delta === p.qty);
          if (z) Object.assign(z, { kind: MOVE_KIND.einkauf, note: `${z.note} · ${p.source}`, ek: eur(p.unitEk), tip: "Bestand laut Billbee gestiegen, als Einkauf erkannt: EK je Stück und Quelle." });
          else extra.push({ at: p.date, kind: MOVE_KIND.einkauf, delta: p.qty, note: p.source, ek: eur(p.unitEk), tip: "Importierter Einkauf: EK je Stück und Quelle." });
        }
        // EK-Änderungen (Billbee-Stamm) mit in die Zeitleiste: so steht die ganze Entwicklung des Einkaufspreises in einer Liste (Chris, 20.12.2026).
        for (const c of detail.ekLog) extra.push({ at: c.at, kind: MOVE_KIND.ekAenderung, delta: 0, note: "", ek: `${eur(c.before)} → ${eur(c.after)}`, tip: "Einkaufspreis im Billbee-Stamm geändert." });
        return [...extra, ...stock]
          .sort((a, b) => b.at.localeCompare(a.at))
          .slice(0, 40);
      })()
    : [];
  const bought = detail?.purchases.reduce((s, p) => s + p.qty, 0) ?? 0;
  const boughtCost = detail?.purchases.reduce((s, p) => s + p.qty * p.unitEk, 0) ?? 0;

  // Letzte Preisaenderung grob (60 Tage davor gegen die Tage danach): nur fuer den Hover der Zeile "Preis"
  const lastChange = detail?.priceLog[0] ?? null;
  const chg =
    lastChange && detail
      ? (() => {
          const t0 = new Date(lastChange.at).getTime();
          const daysSince = Math.max(1, (Date.now() - t0) / 86_400_000);
          const before = detail.sales.filter((x) => { const t = new Date(x.soldAt).getTime(); return t < t0 && t >= t0 - 60 * 86_400_000; }).reduce((s, x) => s + x.qty, 0);
          const after = detail.sales.filter((x) => new Date(x.soldAt).getTime() >= t0).reduce((s, x) => s + x.qty, 0);
          return daysSince >= 7 ? { before: (before / 60) * 30, after: (after / daysSince) * 30, daysSince: Math.round(daysSince), sold: after } : null;
        })()
      : null;
  const effect = k?.priceEffects[0] ?? null;

  // Entscheidungszeile
  const priceWord = !m?.rated ? "kein Urteil" : m.status === "im_korridor" ? "passt" : m.status === "zu_guenstig" ? "↑ zu günstig" : "↓ zu teuer";
  const priceTone: Tone = !m?.rated ? undefined : m.status === "im_korridor" ? "good" : "warn";
  const sortimentTone: Tone = !row.sortiment ? undefined : row.sortiment.status === "auslisten" ? "crit" : row.sortiment.status === "behalten" ? "good" : "warn";
  const reorderTip =
    row.reorderReason === "mindestbestand"
      ? `Bestand ${row.stock} liegt auf oder unter dem Mindestbestand ${row.minStock}.${row.stockMonthsCover ? ` Reichweite ca. ${de1(row.stockMonthsCover)} Monate.` : ""}`
      : row.reorderReason === "ausverkauft"
        ? "Ausverkauft, der Artikel verkauft sich."
        : `Reichweite nur noch ca. ${de1(row.stockMonthsCover ?? 0)} Monate.`;

  const ageDot = (iso: string) => {
    const age = (Date.now() - new Date(iso).getTime()) / 86_400_000;
    return age <= 90 ? "var(--good)" : age <= 365 ? "var(--warn)" : "var(--crit)";
  };

  return (
    <div className="bd-dt-back" onClick={onClose}>
      <aside className="bd-dt" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Artikeldetails">
        <button type="button" className="bd-dt-x" onClick={onClose} aria-label="Schließen">
          ×
        </button>
        <header className="bd-dt-head">
          {imageSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageSrc} alt="" className="bd-dt-img" />
          )}
          <div>
            <h3 title={`Titel in Billbee: ${row.nameRaw}`}>{clean.name || row.nameRaw}</h3>
            <div className="bd-sub">
              {row.setCode && <CopyCode setCode={row.setCode} withIcon />}
              {rarity && <span className="bd-rar">{rarity}</span>}
              <span className="bd-rar" title="Zustand laut Titel">{m?.condition ?? conditionOf(row.nameRaw)}</span>
              {clean.pack > 1 && <span className="bd-rar bd-pack">{clean.pack}er-Pack</span>}
              {!row.active && <span className="bd-rar">ausgelaufen</span>}
              {detail?.billbeeId && (
                <a
                  className={`bd-rar bd-billbee${row.ekMissing && !row.neverBought ? " bd-billbee-ek" : ""}`}
                  href={`https://app.billbee.io/app_v2/article/edit/${encodeURIComponent(detail.billbeeId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Artikel in Billbee bearbeiten (Preise, Einkauf, Bestand) – öffnet in neuem Tab"
                >
                  {row.ekMissing && !row.neverBought ? "EK in Billbee eintragen ↗" : "In Billbee öffnen ↗"}
                </a>
              )}
            </div>
          </div>
        </header>

        {row.codeName?.mismatch && (
          <div
            className="bd-dt-warn"
            title={`Der Titel nennt einen anderen Namen.${row.codeName.hint ? ` Zum Namen im Titel passt: ${row.codeName.hint}.` : ""} ${
              row.codeName.usedCode ? `Der Marktwert gilt für ${row.codeName.usedCode}, den eindeutigen Code zum Namen (der Name wird als richtig angenommen).` : "Es gibt keinen eindeutigen Code zum Namen, darum steht hier kein Marktwert und kein Urteil."
            }`}
          >
            <b>Code {row.setCode} gehört zu {row.codeName.de ?? row.codeName.en}.</b>
            <br />
            In Billbee und bei eBay korrigieren.
          </div>
        )}
        <EbayActions row={row} adSatz={detail?.adSatz ?? null} cardmarketPfad={detail?.cardmarketPfad ?? null} hidden={row.hidden === true} busy={busy} onToggleHidden={() => setHidden(row.hidden !== true)} onToggleDelist={() => setDelist(!row.delistMarkedAt)} />

        <section className="bd-dec" aria-label="Entscheidung">
          <div className={`bd-dec-f${priceTone ? ` ${priceTone}` : ""}`} title={m?.targetMin != null && m.targetOpt != null ? `Dein VK ${eur(vk)} gegen die Zielspanne ${eur(m.targetMin)} – ${eur(m.targetOpt)}. Zu günstig liegt unter, zu teuer über der Spanne.${m.soldAt ? ` ${m.soldAt.qty} ${m.soldAt.qty === 1 ? "Verkauf" : "Verkäufe"} in ${m.soldAt.days} Tagen im Schnitt für ${eur(m.soldAt.avg)}.${m.provenByDemand ? " Der Markt nimmt diesen Preis, das Urteil „zu teuer“ entfällt." : ""}` : ""}` : undefined}>
            <span>Preis</span>
            <b>{priceWord}</b>
            {m?.soldAt && <small>{m.provenByDemand ? "vom Markt bestätigt" : "wird gezahlt"}</small>}
          </div>
          <div className={`bd-dec-f${row.reorderDue ? " crit" : ""}`} title={row.reorderDue ? reorderTip : row.reorderSkipReason ?? undefined}>
            <span>Lager</span>
            {row.reorderDue ? (
              <>
                <b>{row.reorderQty ?? 1} Stk nachbestellen</b>
                <small>{bestandZeile}</small>
                <div className="bd-dec-act">
                  <button type="button" className="chip" disabled={busy} onClick={() => void setSnooze(snoozeDays)} title="Du hast den Artikel geprüft und willst ihn jetzt nicht nachbestellen: er verschwindet für die gewählte Zeit aus „Nachbestellen fällig“ und den Empfehlungen.">
                    Zurückstellen
                  </button>
                  <select value={snoozeDays} onChange={(e) => setSnoozeDays(Number(e.target.value))} aria-label="Zurückstellen für">
                    <option value={30}>30 T</option>
                    <option value={60}>60 T</option>
                    <option value={90}>90 T</option>
                    <option value={180}>180 T</option>
                  </select>
                </div>
                {nachbestelltAktion}
              </>
            ) : row.reorderedAt ? (
              <>
                <b>
                  nachbestellt am {day(row.reorderedAt)}
                  {row.reorderedQty ? ` · ${row.reorderedQty} Stk` : ""}
                </b>
                <small>{bestandZeile}</small>
                <div className="bd-dec-act">
                  <button type="button" className="chip" disabled={busy} onClick={() => void setReordered(false)} title="Zurücknehmen: der Hinweis „Nachbestellen“ kommt wieder, wenn der Artikel knapp ist. Sonst setzt es sich von selbst zurück, sobald der Bestand steigt.">
                    Zurücksetzen
                  </button>
                </div>
              </>
            ) : row.reorderSnoozedUntil ? (
              <>
                <b>zurückgestellt bis {day(row.reorderSnoozedUntil)}</b>
                <small>{bestandZeile}</small>
                <div className="bd-dec-act">
                  <button type="button" className="chip" disabled={busy} onClick={() => void setSnooze(null)} title="Nachbestellen ist bis zum Datum ausgesetzt. „Aktivieren“ nimmt den Artikel wieder in die Empfehlungen.">
                    Aktivieren
                  </button>
                </div>
                {row.active && nachbestelltAktion}
              </>
            ) : (
              <>
                <b>{row.reorderSkipReason ? "kein Nachkauf" : row.stock > 0 ? (row.stockMonthsCover ? `reicht ${de1(row.stockMonthsCover)} Monate` : "kein Verkaufstempo") : "kein Bestand"}</b>
                {row.stock > 0 && <small>Bestand {row.stock} Stk</small>}
                {row.active && nachbestelltAktion}
              </>
            )}
          </div>
          <div className={`bd-dec-f${sortimentTone ? ` ${sortimentTone}` : ""}`} title={row.sortiment ? `${row.sortiment.reason}${row.daysAtPrice != null ? ` Seit ${row.daysAtPrice} Tagen am aktuellen Preis.` : ""}` : undefined}>
            <span>Sortiment</span>
            <b>{row.sortiment ? SORTIMENT_LABEL[row.sortiment.status] : "—"}</b>
          </div>
        </section>
        {(() => {
          // Preis beim Nachkauf (ein 1-€-Schritt) und Faustregel „privat lohnt bis“: dieselbe Rechnung wie Nachbestellen und Preisrunde.
          const ps = rowPriceStep(row);
          const line = ps ? stepLine(ps.step, ps.price) : null;
          const haendler = row.currentEk != null && row.currentEk > 0 ? row.currentEk : null;
          return (line || haendler !== null) && row.active ? (
            <div className="bd-nachkauf">
              <NachkaufHinweis priceStepLine={line} haendlerPreis={haendler} />
            </div>
          ) : null;
        })()}

        {m && m.check && (
          <section className="bd-kurz" aria-label="Markt prüfen">
            <div className="bd-kurz-card">
              <h4>Markt prüfen</h4>
              {m.check?.override && (
                <div className="bd-kurz-why">
                  Marktwert von Hand: <b>{eur(m.check.override.value)}</b> (gesetzt am {day(m.check.override.at)}, gilt bis {day(m.check.override.until)}; danach zählt wieder die Preisliste).
                </div>
              )}
              {m.check?.override?.hint && (
                <div className="bd-kurz-why" style={{ color: "var(--warn, #d9a441)" }}>
                  {m.check.override.hint}
                </div>
              )}
              {m.check?.volatileText && <div className="bd-kurz-why">{m.check.volatileText}</div>}
              {m.check?.move && (
                <div className="bd-kurz-why">
                  Der Trend liegt {Math.round(Math.abs(m.check.move.pct) * 100)} % {m.check.move.dir === "up" ? "über" : "unter"} dem Ø 30 Tage: der Preis bewegt sich.
                </div>
              )}
              {cmLink && (
                <div className="bd-kurz-why">
                  <a href={cmLink} target="_blank" rel="noopener noreferrer">Bei Cardmarket prüfen (Deutschland, Deutsch, NM{cmPack > 1 ? `, ${cmPack} Stück` : ""}) ↗</a>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="bd-kurz" aria-label="Für Preisvorschläge und Nachbestellen">
          {row.traffic && <TrafficCard t={row.traffic} />}
          {detail?.adsVerlauf && <AdsVerlauf v={detail.adsVerlauf} articleId={row.articleId} />}
          {row.angebot && <AngebotCard row={row} a={row.angebot} busy={busy} onDone={setAngebotErledigt} />}
          {(() => {
            const v = reorderVerdict({
              active: row.active,
              ekMissing: row.ekMissing,
              stock: row.stock,
              units90: row.windows["90"]?.qty ?? 0,
              units365: row.windows["365"]?.qty ?? 0,
              coverMonths: row.stockMonthsCover,
              profitPerUnit: row.today?.profitPerUnit ?? null,
              marginPct: row.today?.marginPct ?? null,
              reorderDue: !!row.reorderDue,
              reorderedAt: row.reorderedAt ?? null,
              reorderedQty: row.reorderedQty ?? null,
              ebayActive: row.ebayActive ?? null,
              listedDays: row.listedDays ?? null,
              daysSinceSale: tageSeitVerkaufVonZeile(row, new Date()),
            });
            const word = { ja: "Ja", nein: "Nein", abwarten: "Abwarten", unklar: "Unklar", beendet: "Beendet" }[v.answer];
            const tone = v.answer === "ja" ? "good" : v.answer === "nein" ? "crit" : "warn";
            return (
              <div className="bd-kurz-card">
                <h4>Lohnt sich Nachbestellen?</h4>
                <p className={`bd-kurz-ans ${tone}`}>{word}</p>
                <div className="bd-kurz-why">{v.reason}</div>
              </div>
            );
          })()}
        </section>

        <section className="bd-dt-grid">
          <Stat
            label="Dein VK"
            value={vk > 0 ? eur(vk) : "—"}
            sub={`${row.listingVkSource === "ebay" ? "aus eBay" : row.listingVkSource === "billbee" ? "aus Billbee" : ""}${row.salePrice ? `${row.listingVkSource ? " · " : ""}Aktion bei eBay ${eur(row.salePrice)}${vk > 0 ? ` (−${Math.round((1 - row.salePrice / vk) * 100)} %)` : ""}${row.salePriceAt ? `, laut Bericht vom ${day(row.salePriceAt).slice(0, 6)}` : ""}` : ""}` || undefined}
            info={row.listingVkSource === "ebay" ? "Preis aus eBay, Stand des letzten Shop-Abrufs." : row.listingVkSource === "billbee" ? "Preis aus dem Billbee-Artikelstamm." : undefined}
          />
          <Stat
            label="Zielspanne"
            value={m?.targetMin != null && m.targetOpt != null ? `${formatEuroCents(m.targetMin)} – ${eur(m.targetOpt)}` : "—"}
            sub={m?.staleDiscount ? `−${Math.round(m.staleDiscount * 100)} % Ladenhüter` : m?.capped ? "mit Marktdeckel" : m?.dynamicVk != null ? `dynamisch ${eur(m.dynamicVk)}` : undefined}
            info={[
              "Spanne für 25 bis 33 % Marge auf den EK, Preise auf ,99. Das ist die Zielspanne; der Preisschritt (+1/−1 €) steht in der Preisrunde.",
              m?.capped ? "Oben begrenzt durch den Marktwert." : null,
              m?.staleDiscount ? `Um ${Math.round(m.staleDiscount * 100)} % gesenkt, ${m.staleSeitEinstellen ? `weil die Karte seit ${m.staleTage} Tagen eingestellt ist und nie verkauft wurde.` : `weil seit ${m.daysSinceSale} Tagen kein Verkauf.`}` : null,
              m?.dynamicVk != null ? `Dynamischer VK ${eur(m.dynamicVk)}: ${m.dynamicNote ?? ""}.` : null,
            ].filter(Boolean).join(" ")}
          />
          <Stat
            label="Marktwert"
            value={m?.value != null ? eur(m.value) : m?.range ? `${formatEuroCents(m.range.min)}–${eur(m.range.max)}` : "—"}
            sub={m?.conditionFactor && m.conditionFactor < 1 ? `${m.condition} · ${Math.round(m.conditionFactor * 100)} % von NM` : "Cardmarket"}
            info={`Durchschnitt aus Trend, Ø 1, 7 und 30 Tage und deinem Ø EK (zählt doppelt; ohne Ø EK der letzte EK, auch doppelt). Das günstigste Angebot (ab) zählt nicht: es gilt für alle Länder, Sprachen und Zustände.${m?.conditionFactor && m.conditionFactor < 1 ? ` Zustand ${m.condition}: ${Math.round(m.conditionFactor * 100)} % vom NM-Preis (EX 85, GD 70, LP 60, PL 45, Poor 30 %).` : ""}`}
          />
          <Stat
            tone={m?.margin == null ? undefined : m.margin < 0 ? "crit" : m.margin < 0.25 ? "warn" : "good"}
            label="Marge Nachkauf"
            value={m?.margin != null ? `${formatPercent(m.margin)} %` : "—"}
            sub={row.ranks?.marge ? `Platz #${row.ranks.marge}` : undefined}
            info={m?.value != null ? `Marge deines VK, wenn du die Karte zum Marktwert ${eur(m.value)} nachkaufst.${row.ranks?.marge ? ` Platz ${row.ranks.marge} von ${row.ranks.total} aktiven Artikeln.` : ""} Unter 25 % gelb, unter 0 rot.` : undefined}
          />
          <Stat
            tone={row.today ? (row.today.profitPerUnit < 0 ? "crit" : row.today.marginPct < 0.25 ? "warn" : "good") : undefined}
            label="Gewinn/Stück ab 2027"
            value={row.today ? `${eur(row.today.profitPerUnit)} · ${formatPercent(row.today.marginPct)} %` : "—"}
            sub="vor Fixkosten · mit Umsatzsteuer"
            extra={
              row.today?.heute && (Math.abs(row.today.heute.profitPerUnit - row.today.profitPerUnit) >= 0.005)
                ? { text: `heute (${[row.today.heute.kleinunternehmer ? "Kleinunternehmer" : null, row.today.heute.aktion ? "Aktion" : null].filter(Boolean).join(" + ") || "aktuelle Gebühren"}): Gewinn ${eur(row.today.heute.profitPerUnit)}, Marge ${formatPercent(row.today.heute.marginPct)} %`, warn: false }
                : row.today?.atSale
                ? { text: `bei Aktionspreis ${eur(row.today.atSale.price)}: Gewinn ${eur(row.today.atSale.profitPerUnit)}, Marge ${formatPercent(row.today.atSale.marginPct)} %${row.today.atSale.belowMin ? " · Aktion unter Mindestmarge" : ""}`, warn: row.today.atSale.belowMin }
                : undefined
            }
            info={`Ab 2027 (Regelbesteuerung): VK minus Umsatzsteuer, eBay-Gebühren, Versand und Verpackung minus aktueller EK.${row.today && !row.listingVk ? " Gerechnet mit dem Ø-VK, weil kein Listenpreis vorliegt." : ""}`}
          />
          <Stat
            tone={row.today?.perMonth != null && row.today.perMonth < 0 ? "crit" : undefined}
            label="Gewinn/Monat"
            value={row.today?.perMonth != null ? eur(row.today.perMonth) : "—"}
            sub={row.perMonth ? `${de1(row.perMonth)} Stk/Monat${row.ranks?.gewinnMonat ? ` · #${row.ranks.gewinnMonat}` : ""}` : "kein Absatz"}
            info={`Gewinn je Stück mal Verkaufstempo.${row.ranks?.gewinnMonat ? ` Platz ${row.ranks.gewinnMonat} von ${row.ranks.total} aktiven Artikeln.` : ""}`}
          />
          <Stat
            tone={row.reorderDue || noSale90 ? "crit" : row.stockMonthsCover && row.stockMonthsCover > 12 ? "warn" : undefined}
            label="Bestand"
            value={row.stock > 0 ? `${row.stock} Stk` : "0 Stk"}
            sub={row.stockMonthsCover ? `reicht ${de1(row.stockMonthsCover)} Monate` : row.stock > 0 ? (noSale90 ? "kein Verkauf in 90 T" : "kein Verkaufstempo") : undefined}
            info={`Bestand geteilt durch Verkaufstempo.${row.minStock ? ` Mindestbestand ${row.minStock}${row.desiredStock ? `, Soll ${row.desiredStock}` : ""} laut Billbee.` : ""}`}
          />
          <Stat
            tone={row.ekMissing && !row.neverBought ? "warn" : undefined}
            label="Ø EK"
            value={row.neverBought ? "noch nie eingekauft" : row.ekMissing ? "fehlt" : eur(row.ek)}
            sub={row.lastEkAt ? `seit ${Math.max(0, Math.floor((Date.now() - Date.parse(row.lastEkAt)) / 86_400_000))} T unverändert` : undefined}
            info={row.neverBought ? "Noch nie eingekauft und nie verkauft, kein Bestand: es liegen keine Werte vor. Das ist keine fehlende Eingabe." : row.ekMissing ? "Kein EK hinterlegt, Gewinn und Marge können nicht gerechnet werden." : `Durchschnittlicher Einkaufspreis je Stück.${row.currentEk != null ? ` EK laut Billbee-Liste: ${eur(row.currentEk)}.` : ""}${row.lastEkAt ? ` Zuletzt vor ${Math.max(0, Math.floor((Date.now() - Date.parse(row.lastEkAt)) / 86_400_000))} Tagen geändert oder gekauft.` : ""}`}
          />
        </section>
        {failed && <p className="bd-none">Details konnten nicht geladen werden.</p>}
        {!detail && !failed && <p className="bd-none">Lädt …</p>}

        {detail?.market && (
          <Group id="markt" title="Markt" info={`Cardmarket-Preise vom ${day(detail.market.fetchedAt)}. Steigt oder fällt: Ø 7 Tage liegt mehr als 5 % über oder unter Ø 30 Tage.`} extra={<>{marketDir && <span className={`bd-dt-trend${marketDir.tone ? ` ${marketDir.tone}` : ""}`}>{marketDir.label}</span>}<span className="bd-grp-x">Stand {dm(detail.market.fetchedAt)}</span></>}>
            <table className="bd-dt-t">
              <tbody>
                <Row label="ab" tip="Günstigstes Angebot bei Cardmarket über alle Länder, Sprachen und Zustände. Zählt nicht im Marktwert (Chris 09.12.)." value={eur(detail.market.low)} />
                <Row label="Ø 1 / 7 / 30 Tage" tip="Durchschnittlicher Verkaufspreis bei Cardmarket der letzten 1, 7 und 30 Tage." value={`${eur(detail.market.avg1)} / ${eur(detail.market.avg7)} / ${eur(detail.market.avg30)}`} />
                <Row label="Trend" tip="Trendpreis laut Cardmarket." value={eur(detail.market.trend)} />
                {k && (
                  <Row
                    label="Verkauft gegen Markt"
                    tip={`Dein Verkaufspreis gegen den Marktstand am Verkaufstag, gemittelt über die Verkäufe mit bekanntem Marktstand.${k.saleVsMarket.matched > 0 ? ` Unter Markt verschenkt: ${eur(k.saleVsMarket.leftOnTable)}.` : ""} ${k.saleVsMarket.matched === 0 ? (k.historyPoints === 0 ? "Der Marktverlauf wird erst seit dem 13.11.2026 je Abruf gespeichert." : "Kein Verkauf, vor dem schon ein Marktstand gespeichert war.") : ""}`}
                    value={k.saleVsMarket.matched === 0 ? (k.historyPoints === 0 ? "ab nächstem Abruf" : "noch kein Vergleich") : `${k.saleVsMarket.avgDiffPct! >= 0 ? "+" : ""}${de1(k.saleVsMarket.avgDiffPct!)} % · ${k.saleVsMarket.matched} von ${k.saleVsMarket.total}`}
                  />
                )}
              </tbody>
            </table>
          </Group>
        )}

        <Group id="verkaeufe" title="Verkäufe" info={`Tempo der letzten 30 Tage gegen die 60 Tage davor; ab 25 % Unterschied steigt oder fällt es.${lastSaleDays != null ? ` Letzter Verkauf vor ${lastSaleDays} Tagen.` : ""}`} extra={<>{trend && <span className={`bd-dt-trend${trend.tone ? ` ${trend.tone}` : ""}`}>{trend.label}</span>}{lastSale && <span className={`bd-grp-x${lastSaleDays != null && lastSaleDays > 90 && row.stock > 0 ? " crit" : ""}`}>zuletzt {day(lastSale.soldAt)} · {eur(lastSale.unitPrice)}</span>}</>}>
          <table className="bd-dt-t bd-dt-sales">
            <thead>
              <tr>
                <th />
                <th className="r" title="Verkaufte Stück, dahinter der Platz unter allen aktiven Artikeln.">Stück</th>
                <th className="r">Umsatz</th>
                <th className="r">Ø Preis</th>
              </tr>
            </thead>
            <tbody>
              {WINDOWS.map((w) => {
                const x = row.windows[w.key];
                return (
                  <tr key={w.key}>
                    <td>{w.label}</td>
                    <td className="r">{x ? x.qty : "—"}<RankTag n={row.ranks?.windows[w.key]?.qty} total={row.ranks?.total} /></td>
                    <td className="r">{x ? eur(x.revenue) : "—"}<RankTag n={row.ranks?.windows[w.key]?.revenue} total={row.ranks?.total} /></td>
                    <td className="r">{x ? eur(x.avgPrice) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="bd-kurz-card bd-pv-card">
            <h4>Für Preisvorschläge</h4>
            <div className="bd-pv">
            <div className="bd-kurz-kv"><span>Dein VK</span><b>{eur(row.listingVk)}</b></div>
            <div className="bd-kurz-kv">
              <span>Marktwert</span>
              <b>
                {eur(m?.value)}
                <button type="button" className="bd-link-btn" onClick={() => setOvOpen((o) => !o)} style={{ marginLeft: 8, fontWeight: 600, fontSize: 11.5, background: "none", border: 0, color: "var(--accent)", cursor: "pointer" }}>
                  {ovOpen ? "schließen" : "von Hand setzen"}
                </button>
                {m?.check?.override && !ovOpen && (
                  <button type="button" className="bd-link-btn" disabled={busy} onClick={() => void saveOverride(null)} title="Handwert entfernen, es zählt wieder der automatisch abgeglichene Marktwert" style={{ marginLeft: 8, fontWeight: 600, fontSize: 11.5, background: "none", border: 0, color: "var(--accent)", cursor: "pointer" }}>
                    zurücksetzen
                  </button>
                )}
              </b>
            </div>
    {ovOpen && (
      <form
        className="bd-kurz-why bd-ov-form"
        style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", gridColumn: "1 / -1", margin: "4px 0 6px" }}
        onSubmit={(e) => {
          e.preventDefault();
          const v = Number(ovInput.replace(",", "."));
          if (v > 0) void saveOverride(v);
        }}
      >
        <label>
          Marktwert je Artikel (€){" "}
          <input
            inputMode="decimal"
            autoFocus
            value={ovInput}
            onChange={(e) => setOvInput(e.target.value)}
            placeholder={m?.value != null ? String(m.value.toFixed(2)).replace(".", ",") : ""}
            style={{ width: 90, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel)", color: "inherit", font: "inherit" }}
          />
        </label>
        <button type="submit" className="chip bd-dt-primary" disabled={busy || !(Number(ovInput.replace(",", ".")) > 0)}>
          {busy ? "Speichert …" : "Setzen (90 Tage)"}
        </button>
        {m?.check?.override && (
          <button type="button" className="chip" disabled={busy} onClick={() => void saveOverride(null)}>
            Zurücksetzen
          </button>
        )}
      </form>
    )}
    {ovMeldung && <div className="bd-kurz-why" role="status" style={{ gridColumn: "1 / -1" }}>{ovMeldung}</div>}
            <div className="bd-kurz-kv"><span>Dein EK</span><b>{row.neverBought ? "noch nie eingekauft" : row.ekMissing ? "fehlt" : eur(row.currentEk)}</b></div>
            <PrivatGekauftSchalter articleId={row.articleId} />
            <div className="bd-kurz-kv" title="Darunter bleibt nach eBay-Gebühr, Porto, Verpackung und Einkauf nichts übrig (ohne Fixkosten).">
              <span>Niedrigster Preis ohne Verlust</span>
              <b>{row.today?.breakEvenVk != null ? eur(Math.ceil(row.today.breakEvenVk * 100) / 100) : "—"}</b>
            </div>
                      </div>
          </div>
          {detail && (
            <table className="bd-dt-t">
              <tbody>
                {effect ? (
                  <Row
                    label={`Preis ${dm(effect.at)}: ${eur(effect.before)} → ${eur(effect.after)} (${effect.pct >= 0 ? "+" : ""}${Math.round(effect.pct)} %)`}
                    tip={`Tempo vorher ${de1(effect.perMonthBefore)}, nachher ${de1(effect.perMonthAfter)} Stk/Monat (Änderungen ab 10 % mit 14 Tagen Nachlauf).${chg ? ` Grob: ${de1(chg.before)} Stk/Monat in den 60 Tagen davor, ${de1(chg.after)} in den ${chg.daysSince} Tagen danach.` : ""}`}
                    value={`${PRICE_VERDICT[effect.verdict]}${chg ? ` · ${chg.sold} ${chg.sold === 1 ? "Verkauf" : "Verkäufe"}` : ""}`}
                  />
                ) : (
                  <Row
                    label="Preis"
                    tip="Billbee liefert keine Preishistorie; die App schreibt Änderungen bei jedem Abgleich mit. Bewertet werden Änderungen ab 10 % mit 14 Tagen Nachlauf."
                    value={lastChange ? `${dm(lastChange.at)}: ${eur(lastChange.before)} → ${eur(lastChange.after)}` : "noch keine Änderung erfasst"}
                  />
                )}
                {k && (
                  <Row
                    label="Erster Verkauf"
                    tip="Tage von der Erfassung des Artikels in LEC bis zum ersten Verkauf."
                    value={k.firstSale.waiting ? `noch keiner (${k.firstSale.days} T)` : `nach ${k.firstSale.days} Tagen`}
                  />
                )}
                {pattern.avgGapDays !== null && (
                  <Row
                    label="Rhythmus"
                    tip="Ø Abstand zwischen zwei Verkaufstagen und längste Pause, aus den Einzelverkäufen. Ehrlicher als Stück je Monat bei seltenen Verkäufen."
                    value={`alle ${Math.round(pattern.avgGapDays)} T · längste Pause ${pattern.longestGapDays} T`}
                  />
                )}
                {pattern.count > 0 && (
                  <Row
                    label="Menge je Verkauf"
                    tip="Wie viele Verkäufe nur eine Karte enthielten und wie viele mehrere (zählt nur die Zeile dieses Artikels)."
                    value={`${pattern.singles}× einzeln${pattern.multi > 0 ? ` · ${pattern.multi}× mehrere` : ""}`}
                  />
                )}
              </tbody>
            </table>
          )}
          {sales.length > 0 && (
            <details className="bd-sub-det">
              <summary title="Verkäufe aus Billbee, neueste zuerst. Farbe: grün bis 90 Tage, gelb bis 365 Tage, rot älter.">Einzelverkäufe ({sales.length})</summary>
              <table className="bd-dt-t">
                <thead>
                  <tr><th>Datum</th><th className="r">Stück</th><th className="r" title="Verkaufspreis je Stück; EK je Stück ca. ${row.currentEk != null ? eur(row.currentEk) : '—'}">Preis</th></tr>
                </thead>
                <tbody>
                  {sales.slice(0, 25).map((x, i) => (
                    <tr key={i}>
                      <td><i className="bd-dot" style={{ background: ageDot(x.soldAt) }} />{day(x.soldAt)}</td>
                      <td className="r">{x.qty}</td>
                      <td className="r">{eur(x.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sales.length > 25 && <p className="bd-fig-note">Die letzten 25 von {sales.length} geladenen Verkäufen.</p>}
            </details>
          )}
          {detail && detail.reports.length > 0 && (
            <details className="bd-sub-det">
              <summary title="Aus den importierten eBay-Berichten. Die Daten liegen nur je Berichtszeitraum vor, nicht je Einzelverkauf.">eBay-Berichte ({detail.reports.length})</summary>
              <table className="bd-dt-t">
                <thead>
                  <tr><th>Zeitraum</th><th className="r">Stück</th><th className="r">Ø Preis</th></tr>
                </thead>
                <tbody>
                  {detail.reports.map((r, i) => (
                    <tr key={i}>
                      <td>{day(r.from)} – {day(r.to)}</td>
                      <td className="r">{r.qtySold}</td>
                      <td className="r">{eur(r.avgPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </Group>

        <Group id="ergebnis" title="Ergebnis" defaultOpen={false} info="Heute: gerechnet mit heutigem VK und aktuellem EK. Historisch: Schnitt der tatsächlichen Verkäufe. Ab 2027 netto: nach 19 % Umsatzsteuer, Gebühren ohne Vorsteuer, Einkauf zur Hälfte mit Vorsteuer.">
          <table className="bd-dt-t">
            <tbody>
              <tr className="bd-dt-sub"><td colSpan={2}>heute</td></tr>
              <Row label="Gebundenes Kapital" tip={`Bestand mal aktueller EK.`} value={row.today?.capitalBound != null ? eur(row.today.capitalBound) : "—"} />
              <Row label="Gewinn im Bestand" tip="Bestand mal Gewinn je Stück." value={row.today?.inStock != null ? eur(row.today.inStock) : "—"} />
              <Row label="Max. EK für 25 %" tip="Höchster Einkaufspreis, bei dem der heutige VK nach Gebühren und Versand noch 25 % Marge lässt." value={row.today?.maxEk25 != null ? eur(row.today.maxEk25) : "—"} />
              <tr className="bd-dt-sub"><td colSpan={2}>historisch</td></tr>
              <Row label="DB I" tip="Deckungsbeitrag I: Verkaufspreis minus Wareneinsatz (EK), je Stück im historischen Schnitt." value={eur(row.dbIPerUnit)} />
              <Row label="DB II" tip="Deckungsbeitrag II: DB I minus eBay-Gebühren, Versand und Verpackung. Prozent vom Umsatz." value={`${eur(row.dbIIPerUnit)} · ${formatPercent(row.dbIIPercent)} %`} />
              <Row label="DB III" tip="Deckungsbeitrag III: DB II minus anteilige Fixkosten. Prozent vom Umsatz." value={`${eur(row.dbIIIPerUnit)} · ${formatPercent(row.dbIIIPercent)} %`} />
            </tbody>
          </table>
        </Group>

        <Group id="lager" title="Lager" defaultOpen={false} info="Bestandsänderungen schreibt die App bei jedem Billbee-Abgleich selbst mit (Billbee liefert keine Lagerhistorie). Einkäufe gibt es nur, wenn sie importiert wurden.">
          {k && (
            <table className="bd-dt-t">
              <tbody>
                <Row
                  label="Ohne Bestand"
                  tip="Tage mit Bestand 0 seit der Erfassung. Verpasst: Tempo mit Bestand mal Tage ohne Bestand, geteilt durch 30."
                  value={`${Math.round(k.outOfStock.daysOut)} von ${Math.round(k.outOfStock.daysOut + k.outOfStock.daysIn)} T${k.outOfStock.missedUnits !== null && k.outOfStock.missedUnits >= 0.5 ? ` · ${de1(k.outOfStock.missedUnits)} Stk verpasst` : ""}`}
                />
                <Row label="Tempo mit Bestand" tip="Verkäufe je Monat, gerechnet nur über die Tage, an denen Bestand da war." value={k.outOfStock.perMonthInStock === null ? "—" : `${de1(k.outOfStock.perMonthInStock)} Stk/Monat`} />
              </tbody>
            </table>
          )}
          {detail && (
            <>
              <p className="bd-dt-sum" title="Summe der importierten Einkäufe dieses Artikels.">
                {detail.purchases.length === 0 ? "Noch keine Einkäufe erkannt (LEC erkennt sie, wenn der Bestand beim Billbee-Abgleich steigt)" : `Eingekauft: ${bought} Stk · ${eur(boughtCost)} · Ø ${eur(boughtCost / Math.max(1, bought))}`}
              </p>
              {moves.length === 0 ? (
                <p className="bd-none" title="Änderungen werden ab dem nächsten Billbee-Abgleich festgehalten.">Noch keine Bewegungen · Start {row.stock} Stk</p>
              ) : (
                <table className="bd-dt-t">
                  <thead>
                    <tr><th>Datum</th><th>Art</th><th className="r">Stück</th><th className="r">EK</th><th className="r">Bestand</th></tr>
                  </thead>
                  <tbody>
                    {moves.map((x, i) => (
                      <tr key={i} title={x.tip}>
                        <td>{day(x.at)}</td>
                        <td>{x.kind}</td>
                        <td className="r" style={{ color: x.delta > 0 ? "var(--good)" : undefined }}>{x.delta === 0 ? "±0" : `${x.delta > 0 ? "+" : "−"}${Math.abs(x.delta)}`}</td>
                        <td className="r">{x.ek ?? ""}</td>
                        <td className="r">{x.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {detail.purchases.length > 0 && <EinkaufKorrektur purchases={detail.purchases} onDone={() => { reloadDetail(); refresh(); }} />}
              {detail.ekLog.length > 0 && (
                <details className="bd-sub-det">
                  <summary title="Änderungen des Einkaufspreises laut Billbee-Liste.">EK-Verlauf ({detail.ekLog.length})</summary>
                  <table className="bd-dt-t">
                    <tbody>
                      {detail.ekLog.map((c, i) => (
                        <tr key={i}>
                          <td>{day(c.at)}</td>
                          <td className="r">{eur(c.before)} → {eur(c.after)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
            </>
          )}
        </Group>

        {detail && (
          <Group id="schwund" title="Schwund & Retouren" defaultOpen={false} info="Retouren, Reklamationen, beschädigte und verlorene Karten, bewertet zum EK. Die Einträge ändern den Bestand nicht, den führt Billbee." extra={<span className="bd-grp-x">{detail.losses.length > 0 ? `${detail.losses.length} · ` : ""}{eur(detail.lossCost)}</span>}>
            <SchwundBlock articleId={row.articleId} losses={detail.losses} lossCost={detail.lossCost} />
          </Group>
        )}
      </aside>
    </div>
  );
}

/** Tabellenzeile mit kurzer Beschriftung; die Erklaerung steht im Hover. */
function Row({ label, tip, value, warn }: { label: string; tip?: string; value: string; warn?: boolean }) {
  return (
    <tr title={tip}>
      <td className={warn ? "bd-warn-b" : undefined}>{label}</td>
      <td className={`r${warn ? " bd-warn-b" : ""}`}>{value}</td>
    </tr>
  );
}

/** Einklappbare Gruppe im Drawer; der Zustand bleibt je Gruppe im Browser gespeichert (localStorage), gelesen erst nach dem ersten Rendern. */
function Group({ id, title, info, extra, defaultOpen = true, children }: { id: string; title: string; info?: string; extra?: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode }) {
  const key = `lec.drawer.${id}`;
  const [open, setOpen] = useState<boolean>(defaultOpen);
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(key);
      if (v === "1") setOpen(true);
      else if (v === "0") setOpen(false);
    } catch {
      /* ohne Speicher bleibt der Standard */
    }
  }, [key]);
  function toggle() {
    setOpen((o) => {
      try {
        window.localStorage.setItem(key, o ? "0" : "1");
      } catch {
        /* ohne Speicher bleibt es bei der Sitzung */
      }
      return !o;
    });
  }
  return (
    <section className="bd-grp">
      <button type="button" className="bd-grp-h" onClick={toggle} aria-expanded={open} title={info}>
        <span className="bd-grp-caret">{open ? "▾" : "▸"}</span>
        {title}
        {extra}
      </button>
      {open && children}
    </section>
  );
}

/** Platz unter allen aktiven Artikeln, klein neben der Zahl: #359. */
/** Eine Kennzahl des eBay-Traffics mit Einordnung gegen die anderen Artikel ("Top 12 %"). */
function TrafficStat({ label, value, rank, sub, short }: { label: string; value: string; rank?: { rank: number; of: number; top: number } | null; sub?: string; short?: string }) {
  const tone = rank ? (rank.top <= 25 ? "good" : rank.top >= 75 ? "warn" : "") : "";
  return (
    <div className="bd-tr-stat">
      <span>{label}</span>
      <b>{value}</b>
      {rank ? (
        <small className={`bd-tr-top${tone ? ` ${tone}` : ""}`} title={`Platz ${rank.rank} von ${rank.of.toLocaleString("de-DE")} aktiven Artikeln mit Traffic-Bericht. Top 10 % = unter den besten zehn Prozent.`}>
          Top {rank.top} %
        </small>
      ) : (
        <small className="bd-tr-top">{short ?? ""}</small>
      )}
      {sub && <em>{sub}</em>}
    </div>
  );
}

/** Kompakter eBay-Traffic-Block: Impressions, Aufrufe, Klickrate und Conversion, jeweils im Verhältnis zu allen anderen Artikeln (Chris, 02.12.2026). */
function TrafficCard({ t }: { t: NonNullable<SortimentRow["traffic"]> }) {
  const r = t.ranks;
  const f1 = (n: number) => `${n.toFixed(n < 10 ? 2 : 1).replace(".", ",")} %`;
  return (
    <div className="bd-kurz-card bd-tr">
      <h4>
        eBay-Traffic · {t.days} Tage{" "}
        <small title={t.from ? `Berichtszeitraum ${day(t.from)} bis ${day(t.at)}` : undefined}>
          {t.stale ? `Stand ${day(t.at)}, nicht im aktuellen Bericht` : `Stand ${day(t.at)}`}
        </small>
        {t.stars && (
          <span className="bd-stars" title={`Traffic-Sterne: organische Klickrate Top ${r?.ctr?.top} % (40 %) und Conversion Top ${r?.conv?.top} % (60 %) gegen alle anderen aktiven Artikel, Punktzahl ${t.stars.score} von 100`}>
            {"★".repeat(t.stars.value)}
            <i>{"★".repeat(5 - t.stars.value)}</i>
          </span>
        )}
      </h4>
      <div className="bd-tr-grid">
        <TrafficStat label="Impressions" value={t.impressions.toLocaleString("de-DE")} rank={r?.impressions} />
        <TrafficStat label="Aufrufe" value={t.views.toLocaleString("de-DE")} rank={r?.views} />
        <TrafficStat label="Klickrate" value={t.ctr != null ? f1(t.ctr) : "—"} rank={r?.ctr} sub={t.orgCtr != null ? `Aufrufe je Impression · organisch ${f1(t.orgCtr)} (zählt für den Rang)` : "Aufrufe je Impression"} />
        <TrafficStat label="Conversion" value={t.conv != null ? f1(t.conv) : "—"} rank={r?.conv} short={t.views < 10 ? "zu wenig Aufrufe" : ""} sub={`${t.sold} Stk aus ${t.views.toLocaleString("de-DE")} Aufrufen`} />
      </div>
      {t.ads && <AdLine a={t.ads} />}
      <div className="bd-kurz-why">{t.text}</div>
    </div>
  );
}

/** Aufklappbarer Anzeigen-Verlauf: je Woche Satz, Sichtbarkeit, Verkäufe, Gebühr und Mehrkosten/Ersparnis gegen Kalk-Satz und Satz vorher. */
function AdsVerlauf({ v: v0, articleId }: { v: ArtikelVerlauf; articleId: string }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(v0);
  useEffect(() => setV(v0), [v0]);
  // Beim ersten Aufklappen die laufende Woche frisch holen (höchstens alle 60 Minuten bei eBay).
  const geholt = useRef(false);
  useEffect(() => {
    if (!open || geholt.current) return;
    geholt.current = true;
    void fetch("/api/ads/laufende-woche", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleId }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { adsVerlauf?: ArtikelVerlauf | null } | null) => { if (j?.adsVerlauf) setV(j.adsVerlauf); })
      .catch(() => undefined);
  }, [open, articleId]);
  const n0 = (n: number) => n.toLocaleString("de-DE");
  const p1 = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);
  const e2 = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
  const d2 = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(2).replace(".", ",")} €`);
  const kw = (key: string) => {
    const d = new Date(`${key}T12:00:00Z`);
    const th = new Date(d.getTime() + 3 * 86_400_000);
    return Math.floor((th.getTime() - Date.UTC(th.getUTCFullYear(), 0, 1)) / (7 * 86_400_000)) + 1;
  };
  return (
    <div className="bd-kurz-card bd-tr">
      <h4>
        <button type="button" className="chip" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "▾" : "▸"} Anzeigen-Verlauf
        </button>{" "}
        <small title="Positiv = Mehrkosten, negativ = Ersparnis, gerechnet als (tatsächlicher Satz − Referenzsatz) × Anzeigenumsatz">
          seit Start gegen Kalk-Satz {p1(v.kalkSatz)}: {d2(v.summe.kalk)} · gegen Satz vorher{v.vorherSatz !== null ? ` (${p1(v.vorherSatz)})` : ""}: {d2(v.summe.vorher)}
        </small>
      </h4>
      {open && (
        <div style={{ overflowX: "auto" }}>
          <table className="bd-dt-t bd-verlauf">
            <thead>
              <tr>
                <th title="Kalenderwoche (Tooltip der Zeile: Wochenanfang)">Woche</th>
                <th className="r" title="Eingestellter Anzeigensatz, zeitgewichteter Mittelwert der Woche aus LECs Satz-Verlauf (Montag bis Sonntag; die laufende Woche bis jetzt)">Satz</th>
                <th className="r" title="Tatsächlicher Satz: Anzeigengebühr geteilt durch Anzeigenumsatz">Ist</th>
                <th className="r" title="Impressions über die Anzeige (beworbene Angebote)">Impr. Anzeige</th>
                <th className="r" title="Impressions organisch, ohne Anzeige">Impr. organ.</th>
                <th className="r" title="Klicks auf die Anzeige">Klicks</th>
                <th className="r" title="Klickrate: Klicks je Anzeigen-Impression">CTR</th>
                <th className="r" title="Verkäufe über die Anzeige">Verk. Anzeige</th>
                <th className="r" title="Verkäufe organisch, ohne Anzeige">Verk. organ.</th>
                <th className="r" title="Umsatz über die Anzeige">Umsatz Anzeige</th>
                <th className="r" title="Anzeigengebühr dieser Woche">Gebühr</th>
                <th className="r" title="Mehrkosten (+) oder Ersparnis (−) gegen den Kalk-Satz, gerechnet als (tatsächlicher Satz − Kalk-Satz) × Anzeigenumsatz">Δ € zu Kalk</th>
                <th className="r" title="Mehrkosten (+) oder Ersparnis (−) gegen den Satz vorher, gerechnet als (tatsächlicher Satz − Satz vorher) × Anzeigenumsatz">Δ € zu vorher</th>
              </tr>
            </thead>
            <tbody>
              {v.wochen.map((w) => (
                <tr key={w.key}>
                  <td title={w.laeuftBis ? `Laufende Woche ab ${w.key}, Zahlen bis ${w.laeuftBis}` : w.key}>KW {kw(w.key)}{w.laeuftBis && <small> läuft, bis {dm(w.laeuftBis)}</small>}</td><td className="r">{p1(w.rate)}</td><td className="r">{p1(w.tatsaechlich)}</td><td className="r">{n0(w.adImpressions)}</td><td className="r">{n0(w.organicImpressions)}</td>
                  <td className="r">{n0(w.adClicks)}</td><td className="r" title={w.klickrate !== null && w.klickrate > 100 ? "Mehr Klicks als Impressions: eBay-Zahlen passen hier nicht zusammen" : undefined}>{w.klickrate === null || w.klickrate > 100 ? "—" : `${w.klickrate.toFixed(2).replace(".", ",")} %`}</td><td className="r">{w.adSold}</td><td className="r">{w.organicSold}</td>
                  <td className="r">{e2(w.adRevenue)}</td><td className="r">{e2(w.adFees)}</td><td className="r">{d2(w.deltaKalk)}</td><td className="r">{d2(w.deltaVorher)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Angebots-Check (P5): Grund, Titelprüfung mit fehlenden Merkmalen und freien Zeichen, Erledigt-Haken. */
function AngebotCard({ row, a, busy, onDone }: { row: SortimentRow; a: NonNullable<SortimentRow["angebot"]>; busy: boolean; onDone: (done: boolean) => void }) {
  const seit = seitPruefungText(a.erledigt);
  const c = a.title?.check;
  return (
    <div className="bd-kurz-card bd-tr">
      <h4>
        Angebot prüfen{" "}
        {a.erledigt && <small>{a.erledigt.locked ? `abgehakt vor ${a.erledigt.daysAgo} Tagen, bis zu 30 Tage Ruhe` : `abgehakt vor ${a.erledigt.daysAgo} Tagen`}</small>}
      </h4>
      {a.reasons.map((x) => (
        <div key={x.kind} className="bd-kurz-why">
          <b>{x.label}.</b> {x.text}
        </div>
      ))}
      {a.title && c && (
        <div className="bd-kurz-why" title={a.title.source === "ebay" ? "Titel aus dem letzten eBay-Verkaufsbericht" : "Kein eBay-Titel bekannt: Artikelname aus Billbee"}>
          Titel ({a.title.source === "ebay" ? "eBay" : "Billbee"}): {a.title.text}
          <br />
          {c.length} von 80 Zeichen, {c.free} frei{c.tooLong ? " (zu lang)" : ""}. {c.missing.length ? `Es fehlt: ${c.missingText}.` : "Alle Merkmale sind im Titel."}
        </div>
      )}
      {seit && <div className="bd-kurz-why">{seit}</div>}
      <div className="bd-kurz-why">
        {a.erledigt ? (
          <button type="button" className="chip" disabled={busy} onClick={() => onDone(false)} title="Haken zurücknehmen: das Angebot erscheint wieder in der Aufgabe">Haken zurücknehmen</button>
        ) : angebotIsTask(a) ? (
          <button type="button" className="chip" disabled={busy || !row.traffic} onClick={() => onDone(true)} title="Geprüft und angepasst: das Angebot fällt 30 Tage aus der Aufgabe, danach zeigt die Zeile die Klicks vorher und nachher">✓ Geprüft</button>
        ) : null}
      </div>
    </div>
  );
}

/** Anzeigen laut Kampagnenbericht: Klicks, Verkäufe mit Anzeigen und organisch, Gebühr und ROAS (Chris, 02.12.2026). */
function AdLine({ a }: { a: NonNullable<NonNullable<SortimentRow["traffic"]>["ads"]> }) {
  const pc = (n: number | null) => (n === null ? "—" : `${n.toFixed(n < 10 ? 2 : 1).replace(".", ",")} %`);
  const eur2 = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
  if (a.impressions === 0 && a.clicks === 0 && a.fees === 0) return <div className="bd-tr-ads"><span>Anzeigen</span> keine Impressions in diesem Zeitraum.</div>;
  return (
    <div className="bd-tr-ads" title="Zahlen aus dem eBay-Kampagnenbericht (Kampagne für Alle), gleicher Zeitraum wie der Traffic">
      <span>Anzeigen</span>
      <b>{a.impressions.toLocaleString("de-DE")}</b> Impressions · <b>{a.clicks.toLocaleString("de-DE")}</b> Klicks ({pc(a.ctr)}) · <b>{a.sold}</b> verkauft ({pc(a.conv)} der Klicks), organisch <b>{a.organicSold}</b>
      {a.fees > 0 && (
        <>
          {" "}· Gebühr <b>{eur2(a.fees)}</b>
          {a.rate !== null ? ` (${pc(a.rate)} vom Anzeigenumsatz${a.feePerSale !== null ? `, ${eur2(a.feePerSale)} je Verkauf` : ""})` : ""}
          {a.roas !== null ? ` · ROAS ${a.roas.toLocaleString("de-DE")}` : ""}
        </>
      )}
    </div>
  );
}

function RankTag({ n, total }: { n?: number | null; total?: number }) {
  if (!n || !total) return null;
  return (
    <small className="bd-rank" title={`Platz ${n} von ${total} aktiven Artikeln`}>
      #{n}
    </small>
  );
}

type Tone = "good" | "warn" | "crit" | "info" | undefined;

/** Kachel: Titel, Zahl, kurzer Untertext. `info` steht im Hover, auf Geraeten ohne Maus hinter dem kleinen "?". */
function Stat({ label, value, sub, info, tone, extra }: { label: string; value: string; sub?: string; info?: string; tone?: Tone; extra?: { text: string; warn: boolean } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`bd-dt-stat${tone ? ` ${tone}` : ""}`} title={info}>
      <span>
        {label}
        {info && (
          <button type="button" className="bd-info" aria-label={`Erklärung zu ${label}`} onClick={() => setOpen((o) => !o)}>
            ?
          </button>
        )}
      </span>
      <b>{value}</b>
      {sub && <small>{sub}</small>}
      {extra && <small className="bd-atsale" style={extra.warn ? { color: "var(--crit)", fontWeight: 600 } : undefined}>{extra.text}</small>}
      {open && info && <em className="bd-info-text">{info}</em>}
    </div>
  );
}

/**
 * Angebot direkt bei eBay beenden (Chris 15.12.2026), mit Rückfrage im Knopf. Nutzt /api/ebay/beenden-auswahl: markiert den Artikel
 * zum Auslisten und beendet das Angebot. In LEC wird nichts gelöscht.
 */
function EbayBeenden({ articleId }: { articleId: string }) {
  const [frage, setFrage] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const beenden = async () => {
    setLaeuft(true);
    setMeldung(null);
    try {
      const res = await fetch("/api/ebay/beenden-auswahl", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleIds: [articleId], bestaetigt: true }) });
      const d = (await res.json().catch(() => null)) as { ergebnisse?: { status: string; meldung?: string; itemId?: string | null }[]; message?: string } | null;
      const e = d?.ergebnisse?.[0];
      if (!res.ok || !e) setMeldung({ ok: false, text: d?.message ?? `Fehler (HTTP ${res.status})` });
      else if (e.status === "beendet") setMeldung({ ok: true, text: `Bei eBay beendet${e.itemId ? ` (${e.itemId})` : ""}.` });
      else if (e.status === "schon_beendet") setMeldung({ ok: true, text: "War bei eBay schon beendet." });
      else setMeldung({ ok: false, text: e.meldung ?? "Nicht beendet." });
    } catch (err) {
      setMeldung({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setLaeuft(false);
      setFrage(false);
    }
  };
  if (meldung?.ok) return <span className="chip on" title="Das Angebot ist bei eBay beendet; der Artikel bleibt in LEC mit allen Zahlen erhalten.">{meldung.text}</span>;
  return (
    <>
      {frage ? (
        <>
          <button type="button" className="chip" style={{ borderColor: "var(--crit)" }} disabled={laeuft} onClick={beenden}>
            {laeuft ? "Beende …" : "Wirklich bei eBay beenden?"}
          </button>
          <button type="button" className="chip" disabled={laeuft} onClick={() => setFrage(false)}>
            Abbrechen
          </button>
        </>
      ) : (
        <button type="button" className="chip" onClick={() => setFrage(true)} title="Beendet das Angebot direkt bei eBay (mit Rückfrage). Der Artikel wird zum Auslisten markiert und bleibt in LEC erhalten.">
          Beenden
        </button>
      )}
      {meldung && !meldung.ok && <span className="chip" style={{ color: "var(--crit)" }}>{meldung.text}</span>}
    </>
  );
}

function EbayActions({ row, adSatz, cardmarketPfad, hidden, busy, onToggleHidden, onToggleDelist }: { row: SortimentRow; adSatz: number | null; cardmarketPfad: string | null; hidden: boolean; busy: boolean; onToggleHidden: () => void; onToggleDelist: () => void }) {
  const l = ebayLinks(row);
  const pack = cleanTitle(row.nameRaw).pack;
  // Direktlink auf die Version mit der richtigen Seltenheit (RA01-RA05), sonst die Suche mit Warnhinweis
  const cm = cardmarketPfad ? cardmarketDirektLink(row, cardmarketPfad, pack) : cardmarketLink(row, pack);
  const cmDirekt = cardmarketPfad !== null;
  const cmHint = cardmarketHint(row);
  return (
    <div className="bd-dt-actions">
      {l.revise && (() => {
        // Preis direkt bei eBay setzen (Chris 09.12.2026) statt Link zum eBay-Formular; Vorgabe = Preis-Schritt der Preisrunde.
        const ps = rowPriceStep(row);
        const vorschlag = ps && ps.step.newPrice != null && Math.abs(ps.step.newPrice - ps.price) > 0.005 ? ps.step.newPrice : null;
        return <EbayPreisSetzen articleId={row.articleId} name={row.nameRaw} vk={row.listingVk} vorschlag={vorschlag} />;
      })()}
      {l.revise && adSatz != null && <AnzeigenSatzRegler key={`${row.articleId}-${adSatz}`} articleId={row.articleId} aktuell={adSatz} hatAngebot />}
      {l.revise ? (
        <EbayBeenden articleId={row.articleId} />
      ) : (
        <a className="chip" href={l.manage} target="_blank" rel="noopener noreferrer" title="Öffnet deine aktiven eBay-Angebote (Seller Hub), gefiltert auf diese Karte. Dort kannst du das Angebot beenden.">
          Beenden ↗
        </a>
      )}
      <a className="chip" href={l.view ?? l.search} target="_blank" rel="noopener noreferrer" title={l.view ? "Zeigt das Angebot bei eBay." : "Kein Angebot hinterlegt: sucht die Karte in deinem eBay-Shop."}>
        {l.view ? "Angebot ↗" : "eBay-Suche ↗"}
      </a>
      {cm && (
        <a
          className={`chip${cmHint.multi && !cmDirekt ? " bd-cm-multi" : ""}`}
          href={cm}
          target="_blank"
          rel="noopener noreferrer"
          title={
            cmDirekt
              ? `Öffnet direkt die Version mit Seltenheit ${cmHint.rarity ?? ""} bei Cardmarket (Sprache der Karte, ab NM).`
              : cmHint.multi
              ? `Achtung: Die Suche zeigt ${cmHint.variants} Versionen dieser Karte${cmHint.rarity ? `. Nimm nur die Version mit Seltenheit ${cmHint.rarity}` : ", achte auf die Seltenheit"} und vergleiche Bild und Nummer.`
              : `Sucht die Karte bei Cardmarket (Sprache der Karte, ab NM).${cmHint.rarity ? ` Seltenheit: ${cmHint.rarity}.` : ""}`
          }
        >
          Cardmarket{cmHint.rarity ? ` · ${cmHint.rarity}` : ""}
          {cmHint.multi && !cmDirekt ? ` · ${cmHint.variants} Versionen` : ""} ↗
        </a>
      )}
      <button
        type="button"
        className={`chip${row.delistMarkedAt ? " on" : ""}`}
        onClick={onToggleDelist}
        disabled={busy}
        title={
          row.delistMarkedAt
            ? "Vormerkung zurücknehmen."
            : `Karte zum Auslisten vormerken: sie bleibt 30 Tage in der Übersicht, danach nur noch über Suche und Filter „Zum Auslisten markiert“ (Auswertungen, Umsatz und Steuer bleiben unverändert). Bei eBay beendest du das Angebot selbst${row.ordner ? ` · ${row.ordner}` : ""}.`
        }
      >
        {row.delistMarkedAt ? "✓ Auslisten vorgemerkt" : "Auslisten vormerken"}
      </button>
      {hidden && (
        <button type="button" className="chip" onClick={onToggleHidden} disabled={busy} title="Der Artikel wurde automatisch ausgeblendet (z. B. bei eBay beendet). Wieder in die Listen aufnehmen.">
          Wieder einblenden
        </button>
      )}
      {row.delistMarkedAt && <span className="muted" style={{ fontSize: 12.5, alignSelf: "center" }}>{auslistText(row.delistMarkedAt)}</span>}
    </div>
  );
}

/**
 * Einkäufe von Hand korrigieren (Chris 24.12.2026): EK eines Einkaufs ändern oder einen Einkauf auf zwei Preise aufteilen
 * (zwei Lieferungen zu zwei Preisen zwischen zwei Abgleichen kommen sonst als ein Zugang an). Schreibt über PATCH /api/purchase/[id].
 */
function EinkaufKorrektur({ purchases, onDone }: { purchases: Detail["purchases"]; onDone: () => void }) {
  const [ek, setEk] = useState<Record<string, string>>({});
  const [teilQty, setTeilQty] = useState<Record<string, string>>({});
  const [teilEk, setTeilEk] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const num = (v: string | undefined) => Number((v ?? "").replace(",", "."));
  const senden = async (id: string, body: unknown) => {
    setBusy(true);
    setFehler(null);
    try {
      const r = await fetch(`/api/purchase/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) setFehler(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Speichern fehlgeschlagen");
      else onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="bd-sub-det">
      <summary title="EK eines erkannten Einkaufs ändern oder einen Einkauf auf zwei Preise aufteilen.">Einkäufe korrigieren ({purchases.length})</summary>
      <table className="bd-dt-t">
        <thead>
          <tr><th>Datum</th><th className="r">Stück</th><th className="r">EK</th><th>Aufteilen: Stück · EK</th></tr>
        </thead>
        <tbody>
          {purchases.map((p) => (
            <tr key={p.id}>
              <td>{day(p.date)}</td>
              <td className="r">{p.qty}</td>
              <td className="r">
                <input type="text" inputMode="decimal" size={5} placeholder={p.unitEk.toFixed(2).replace(".", ",")} value={ek[p.id] ?? ""} onChange={(e) => setEk({ ...ek, [p.id]: e.target.value })} />
                <button type="button" disabled={busy || !(num(ek[p.id]) > 0)} onClick={() => senden(p.id, { unitEk: num(ek[p.id]) })}>Setzen</button>
              </td>
              <td>
                {p.qty > 1 ? (
                  <>
                    <input type="text" inputMode="numeric" size={2} placeholder="1" value={teilQty[p.id] ?? ""} onChange={(e) => setTeilQty({ ...teilQty, [p.id]: e.target.value })} />
                    {" · "}
                    <input type="text" inputMode="decimal" size={5} placeholder="EK" value={teilEk[p.id] ?? ""} onChange={(e) => setTeilEk({ ...teilEk, [p.id]: e.target.value })} />
                    <button type="button" disabled={busy || !(num(teilQty[p.id]) >= 1) || !(num(teilEk[p.id]) > 0)} onClick={() => senden(p.id, { split: { qty: num(teilQty[p.id]), unitEk: num(teilEk[p.id]) } })}>Abteilen</button>
                  </>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {fehler && <p className="bd-none">{fehler}</p>}
    </details>
  );
}
