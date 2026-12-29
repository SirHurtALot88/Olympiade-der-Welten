"use client";

import { useMemo, useState } from "react";
import type { SortimentRow } from "@/lib/dashboard/viewModel";
import { capitalByGroup, ekOrMarketOf, lagerKapital } from "@/lib/dashboard/kennzahlen";
import { formatEuro } from "@/lib/format";
import type { LagerwertPunkt } from "@/lib/ebay/lagerwertVerlauf";

const eur = (v: number) => `${formatEuro(v)} €`;

const de1 = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/** Gebundenes Kapital und Umschlag je Ordner oder Kartenart (TODO.md Punkt 1); zeigt, wie viel Geld in Ladenhütern steckt. */
export function KapitalPanel({ rows, ebayLager }: { rows: SortimentRow[]; ebayLager?: { aktuell: LagerwertPunkt | null; davor: LagerwertPunkt | null } }) {
  const [by, setBy] = useState<"ordner" | "kartenart">("ordner");
  const [open, setOpen] = useState(false);
  const groups = useMemo(
    () =>
      capitalByGroup(
        rows.map((r) => ({
          active: r.active,
          hidden: r.hidden === true,
          stock: r.stock,
          // Ohne EK gilt der Cardmarket-Marktwert als EK (Chris, 03.12.2026: „CM ist ja unser Einkauf“).
          ek: ekOrMarketOf(r).ek,
          ekMissing: ekOrMarketOf(r).ek <= 0,
          units365: r.windows["365"]?.qty ?? 0,
          lifecycle: r.lifecycle ?? null,
          group: (by === "ordner" ? r.ordner : r.kartenart) ?? "ohne Zuordnung",
        }))
      ),
    [rows, by]
  );
  // Lagerwert zum Verkaufspreis (Chris, 03.12.2026): Bestand × Normalpreis, eine laufende eBay-Aktion herausgerechnet; daneben mit Aktionspreisen.
  const lager = useMemo(() => {
    let vk = 0;
    let aktion = 0;
    let stueck = 0;
    let artikel = 0;
    for (const r of rows) {
      if (r.hidden || r.stock <= 0 || r.listingVk == null || r.listingVk <= 0) continue;
      vk += r.stock * r.listingVk;
      aktion += r.stock * (r.salePrice ?? r.listingVk);
      stueck += r.stock;
      artikel++;
    }
    return { vk, aktion, stueck, artikel };
  }, [rows]);
  // EINE Summe zu EK mit Aufteilung (gelistet / nicht gelistet / davon Marktwert-Schätzung), dieselbe Menge wie die Kopfzeile.
  const ek = useMemo(() => lagerKapital(rows), [rows]);
  const total = groups.reduce((n, g) => n + g.capital, 0);
  const stuck = groups.reduce((n, g) => n + g.stuckCapital, 0);

  return (
    <section className="bd-grp" aria-label="Kapitalbindung">
      <button type="button" className="bd-grp-h" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="bd-grp-caret">{open ? "▾" : "▸"}</span>
        Kapitalbindung · {eur(total)} gebunden, davon {eur(stuck)} in Artikeln mit Maßnahme ({total > 0 ? Math.round((stuck / total) * 100) : 0} %)
      </button>
      {open && (
        <div>
      <div
        className="muted"
        style={{ fontSize: 12, margin: "2px 0 0 18px" }}
        title="Bestand × Normalpreis (VK aus Billbee, eine laufende eBay-Aktion herausgerechnet) über alle eingeblendeten Artikel mit Bestand. Daneben derselbe Wert mit den Aktionspreisen aus dem Kampagnenbericht, wie eBay ihn gerade zeigt."
      >
        Lagerwert zum VK: <b>{eur(lager.vk)}</b> ohne Aktion · {eur(lager.aktion)} mit Aktionspreisen · {lager.artikel.toLocaleString("de-DE")} Artikel, {lager.stueck.toLocaleString("de-DE")} Stück
      </div>
      {ebayLager?.aktuell && (
        <div
          className="muted"
          style={{ fontSize: 12, margin: "2px 0 0 18px" }}
          title="Wert der aktiven eBay-Angebote laut eBay-Daten (Preis × Menge, wie „Gesamt“ im Verkäufer-Cockpit), einmal je Woche festgehalten. Er weicht vom Lagerwert zum VK ab: eBay zählt nur aktive Angebote und deren Angebotsmenge zum aktuellen Angebotspreis, LEC den Bestand aus Billbee (auch Artikel ohne aktives Angebot) zum VK."
        >
          eBay-Wert der aktiven Angebote: <b>{eur(ebayLager.aktuell.gesamt)}</b> · {ebayLager.aktuell.angebote.toLocaleString("de-DE")} Angebote, {ebayLager.aktuell.stueck.toLocaleString("de-DE")} Stück ({new Date(ebayLager.aktuell.at).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })})
          {ebayLager.davor ? ` · Vorwoche ${eur(ebayLager.davor.gesamt)} (${ebayLager.aktuell.gesamt >= ebayLager.davor.gesamt ? "+" : "−"}${eur(Math.abs(ebayLager.aktuell.gesamt - ebayLager.davor.gesamt))})` : ""}
          {" · "}
          <a href="/sortiment/ebay-abgleich">Verlauf</a>
        </div>
      )}
      <div
        className="muted"
        style={{ fontSize: 12, margin: "2px 0 0 18px" }}
        title="Bestand × EK; wo kein EK hinterlegt ist, der Cardmarket-Marktwert (Wiederbeschaffung). Stück ohne EK und ohne Marktwert zählen nicht mit. Gelistet = der Artikel hat einen Angebotspreis."
      >
        Lagerwert zu EK: <b>{eur(ek.total)}</b> = {eur(ek.gelistet)} gelistet + {eur(ek.nichtGelistet)} nicht gelistet · davon {eur(ek.davonMarktwert)} nach Marktwert geschätzt
        {ek.ohneWertStueck > 0 ? ` · ${ek.ohneWertStueck.toLocaleString("de-DE")} Stück ohne EK und Marktwert` : ""}
      </div>
          <div style={{ display: "flex", gap: 6, margin: "6px 0" }}>
            <button type="button" className={`chip${by === "ordner" ? " on" : ""}`} onClick={() => setBy("ordner")}>
              nach Ordner
            </button>
            <button type="button" className={`chip${by === "kartenart" ? " on" : ""}`} onClick={() => setBy("kartenart")}>
              nach Kartenart
            </button>
          </div>
          <table className="bd-dt-t">
            <thead>
              <tr>
                <th>{by === "ordner" ? "Ordner" : "Kartenart"}</th>
                <th className="r">Artikel</th>
                <th className="r">Stück</th>
                <th className="r">Kapital (EK)</th>
                <th className="r">davon Maßnahme</th>
                <th className="r">Umschlag/Jahr</th>
                <th className="r">Reichweite</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.group}>
                  <td>{g.group}</td>
                  <td className="r">{g.articles}</td>
                  <td className="r">{g.units}</td>
                  <td className="r" title={g.withoutEk > 0 ? `${g.withoutEk} Artikel ohne EK fehlen in dieser Summe` : undefined}>
                    {eur(g.capital)}
                    {g.withoutEk > 0 ? " *" : ""}
                  </td>
                  <td className="r">
                    {eur(g.stuckCapital)} ({Math.round(g.stuckShare * 100)} %)
                  </td>
                  <td className="r">{g.turnsPerYear === null ? "—" : `${de1(g.turnsPerYear)}×`}</td>
                  <td className="r">{g.daysOfCover === null ? "—" : g.daysOfCover > 1500 ? "> 4 Jahre" : `${de1(g.daysOfCover / 30.4)} Mon`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bd-dt-note">Umschlag = Wareneinsatz der letzten 365 Tage ÷ gebundenes Kapital. „Maßnahme“ heißt Preis senken, Auslaufen oder Auslisten. * = Artikel ohne EK fehlen in der Summe.</p>
        </div>
      )}
    </section>
  );
}
