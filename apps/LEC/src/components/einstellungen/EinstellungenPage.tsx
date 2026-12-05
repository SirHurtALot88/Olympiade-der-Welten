"use client";

import { useMemo, useState } from "react";
import type { CostSettingsValues } from "@/lib/pricing/costSettings";
import { DB_MARGIN_MIN, DB_MARGIN_OPT, totalFixedYearly, type PriceStatus, type ShopVolume } from "@/lib/pricing/costEngine";
import { PREVIEW_EXAMPLES, buildCostPreview, buildNettoSicht, compareCostModels, deriveCostFacts, type CostPreview } from "@/lib/pricing/costPreview";
import { formatEuroCents } from "@/lib/format";
import { STATUS_PILL } from "@/components/dashboard/SortimentTable";
import { AppShell } from "@/components/shell/AppShell";
import { ImportHistoryCard, type ImportBatchRow } from "./ImportHistoryCard";
import { ImageSyncCard } from "./ImageSyncCard";
import { BillbeeSyncCard } from "./BillbeeSyncCard";
import { EbayApiCard } from "./EbayApiCard";
import { MeldungenCard } from "./MeldungenCard";
import { AktualisierenCard } from "./AktualisierenCard";
import { EbayAktionCard } from "./EbayAktionCard";
import { PortoCard } from "./PortoCard";
import { EinkaufTabelleCard } from "./EinkaufTabelleCard";
import { TrafficCard } from "./TrafficCard";
import type { FeeCheckBand } from "@/lib/pricing/feeCheck";

type Unit = "eur" | "percent" | "x" | "count";

interface FieldMeta {
  key: NumKey;
  label: string;
  unit: Unit;
  /** Abgeleiteter Wert direkt neben dem Eingabefeld (z. B. die jeweils andere Zeitbasis). */
  derived?: (s: CostSettingsValues) => string;
}

interface Group {
  title: string;
  /** Erklaerung unter der Gruppe, rein informativ. */
  note?: (s: CostSettingsValues) => string;
  fields: FieldMeta[];
}

/** Nur die Zahlenfelder der Kostensaetze (die Anzeige hier rechnet mit Zahlen, nicht mit dem Schalter volumeBasedCosts). */
type NumKey = { [K in keyof CostSettingsValues]-?: CostSettingsValues[K] extends number ? K : never }[keyof CostSettingsValues];

const eur = (v: number) => `${formatEuroCents(v)} €`;

/** Fixkosten-Felder sind JAHRESwerte. Der Monatswert steht daneben, damit ein Monatspreis nicht
 * versehentlich in ein Jahresfeld wandert (95 € im Jahresfeld ist der Fehler, der monatelang
 * unentdeckt blieb). */
const yearlyField = (key: NumKey, name: string): FieldMeta => ({
  key,
  label: `${name} — € pro JAHR`,
  unit: "eur",
  derived: (s) => `= ${eur(s[key] / 12)} pro Monat`,
});

const GROUPS: Group[] = [
  {
    title: "Einkaufs-Versand",
    note: (s) =>
      s.volumeBasedCosts
        ? `Kalkulation nach Volumen: ${toDisplay(s.buyOrdersPerYear, "count")} Einkaufsbestellungen im Jahr × ${eur(s.buyShippingUnderFive)} Porto = ${eur(
            s.buyOrdersPerYear * s.buyShippingUnderFive
          )} im Jahr, geteilt durch die verkauften Stück der letzten 365 Tage (siehe Vorschau). Der Anteil unten gilt nur als Rückfall ohne Verkaufsvolumen.`
        : `Das Porto fällt je BESTELLUNG an. Einkalkuliert wird nur der eingestellte Anteil: ` +
      `${eur(s.buyShippingUnderFive)} × ${toDisplay(s.buyShippingShareFactor, "percent")} % = ${eur(
        s.buyShippingUnderFive * s.buyShippingShareFactor
      )} je Einheit. Die Staffel „ab 5 Stk“ ist derzeit ungenutzt (der Import rechnet mit 3 Stk je Bestellung).`,
    fields: [
      { key: "buyShippingUnderFive", label: "Bestellporto unter 5 Stk — € je Bestellung", unit: "eur" },
      { key: "buyOrdersPerYear", label: "Einkaufsbestellungen pro JAHR (Lexoffice-Belege hochgerechnet)", unit: "count" },
      { key: "buyShippingFive", label: "Bestellporto ab 5 Stk — € je Bestellung", unit: "eur" },
      {
        key: "buyShippingShareFactor",
        label: "Davon einkalkuliert",
        unit: "percent",
        derived: (s) => `→ ${eur(s.buyShippingUnderFive * s.buyShippingShareFactor)} je Einheit (unter 5 Stk)`,
      },
    ],
  },
  {
    title: "Versand & Verpackung nach Volumen — Einzel",
    note: (s) =>
      s.volumeBasedCosts
        ? `Versand Inland: Ø Porto je Sendung ${eur(s.shippingDomesticLow * (1 - s.shippingHighShare) + s.shippingDomesticHigh * s.shippingHighShare)} ÷ ${toDisplay(
            s.itemsPerOrder,
            "x"
          )} Artikel je Bestellung = ${eur((s.shippingDomesticLow * (1 - s.shippingHighShare) + s.shippingDomesticHigh * s.shippingHighShare) / Math.max(1, s.itemsPerOrder))} je Stück. ` +
          `Ausland bleibt außen vor (der Käufer zahlt 6,99 / 9,99 €). Verpackung: Jahreskosten geteilt durch die verkauften Stück der letzten 365 Tage. Die Artikel je Bestellung misst die App aus den Billbee-Verkäufen, sobald genug Bestellungen vorliegen.`
        : "Alter Modus: feste Stückwerte.",
    fields: [
      { key: "shippingDomesticLow", label: "Porto Inland, Standard — € je Sendung", unit: "eur" },
      { key: "shippingDomesticHigh", label: "Porto Inland, mehr Karten — € je Sendung", unit: "eur" },
      { key: "shippingHighShare", label: "Anteil Sendungen zur höheren Stufe", unit: "percent" },
      { key: "itemsPerOrder", label: "Ø Artikel je Bestellung (wird aus Billbee gemessen)", unit: "x" },
      { key: "packagingYearly", label: "Versandtaschen und Toploader — € pro JAHR", unit: "eur" },
      { key: "shippingSingle", label: "Rückfall: Versand (Brief) — € je Stück", unit: "eur" },
      { key: "packagingSingle", label: "Rückfall: Verpackung — € je Stück", unit: "eur" },
    ],
  },
  {
    title: "Versand & Verpackung — Pack",
    fields: [
      { key: "shippingPack", label: "Versand (Brief) — € je Pack", unit: "eur" },
      { key: "packagingPack", label: "Verpackung — € je Pack", unit: "eur" },
    ],
  },
  {
    title: "Einschreiben (Einwurf)",
    note: (s) =>
      `Ab einem Warenkorb von ${eur(s.registeredThreshold)} geht die Sendung per Einschreiben: ` +
      `der VK trägt dann die vollen ${eur(s.registeredCostPerShipment)}. Darunter wird der Rest der ` +
      `Marken anteilig auf die übrigen Stücke umgelegt.`,
    fields: [
      { key: "registeredCostPerShipment", label: "Kosten je Einschreiben — € je Marke", unit: "eur" },
      { key: "registeredThreshold", label: "Einschreiben ab Warenkorb — €", unit: "eur" },
      {
        key: "registeredStampsPerYear",
        label: "Marken pro JAHR — Stück",
        unit: "count",
        derived: (s) => `= ${eur(s.registeredStampsPerYear * s.registeredCostPerShipment)} Marken-Kosten pro Jahr`,
      },
    ],
  },
  {
    title: "eBay-Gebühren",
    fields: [
      { key: "ebayCommissionFixed", label: "Fixgebühr", unit: "eur" },
      { key: "ebayCommissionRate", label: "Provision", unit: "percent" },
      { key: "ebayCommissionVat", label: "USt. auf Gebühren", unit: "percent" },
      { key: "adFeeRateSingle", label: "Anzeigen Einzel (aktuell)", unit: "percent" },
      { key: "adFeeRateMin", label: "Anzeigen (Basis MIN)", unit: "percent" },
      { key: "adFeeRateGood", label: "Anzeigen (Basis GUT)", unit: "percent" },
    ],
  },
  {
    title: "Fixkosten — alle Felder in € pro JAHR",
    note: (s) =>
      `Summe ALLER Fixkostenfelder ${eur(totalFixedYearly(s))} pro Jahr = ${eur(totalFixedYearly(s) / 12)} pro Monat. ` +
      `Monatspreise × 12 eintragen — nicht den Monatspreis selbst. „Sonstige“ nimmt alle übrigen ` +
      `volumenunabhängigen Jahreskosten aus der EÜR auf (Telekommunikation, AfA, Beiträge/Versicherungen, ` +
      `Steuerberatung, Schuldzinsen, Raumkosten) — Posten ohne eigenes Feld gehören dort hinein, sonst fehlen sie.`,
    fields: [
      yearlyField("fixedYearlyEbayShop", "eBay-Shop"),
      yearlyField("fixedYearlyBillbee", "Billbee"),
      yearlyField("fixedYearlyLexoffice", "Lexoffice"),
      {
        key: "fixedYearlyPackagingLicense",
        label: "Verpackungslizenzen — € pro JAHR",
        unit: "eur",
        derived: (s) => `= ${eur(s.fixedYearlyPackagingLicense / 12)} pro Monat (echte Jahreskosten)`,
      },
      {
        key: "fixedYearlyOther",
        label: "Sonstige Fixkosten laut EÜR — € pro JAHR",
        unit: "eur",
        derived: (s) =>
          `= ${eur(s.fixedYearlyOther / 12)} pro Monat · Telekom 540 + AfA 199 + Beiträge 141 + Steuerberatung 16 + Zinsen 24 + Raumkosten 919`,
      },
    ],
  },
];

function toDisplay(value: number, unit: Unit): string {
  const v = unit === "percent" ? value * 100 : value;
  const rounded = Math.round(v * 1000) / 1000;
  return rounded.toString().replace(".", ",");
}


interface Props {
  costSettings: CostSettingsValues;
  importBatches: (Omit<ImportBatchRow, "createdAt" | "windowFrom" | "windowTo"> & {
    createdAt: string;
    windowFrom: string | null;
    windowTo: string | null;
  })[];
  authEnabled: boolean;
  /** Shopweite 365-Tage-Mengen aus dem letzten Import (null = noch kein Import). */
  shopVolume: ShopVolume | null;
  feeCheck?: FeeCheckBand[];
}

export function EinstellungenPage({ costSettings, importBatches, authEnabled, shopVolume, feeCheck }: Props) {
  const [loggingOut, setLoggingOut] = useState(false);

  // Reine Anzeige (Chris, 13.10.: "dort soll nichts per Hand eingepflegt werden").
  // Die Kostensaetze kommen aus der aktiven, versionierten DB-Version bzw. den
  // Defaults in lib/pricing/costSettings.ts und werden per Code/Datei gepflegt.
  const parsed = costSettings;

  // Live-Vorschau: dieselben Engine-Funktionen und dieselbe Shop-Menge wie Dashboard/Sortiment
  // (siehe lib/pricing/costPreview.ts) -- die Vorschau darf der App nicht widersprechen.
  const previews = useMemo(
    () => PREVIEW_EXAMPLES.map((ex) => buildCostPreview(ex, parsed, shopVolume)),
    [parsed, shopVolume]
  );
  const nettoSichten = useMemo(
    () => PREVIEW_EXAMPLES.map((ex) => buildNettoSicht(ex, parsed, shopVolume)).filter((n): n is NonNullable<typeof n> => n !== null),
    [parsed, shopVolume]
  );
  const facts = useMemo(() => deriveCostFacts(parsed, shopVolume), [parsed, shopVolume]);
  const comparison = useMemo(() => (shopVolume ? compareCostModels(PREVIEW_EXAMPLES[0], parsed, shopVolume) : null), [parsed, shopVolume]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <AppShell
      title="Einstellungen"
      subtitle="Kostensätze der Preis-Engine, Datenstand, Konto"
      footer={<span>Reine Anzeige. Kostensätze werden per Datei/Code gepflegt, nicht hier.</span>}
    >
      <section className="grid-2" style={{ alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {GROUPS.map((g) => (
            <div key={g.title} className="card" style={{ padding: "14px 16px 16px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>{g.title}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {g.fields.map((f) => (
                  <div key={f.key}>
                    <label style={{ fontSize: 11, color: "var(--faint)", fontWeight: 600 }}>
                      {f.label}
                      {f.unit === "percent" && " (%)"}
                      {f.unit === "x" && " (×)"}
                    </label>
                    <div className="num" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      {f.unit === "eur" ? eur(parsed[f.key]) : toDisplay(parsed[f.key], f.unit)}
                    </div>
                    {f.derived && (
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{f.derived(parsed)}</div>
                    )}
                  </div>
                ))}
              </div>
              {g.note && <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--muted)" }}>{g.note(parsed)}</div>}
            </div>
          ))}

        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <h3>
              Abgeleitete Werte <span className="r">zum Gegenrechnen</span>
            </h3>
            <div className="calc" style={{ margin: "6px 16px 16px" }}>
              <div className="row tot" style={{ fontSize: 15, borderTop: "none", marginTop: 0 }}>
                <span>Fixkosten ALLER Felder pro Jahr</span>
                <span>{eur(facts.fixedYearlyTotal)}</span>
              </div>
              <div className="row">
                <span className="muted">= pro Monat</span>
                <span>{eur(facts.fixedMonthlyTotal)}</span>
              </div>
              <div className="row">
                <span className="muted">Verkaufte Stück, letzte 365 Tage (Import)</span>
                <span>{facts.shopUnits !== null ? facts.shopUnits.toLocaleString("de-DE") : "kein Import"}</span>
              </div>
              <div className="row tot" style={{ fontSize: 15 }}>
                <span>
                  Fixkosten je Stück
                  <div style={{ fontWeight: 500, fontSize: 11, color: "var(--muted)" }}>
                    {facts.fixedPerUnit !== null
                      ? `${eur(facts.fixedYearlyTotal)} ÷ ${facts.shopUnits?.toLocaleString("de-DE")} Stück — gegen die EÜR prüfbar`
                      : "erst nach einem Import berechenbar"}
                  </div>
                </span>
                <span>{facts.fixedPerUnit !== null ? eur(facts.fixedPerUnit) : "—"}</span>
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <span className="muted">Einschreiben-Marken pro Jahr</span>
                <span>{eur(facts.registeredYearlyCost)}</span>
              </div>
              <div className="row">
                <span className="muted">Stück ab {eur(parsed.registeredThreshold)} (tragen volle Marke)</span>
                <span>
                  {facts.unitsAtOrAboveThreshold !== null ? facts.unitsAtOrAboveThreshold.toLocaleString("de-DE") : "—"}
                </span>
              </div>
              <div className="row tot">
                <span>Einschreiben je Stück unter der Schwelle</span>
                <span>{facts.registeredRateBelow !== null ? eur(facts.registeredRateBelow) : "—"}</span>
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <span className="muted">Einkaufs-Versand je Einheit (unter 5 Stk / ab 5 Stk)</span>
                <span>
                  {eur(facts.buyShippingEffectiveUnderFive)} / {eur(facts.buyShippingEffectiveFive)}
                </span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3>
              Live-Vorschau <span className="r">unter und über {eur(parsed.registeredThreshold)}</span>
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "6px 16px 16px" }}>
              {previews.map((pv) => (
                <PreviewColumn key={pv.example.label} pv={pv} parsed={parsed} />
              ))}
            </div>
            <div style={{ margin: "0 16px 16px", fontSize: 11, color: "var(--faint)" }}>
              Gleiche Rechnung wie Dashboard und Sortiment: shopweite Fixkosten, Einschreiben nach VK,
              Korridor inkl. Deckungsbeitrags-Grenze. Diese Vorschau ist brutto wie die eBay-Rechnung (bis 31.12.2026).
            </div>
            {nettoSichten.length > 0 && (
              <div style={{ margin: "0 16px 16px" }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Ab 2027 netto (19 % Umsatzsteuer)</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
                  Gleiche Beispiele mit Regelbesteuerung: Gebühren, Verpackung und Einkauf ohne Vorsteuer, Marge auf den Nettoumsatz. Links brutto zum Abgleich mit eBay.
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {nettoSichten.map((n) => (
                    <table key={n.example.label} className="bd-dt-t" style={{ minWidth: 0, fontSize: 12 }}>
                      <thead>
                        <tr>
                          <th>{n.example.label} (VK {eur(n.example.vk)})</th>
                          <th className="r">brutto</th>
                          <th className="r">ab 2027 netto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {n.rows.map((r) => {
                          const f = (v: number) => (r.unit === "pct" ? `${(v * 100).toFixed(1).replace(".", ",")} %` : eur(v));
                          return (
                            <tr key={r.label}>
                              <td>{r.label}</td>
                              <td className="r">{r.label === "Umsatzsteuer im VK" ? "—" : f(r.brutto)}</td>
                              <td className="r">{f(r.netto)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="card" style={{ padding: "15px 16px 16px" }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Betriebszahlen je Jahr</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Einkäufe, Verkäufe, Versand und der eBay-Kostenvergleich stehen jetzt unter <a href="/cockpit">Finanzen</a> (am Ende, eingeklappt).
            </div>
          </div>

          {comparison && (
            <div className="card" style={{ padding: "15px 16px 16px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Nebenkosten je Stück: feste Werte gegen Kalkulation nach Volumen</div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
                Beispiel {PREVIEW_EXAMPLES[0].label.toLowerCase()} (VK {eur(PREVIEW_EXAMPLES[0].vk)}), bei {shopVolume?.units365d.toLocaleString("de-DE")} verkauften Stück in 365 Tagen. „Alt“ sind die festen Stückwerte, „neu“ die
                Jahreskosten geteilt durch das echte Verkaufsvolumen. Aktiv ist: {parsed.volumeBasedCosts ? "neu (nach Volumen)" : "alt (feste Werte)"}.
              </div>
              <table className="bd-dt-t" style={{ minWidth: 0 }}>
                <thead>
                  <tr><th>Posten</th><th className="r">alt</th><th className="r">neu</th></tr>
                </thead>
                <tbody>
                  {comparison.rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td className="r">{eur(r.oldValue)}</td>
                      <td className="r">{eur(r.newValue)}</td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700 }}>
                    <td>Nebenkosten ohne EK</td>
                    <td className="r">{eur(comparison.oldTotal)}</td>
                    <td className="r">{eur(comparison.newTotal)}</td>
                  </tr>
                  <tr>
                    <td>Empfohlener Mindestpreis (VK-MIN)</td>
                    <td className="r">{eur(comparison.oldVkMin)}</td>
                    <td className="r">{eur(comparison.newVkMin)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {feeCheck && (
            <div className="card" style={{ padding: "15px 16px 16px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>eBay-Gebührensatz: echt gegen Modell</div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
                Echt = Gebühren / Umsatz aus deinen eBay-Verkaufsberichten, Modell = Formel aus den Kostensätzen oben. Weicht es deutlich ab, stimmen Provision oder Werbesatz nicht mehr.
              </div>
              <table className="bd-dt-t" style={{ minWidth: 0 }}>
                <thead>
                  <tr><th>Preisband</th><th className="r">Stück</th><th className="r">echt</th><th className="r">Modell</th></tr>
                </thead>
                <tbody>
                  {feeCheck.map((b) => (
                    <tr key={b.label}>
                      <td>{b.label}</td>
                      <td className="r">{b.units.toLocaleString("de-DE")}</td>
                      <td className="r">{b.actualRate != null ? `${(b.actualRate * 100).toFixed(1).replace(".", ",")} %` : "—"}</td>
                      <td className="r">{(b.modelRate * 100).toFixed(1).replace(".", ",")} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <ImportHistoryCard batches={importBatches} />

          <BillbeeSyncCard />

          <EbayApiCard />

          <AktualisierenCard />

          <MeldungenCard />

          <EbayAktionCard />

          <PortoCard />
          <EinkaufTabelleCard />
          <TrafficCard />

          <ImageSyncCard />

          <div className="card" style={{ padding: "15px 16px 16px" }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>Konto</div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 12 }}>
              Zugangsschutz:{" "}
              <span className={authEnabled ? "up" : undefined} style={{ fontWeight: 600 }}>
                {authEnabled ? "aktiv" : "deaktiviert (Entwicklung)"}
              </span>
            </div>
            {authEnabled && (
              <button
                type="button"
                className="chip c-crit"
                disabled={loggingOut}
                onClick={handleLogout}
                style={{ padding: "8px 16px" }}
              >
                {loggingOut ? "Abmelden …" : "Abmelden"}
              </button>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}

function PreviewColumn({ pv, parsed }: { pv: CostPreview; parsed: CostSettingsValues }) {
  const { example, hk, corridor } = pv;
  const pill = pillFor(pv.status);
  const pct = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")} %`;
  return (
    <div className="calc" style={{ margin: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
        {example.label}: EK {eur(example.ek)} · VK {eur(example.vk)}
        <div style={{ fontWeight: 500, fontSize: 11, color: "var(--muted)" }}>
          {example.vk >= parsed.registeredThreshold
            ? `über der Schwelle (${eur(parsed.registeredThreshold)})`
            : `unter der Schwelle (${eur(parsed.registeredThreshold)})`}
        </div>
      </div>
      <div className="row">
        <span className="muted">EK</span>
        <span>{eur(hk.ek)}</span>
      </div>
      <div className="row">
        <span className="muted">+ Einkaufs-Versand{parsed.volumeBasedCosts ? " (nach Volumen)" : ` (${toDisplay(parsed.buyShippingShareFactor, "percent")} % Porto)`}</span>
        <span>{eur(hk.buyShipping)}</span>
      </div>
      <div className="row">
        <span className="muted">+ Versand</span>
        <span>{eur(hk.shipping)}</span>
      </div>
      <div className="row">
        <span className="muted">+ Einschreiben</span>
        <span>{eur(hk.registeredMail)}</span>
      </div>
      <div className="row">
        <span className="muted">+ Verpackung</span>
        <span>{eur(hk.packaging)}</span>
      </div>
      <div className="row">
        <span className="muted">+ Fixkosten-Anteil</span>
        <span>{eur(hk.fixedCostShare)}</span>
      </div>
      <div className="row tot">
        <span>= HK Vollkosten</span>
        <span>{eur(hk.total)}</span>
      </div>
      <div className="row">
        <span className="muted">HK ohne Fixkosten</span>
        <span>{eur(pv.hkContribution)}</span>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <span className="muted">eBay-Kosten bei diesem VK</span>
        <span>{eur(corridor.currentVkFees.total)}</span>
      </div>
      <div className="row">
        <span className="muted">Marge vor / nach Fixkosten</span>
        <span>
          {pct(pv.contributionMargin)} / {pct(pv.fullMargin)}
        </span>
      </div>
      <div className="row tot" style={{ color: "var(--crit)" }}>
        <span>Deckungsbeitrags-Grenze (darunter Verlust)</span>
        <span>{eur(corridor.vkContribution)}</span>
      </div>
      <div className="row tot" style={{ color: "var(--good)" }}>
        <span>VK-Preis MIN ({pct(DB_MARGIN_MIN)} Deckungsbeitrag)</span>
        <span>{eur(corridor.vkMin)}</span>
      </div>
      <div className="row tot" style={{ color: "var(--accent-ink)" }}>
        <span>VK-Preis GUT ({pct(DB_MARGIN_OPT)} Deckungsbeitrag)</span>
        <span>{eur(corridor.vkGood)}</span>
      </div>
      <div style={{ marginTop: 8 }}>
        <span className={`pill ${pill.cls}`}>
          <span className="dot" />
          {pill.label}
        </span>
      </div>
    </div>
  );
}

function pillFor(status: PriceStatus) {
  return STATUS_PILL[status];
}
