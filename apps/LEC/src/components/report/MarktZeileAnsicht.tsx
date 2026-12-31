"use client";

import { useState } from "react";
import { liegezeitText, type MarktZeile } from "@/lib/report/marktZeilen";
import { eur, pctText, sgn } from "./heuteFormat";
import type { VkStatus } from "./useVkUebernehmen";
import { ArtikelLink } from "./HeuteArtikel";

/** Kartenbild 59×86 aus `/api/article-image/<id>`, ohne Bild eine neutrale Platzhalter-Kachel. */
export function KartenBild({ id, version, className }: { id: string; version: string | null; className?: string }) {
  if (!version) return <div className={`hx-ph${className ? ` ${className}` : ""}`} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`hx-ph hx-img${className ? ` ${className}` : ""}`} src={`/api/article-image/${encodeURIComponent(id)}?v=${encodeURIComponent(version)}`} width={59} height={86} loading="lazy" alt="" />;
}

function Kurve({ werte, steigt }: { werte: number[]; steigt: boolean }) {
  if (werte.length < 2) return null;
  const lo = Math.min(...werte);
  const sp = Math.max(...werte) - lo || 1;
  const pts = werte.map((v, i) => `${((i / (werte.length - 1)) * 100).toFixed(1)},${(27 - ((v - lo) / sp) * 22).toFixed(1)}`).join(" ");
  return (
    <svg className="hx-sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={steigt ? "var(--good)" : "var(--crit)"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Eine Zeile „Marktwert bewegt“; links und in der Tagesliste des Verlaufs dieselbe Form. */
/** Preisstufe x,99 (Euro-Schritte). */
const stufe = (n: number) => Math.max(0.99, Math.floor(n + 0.011) - 0.01);

export function MarktZeileAnsicht({ z, ohneHaken, haken, onHaken, status, onVk, hakenBusy }: { z: MarktZeile; ohneHaken?: boolean; haken?: boolean; onHaken?: (v: boolean) => void; status?: VkStatus; onVk?: (preis: number) => void; hakenBusy?: boolean }) {
  // Zielpreis je Zeile: Vorschlag, sonst der jetzige VK; mit −/+ in Euro-Schritten anpassen und ohne Rückfrage setzen (Chris 09.12.2026).
  const [ziel, setZiel] = useState<number | null>(z.vorschlag ?? (z.vk != null ? stufe(z.vk) : null));
  const abw = z.abweichung;
  const up = abw ? abw === "zu_guenstig" : z.diffEur > 0;
  const cls = up ? "up" : "down";
  const erledigt = haken ?? z.erledigt;
  const ok = status?.art === "ok";
  const anders = z.vk != null && ziel != null && Math.abs(ziel - z.vk) > 0.005;
  const vk =
    z.vk == null || ziel == null || z.pruefen ? (
      <span className="hx-passt">{z.grund}</span>
    ) : (
      <>
        <span className="hx-paar">
          <span className="hx-vkalt">{eur(z.vk)}</span>
          <span className="hx-pf">→</span>
          <button type="button" className="hx-step" aria-label="1 € weniger" disabled={ziel <= 0.99 || status?.art === "laeuft"} onClick={() => setZiel(stufe(ziel - 1))}>−</button>
          <span className={`hx-neu${anders ? " hx-vor" : " hx-leicht"}`}>{eur(ziel)}</span>
          <button type="button" className="hx-step" aria-label="1 € mehr" disabled={status?.art === "laeuft"} onClick={() => setZiel(stufe(ziel + 1))}>+</button>
        </span>
        <span className="hx-unter">{z.grund}</span>
      </>
    );
  const aktion = z.pruefen ? (
    <ArtikelLink className="hx-btn hx-warnbtn" id={z.articleId} title="öffnet den Artikel zum Prüfen der Zuordnung">Zuordnung prüfen</ArtikelLink>
  ) : ok ? (
    <span className="hx-btn hx-fertig">✓ übernommen</span>
  ) : anders && onVk ? (
    <button type="button" className="hx-btn hx-acc" disabled={status?.art === "laeuft"} onClick={() => onVk(ziel!)} title="Setzt den Preis sofort bei eBay (nur den Preis, nie den Bestand)">{status?.art === "laeuft" ? (status.text ? "Prüfe …" : "Setze …") : "VK setzen"}</button>
  ) : z.stock === 0 ? (
    <a className="hx-btn hx-leise" href="#renner">zum Renner →</a>
  ) : (
    <span className="hx-faint hx-klein">nichts zu tun</span>
  );
  return (
    <div className={`hx-row${z.pruefen ? " hx-pruefen" : ""}${erledigt || ok ? " hx-erledigt" : ""}`}>
      <input className="hx-chk" type="checkbox" title="Gecheckt: durchstreichen, nach dem Neuladen weg, bis sich der Marktwert erneut um 10 % bewegt" aria-label={`${z.name} abhaken`} checked={erledigt} disabled={hakenBusy} style={ohneHaken ? { visibility: "hidden" } : undefined} onChange={(e) => onHaken?.(e.target.checked)} />
      <KartenBild id={z.articleId} version={z.bild} />
      <div className="hx-name">
        <ArtikelLink id={z.articleId}>{z.name}</ArtikelLink>
        <small>
          {z.setCode && <span className="hx-code">{z.setCode}</span>}
          {z.rarity ? ` · ${z.rarity}` : ""}
          {z.cm && <> · <a className="hx-cm" href={z.cm} target="_blank" rel="noopener noreferrer" title="Karte bei Cardmarket prüfen (Sprache der Karte, ab NM)">CM ↗</a></>}
          {z.renner && <span className="hx-rennertag"> · Renner</span>}
          {z.pruefen && <> · <span className="hx-pill warn">prüfen: evtl. falsche Cardmarket-Zuordnung</span></>}
          {z.gemeldet && <> · <span className="hx-pill mkt">gemeldet</span></>}
        </small>
      </div>
      <div className={`hx-stk${z.stock === 0 ? " null" : ""}`}>
        <b>{z.stock}</b>
        <small>{z.stock === 0 ? "leer" : "Stück"}</small>
      </div>
      <div className="hx-spark"><Kurve werte={z.kurve} steigt={up} /></div>
      <div className="hx-mw">
        <span className="hx-paar">
          {!abw && <span className="hx-alt" title={z.seit ? `Stand vom ${z.seit.slice(8, 10)}.${z.seit.slice(5, 7)}.` : undefined}>{eur(z.vorher)}</span>}
          {!abw && <span className="hx-pf">→</span>}
          <span className="hx-neu" title={abw ? "Marktwert heute" : undefined}>{eur(z.nachher)}</span>
        </span>
        <span className="hx-unter">
          <b className="hx-ek" title={z.ek != null ? "Letzter EK als Vergleich zum Marktwert" : "Kein EK bekannt (weder in Billbee noch bei den Einkäufen)"}>EK {z.ek != null ? eur(z.ek) : "–"}</b>
          {" · "}
          {z.trend != null ? `Ø 30 ${pctText(z.trend)}` : "kein Ø 30"}
        </span>
      </div>
      {abw ? (
        <div className={`hx-diff ${cls}`}>
          <b>{abw === "zu_guenstig" ? "zu günstig" : "zu teuer"}</b>
          <small title={`VK ${pctText(z.pct)} zur VK-Formel${z.ohneVerkaufTage != null ? `, ${z.ohneVerkaufTage} Tage ohne Verkauf` : ""}`}>{abw === "zu_guenstig" ? "▲" : "▼"} {pctText(z.pct)}</small>
        </div>
      ) : (
        <div className={`hx-diff ${cls}`}>
          <b>{sgn(z.diffEur)}{eur(Math.abs(z.diffEur))}</b>
          <small>{up ? "▲" : "▼"} {pctText(z.pct)}</small>
        </div>
      )}
      <div className="hx-vk">
        {vk}
        {z.senkGrund && !z.pruefen && <span className="hx-unter hx-grund">{z.senkGrund}</span>}
        {z.liegt && <span className={`hx-unter hx-liegt${z.liegt.tage >= 365 ? " lang" : ""}`}>{liegezeitText(z.liegt)}</span>}
        {status?.art === "fehler" && <span className="hx-unter hx-fehler" title={status.text}>{status.text}</span>}
      </div>
      <div className="hx-act">
        {aktion}
        {!ohneHaken && onHaken && !z.pruefen && !ok && (
          erledigt ? (
            <button type="button" className="hx-gecheckt an" disabled={hakenBusy} onClick={() => onHaken(false)} title="Doch nicht gecheckt: wieder anzeigen">✓ gecheckt · zurück</button>
          ) : (
            <button type="button" className="hx-gecheckt" disabled={hakenBusy} onClick={() => onHaken(true)} title="Gecheckt, nichts ändern: ausblenden, bis sich der Marktwert erneut um 10 % bewegt">✓ Gecheckt</button>
          )
        )}
        {z.pruefen && !ohneHaken && onHaken && !erledigt && (
          <button type="button" className="hx-gecheckt" disabled={hakenBusy} onClick={() => onHaken(true)} title="Zuordnung passt: ausblenden, bis sich der Marktwert erneut um 10 % bewegt">✓ Passt</button>
        )}
      </div>
    </div>
  );
}

