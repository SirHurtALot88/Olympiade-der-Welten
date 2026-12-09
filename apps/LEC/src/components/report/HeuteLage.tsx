import type { Lage } from "@/lib/report/marktZeilen";

/** Lage in einer Zeile: fünf Kacheln, ein Klick springt zum Block. Nur „Renner leer“ ist rot hinterlegt. */
export function HeuteLage({ lage }: { lage: Lage }) {
  const eur0 = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
  return (
    <div className="hx-lage">
      <a className={`hx-kpi${lage.rennerLeer > 0 ? " crit" : ""}`} href="#renner">
        <b>{lage.rennerLeer}</b>
        <span>Renner leer</span>
        <small>{lage.rennerKnapp} weitere fast leer</small>
      </a>
      <a className="hx-kpi mkt" href="#markt">
        <b>{lage.bewegt}</b>
        <span>Marktwerte bewegt</span>
        <small><span className="up">{lage.hoch} ▲</span> · <span className="down">{lage.runter} ▼</span>{lage.pruefen > 0 ? ` · ${lage.pruefen} zu prüfen` : ""}</small>
      </a>
      <a className="hx-kpi acc" href="#markt">
        <b>{lage.vorschlaege}</b>
        <span>VK-Vorschläge</span>
        <small>{lage.anheben} anheben · {lage.senken} senken</small>
      </a>
      <a className="hx-kpi warn" href="#pflicht">
        <b>{lage.ruecklage != null ? eur0(lage.ruecklage) : "–"}</b>
        <span>Rücklage Steuer</span>
        <small>{lage.steuerText}</small>
      </a>
      <a className="hx-kpi" href="#verlauf">
        <b>{lage.aenderungen14}</b>
        <span>Änderungen in 14 Tagen</span>
        <small>Verlauf unten</small>
      </a>
    </div>
  );
}
