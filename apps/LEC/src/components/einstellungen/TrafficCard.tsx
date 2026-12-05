"use client";

import { useEffect, useState } from "react";
import type { CampaignPlan, PlanItem } from "@/lib/traffic/campaignApply";
import type { CampaignSummary } from "@/lib/traffic/campaign";

const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

const dayFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });
const day = (iso: string) => dayFmt.format(new Date(iso));
const pct1 = (rate: number) => `${(Math.round(rate * 1000) / 10).toLocaleString("de-DE")} %`;
const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** Letzter Stand des Imports aus GET /api/traffic-import. */
interface State {
  at: string | null;
  from: string | null;
  days: number | null;
  articles: number;
  lastImport: { appliedAt: string; undone: boolean; ended: number; relisted: number; hidden: number; assigned: number; measuredAdRate: number | null } | null;
  adPercent: number;
  /** Alter des Berichts in Tagen zum Zeitpunkt des Ladens. */
  ageDays: number;
}

type Reply = Partial<CampaignPlan> & { error?: string; format?: string; step?: string; short?: boolean; message?: string; summary?: CampaignSummary; total?: number; matched?: number; unmatched?: number; ended?: number; relisted?: number; endedSkipped?: string | null };

/** Kachel mit Zahl, aufklappbar mit den ersten Titeln. */
function Tile({ label, n, items, hint }: { label: string; n: number; items: PlanItem[]; hint?: string }) {
  const [open, setOpen] = useState(false);
  const canOpen = items.length > 0;
  return (
    <div style={{ flex: "1 1 130px", minWidth: 120, border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", background: "var(--panel2)" }} title={hint}>
      <button type="button" disabled={!canOpen} onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ all: "unset", cursor: canOpen ? "pointer" : "default", display: "block", width: "100%" }}>
        <div style={{ fontSize: 11, color: "var(--muted)" }}>
          {canOpen ? (open ? "▾ " : "▸ ") : ""}
          {label}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{n.toLocaleString("de-DE")}</div>
      </button>
      {open && (
        <ul style={{ margin: "6px 0 0", padding: "0 0 0 16px", fontSize: 11.5, lineHeight: 1.45, maxHeight: 220, overflow: "auto" }}>
          {items.map((it) => (
            <li key={it.itemId} title={it.itemId}>
              {it.title}
              {it.detail && <span style={{ color: "var(--muted)" }}> · {it.detail}</span>}
            </li>
          ))}
          {n > items.length && <li style={{ listStyle: "none", marginLeft: -16, color: "var(--muted)" }}>… und {(n - items.length).toLocaleString("de-DE")} weitere</li>}
        </ul>
      )}
    </div>
  );
}

/** Gemessener Anzeigensatz mit Knopf „als Anzeigensatz übernehmen“ (Review 02.12., T8). */
function MeasuredRate({ rate, current, onApply }: { rate: number; current: number; onApply: () => void }) {
  const measured = Math.round(rate * 1000) / 10;
  return (
    <div style={{ fontSize: 12, margin: "10px 0 0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span>
        Gemessener Anzeigensatz: <b>{pct1(rate)}</b> vom Umsatz (Anzeigengebühren geteilt durch Anzeigenumsatz plus organische Stück mal Preis). Eingestellt: {current.toLocaleString("de-DE")} %.
      </span>
      {measured !== current && (
        <button type="button" style={btn} onClick={onApply}>
          als Anzeigensatz übernehmen
        </button>
      )}
    </div>
  );
}

function serverFehler(status: number): string {
  if (status === 502 || status === 503 || status === 504) return `Der Server war gerade nicht erreichbar (HTTP ${status}), meist ein laufendes Update. In ein, zwei Minuten noch einmal versuchen.`;
  if (status === 413) return "Die Datei ist zu groß für den Server (HTTP 413).";
  if (status === 401 || status === 403) return `Nicht angemeldet (HTTP ${status}). Seite neu laden und anmelden.`;
  return `Der Server hat die Datei nicht verarbeitet (HTTP ${status}). Bitte noch einmal versuchen; bleibt es so, Bescheid geben.`;
}

/** eBay-Kampagnenbericht (oder der ältere Traffic-Bericht) einlesen: erst Vorschau, dann Übernehmen; Aufrufe, Verkäufe und Anzeigenkosten je Angebot, beendete Angebote und die Sterne im Sortiment. */
export function TrafficCard() {
  const [state, setState] = useState<State | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [preview, setPreview] = useState<Reply | null>(null);
  const [done, setDone] = useState<Reply | null>(null);

  const load = () =>
    fetch("/api/traffic-import")
      .then((r) => r.json())
      .then((d: Omit<State, "ageDays">) => setState({ ...d, ageDays: d.at ? (Date.now() - new Date(d.at).getTime()) / 86_400_000 : 0 }))
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);

  async function post(step: string, body: string): Promise<{ ok: boolean; d: Reply | null }> {
    const r = await fetch(`/api/traffic-import?step=${step}`, { method: "POST", headers: { "content-type": "text/plain" }, body });
    const d = (await r.json().catch(() => null)) as Reply | null;
    // Keine JSON-Antwort (zum Beispiel 502 während eines Updates oder 413): den Grund nennen statt nur „nicht gelesen“.
    if (!d) return { ok: false, d: { error: serverFehler(r.status) } as Reply };
    return { ok: r.ok, d };
  }

  async function choose(file: File) {
    setBusy(true);
    setMsg(null);
    setPreview(null);
    setDone(null);
    setText(null);
    try {
      const body = await file.text();
      const { ok, d } = await post("preview", body);
      if (!ok || !d) setMsg(d?.error ?? "Datei nicht gelesen.");
      else {
        setPreview(d);
        if (!d.short) setText(body);
      }
    } catch {
      setMsg("Keine Verbindung zum Server. Netz prüfen und noch einmal versuchen.");
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    if (!text) return;
    setBusy(true);
    setMsg(null);
    try {
      const { ok, d } = await post("apply", text);
      if (ok && d) {
        setDone(d);
        setPreview(null);
        setText(null);
        load();
      } else setMsg(d?.error ?? "Import fehlgeschlagen.");
    } catch {
      setMsg("Import fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    setBusy(true);
    try {
      const { ok, d } = await post("undo", "");
      const u = d as { unhidden?: number; reset?: number; restored?: number; error?: string } | null;
      setMsg(ok && u ? `Rückgängig: ${u.unhidden ?? 0} Artikel wieder eingeblendet, ${u.reset ?? 0} Beendet-Markierungen zurückgesetzt${u.restored ? `, ${u.restored} Artikelnummern wiederhergestellt` : ""}.` : (u?.error ?? "Rückgängig fehlgeschlagen."));
      if (ok) setDone(null);
      load();
    } catch {
      setMsg("Rückgängig fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function adoptRate(rate: number) {
    const adPercent = Math.round(rate * 1000) / 10;
    setBusy(true);
    try {
      const r = await fetch("/api/ebay-promo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ adPercent }) });
      setMsg(r.ok ? `Anzeigensatz auf ${adPercent.toLocaleString("de-DE")} % gesetzt (gilt für die Bestellungen).` : "Anzeigensatz nicht gespeichert.");
      if (r.ok) load();
    } catch {
      setMsg("Anzeigensatz nicht gespeichert.");
    } finally {
      setBusy(false);
    }
  }

  const ageDays = state?.ageDays ?? 0;
  const old = ageDays > 100;
  const stale = ageDays >= 35 && !old;
  const adCurrent = state?.adPercent ?? 8.5;
  const li = state?.lastImport;
  const campaign = preview?.format === "kampagne" && !preview.short ? preview : null;

  return (
    <div className="card" id="traffic-bericht" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>eBay-Kampagnenbericht</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Seller Hub → Marketing → Kampagnen → „Kampagne für Alle“ → Bericht auf Angebotsebene herunterladen (CSV), am besten die letzten 90 Tage. LEC zeigt zuerst eine Vorschau und übernimmt erst nach „Übernehmen“: Impressions, Aufrufe, Klickrate und Conversion mit Sternen im Sortiment, die Anzeigenkosten je Artikel, beendete Angebote werden ausgeblendet (Status „Beendet/Entfernt“). Einmal im Monat neu hochladen. Berichte unter 60 Tagen (Anzeigen-Test) werden nur ausgewertet, nicht gespeichert.
      </div>
      <div style={{ fontSize: 12, marginBottom: 10 }}>
        {state?.at ? (
          <>
            Stand: Bericht {state.from ? `${day(state.from)} bis ` : "bis "}
            {day(state.at)}
            {state.days ? ` (${state.days} Tage)` : ""}, {state.articles.toLocaleString("de-DE")} Artikel.
            {old && <b style={{ color: "var(--warn)" }}> Zu alt, wird nicht mehr verwendet.</b>}
            {stale && <b style={{ color: "var(--warn)" }}> Schon {Math.floor(ageDays)} Tage alt: bitte neu hochladen.</b>}
          </>
        ) : (
          "Noch kein Bericht eingelesen."
        )}
      </div>
      <label style={{ ...btn, display: "inline-block", opacity: busy ? 0.6 : 1 }}>
        {busy ? "Arbeitet …" : "CSV auswählen"}
        <input type="file" accept=".csv,text/csv" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && choose(e.target.files[0])} />
      </label>

      {preview?.short && (
        <div style={{ fontSize: 12, marginTop: 12, lineHeight: 1.5 }}>
          <b>{preview.message}</b>
          {preview.summary && (
            <div style={{ marginTop: 6 }}>
              {preview.summary.rows.toLocaleString("de-DE")} Angebote, Anzeigen: {preview.summary.adImpressions.toLocaleString("de-DE")} Impressions, {preview.summary.adClicks.toLocaleString("de-DE")} Klicks, {preview.summary.adSold} verkauft, organisch {preview.summary.organicSold} verkauft. Anzeigenumsatz {eur(preview.summary.adRevenue)}, Gebühren {eur(preview.summary.adFees)}
              {preview.summary.adFeeShare != null ? ` (${pct1(preview.summary.adFeeShare)} vom Anzeigenumsatz)` : ""}.
              {preview.summary.measuredAdRate != null && <MeasuredRate rate={preview.summary.measuredAdRate} current={adCurrent} onApply={() => adoptRate(preview.summary!.measuredAdRate as number)} />}
            </div>
          )}
        </div>
      )}

      {campaign && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
            Vorschau: {campaign.periodStart ? `${day(campaign.periodStart)} bis ` : "bis "}
            {campaign.periodEnd ? day(campaign.periodEnd) : "?"}
            {campaign.days ? ` · ${campaign.days} Tage` : ""} · {campaign.total?.toLocaleString("de-DE")} Angebote
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Tile label="aktiv" n={campaign.activeRows ?? 0} items={campaign.lists?.active ?? []} hint="Aktive Angebote: nur diese werden getrackt." />
            <Tile label="neu beendet" n={campaign.ended ?? 0} items={campaign.lists?.ended ?? []} hint="Werden ausgeblendet; „Rückgängig“ blendet sie wieder ein." />
            <Tile label="wieder gelistet" n={campaign.relisted ?? 0} items={campaign.lists?.relisted ?? []} hint="Waren als beendet markiert, stehen wieder als aktiv im Bericht." />
            <Tile label="neu zugeordnet" n={campaign.assigned ?? 0} items={campaign.lists?.assigned ?? []} hint="Neue eBay-Artikelnummer, über Set-Code, Seltenheit und Pack-Menge einem Artikel zugeordnet." />
            <Tile label="nicht zugeordnet" n={campaign.unmatchedActive ?? 0} items={campaign.lists?.unmatched ?? []} hint="Aktive Angebote ohne passenden Artikel in LEC (Packs und andere Spiele)." />
            <Tile label="Aktionspreise" n={campaign.sale ?? 0} items={campaign.lists?.sale ?? []} hint="Berichtspreis unter dem VK am Berichtsende." />
          </div>
          {campaign.days != null && campaign.days < 85 && <div style={{ fontSize: 12, marginTop: 8, color: "var(--warn)" }}>Der Zeitraum ist kürzer als 90 Tage: Texte, Schwellen und Verkäufe im Sortiment rechnen mit {campaign.days} Tagen.</div>}
          {!campaign.enough && <div style={{ fontSize: 12, marginTop: 8, color: "var(--warn)" }}>Weniger als 100 Zeilen: beendete Angebote werden nicht erkannt.</div>}
          {campaign.measuredAdRate != null && <MeasuredRate rate={campaign.measuredAdRate} current={adCurrent} onApply={() => adoptRate(campaign.measuredAdRate as number)} />}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button type="button" style={{ ...btn, background: "var(--accent, var(--panel2))" }} disabled={busy} onClick={commit}>
              Übernehmen
            </button>
            <button
              type="button"
              style={btn}
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setText(null);
              }}
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {preview?.format === "traffic" && (
        <div style={{ marginTop: 12, fontSize: 12 }}>
          Vorschau (älterer Traffic-Bericht): {preview.matched} von {preview.total} Angeboten zugeordnet. Beendete Angebote werden aus dem Fehlen im Bericht erkannt.
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button type="button" style={btn} disabled={busy} onClick={commit}>
              Übernehmen
            </button>
            <button type="button" style={btn} disabled={busy} onClick={() => { setPreview(null); setText(null); }}>
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {done && (
        <div style={{ fontSize: 12, marginTop: 12, lineHeight: 1.5 }}>
          {done.format === "kampagne" ? (
            <>
              Übernommen: {done.activeRows ?? 0} aktive Angebote (nur diese werden getrackt), {done.matched} von {done.total} Angeboten zugeordnet.
              {done.assigned ? ` ${done.assigned} neu zugeordnet.` : ""}
              {done.ended ? ` ${done.ended} beendete Angebote erkannt und ausgeblendet.` : ""}
              {done.relisted ? ` ${done.relisted} wieder gelistet.` : ""}
              {(done.unmatchedActive ?? 0) > 0 && (
                <details style={{ marginTop: 6 }}>
                  <summary style={{ cursor: "pointer" }}>{done.unmatchedActive} aktive Angebote im Bericht ohne passenden Artikel in LEC (Titel passt zu keinem Billbee-Artikel, z. B. neu eingestellt oder nicht in Billbee angelegt; sie werden nicht getrackt)</summary>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 16, maxHeight: 220, overflow: "auto" }}>
                    {(done.unmatchedTitles ?? []).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                    {(done.unmatchedActive ?? 0) > (done.unmatchedTitles?.length ?? 0) && <li style={{ listStyle: "none", marginLeft: -16, color: "var(--muted)" }}>… und {((done.unmatchedActive ?? 0) - (done.unmatchedTitles?.length ?? 0)).toLocaleString("de-DE")} weitere</li>}
                  </ul>
                </details>
              )}
              {done.measuredAdRate != null && <MeasuredRate rate={done.measuredAdRate} current={adCurrent} onApply={() => adoptRate(done.measuredAdRate as number)} />}
            </>
          ) : (
            <>
              {done.matched} von {done.total} Angeboten zugeordnet{done.unmatched ? `, ${done.unmatched} ohne passende eBay-Artikelnummer in LEC` : ""}.{done.ended ? ` ${done.ended} beendete Angebote erkannt und ausgeblendet.` : ""}
              {done.relisted ? ` ${done.relisted} wieder gelistet.` : ""}
              {done.endedSkipped ? ` ${done.endedSkipped}.` : ""}
            </>
          )}
        </div>
      )}

      {li && !li.undone && (li.hidden > 0 || li.assigned > 0) && (
        <div style={{ fontSize: 12, marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span>
            Letzter Import ({day(li.appliedAt)}): {li.hidden} Artikel ausgeblendet{li.assigned ? `, ${li.assigned} neu zugeordnet` : ""}.
          </span>
          <button type="button" style={btn} disabled={busy} onClick={undo}>
            Rückgängig
          </button>
        </div>
      )}
      {msg && <div style={{ fontSize: 12, marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
