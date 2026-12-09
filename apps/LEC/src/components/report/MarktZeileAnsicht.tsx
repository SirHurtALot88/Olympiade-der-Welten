"use client";

import Link from "next/link";
import type { MarktZeile } from "@/lib/report/marktZeilen";
import { eur, pctText, sgn } from "./heuteFormat";
import type { VkStatus } from "./useVkUebernehmen";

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
export function MarktZeileAnsicht({ z, ohneHaken, haken, onHaken, status, onVk, hakenBusy }: { z: MarktZeile; ohneHaken?: boolean; haken?: boolean; onHaken?: (v: boolean) => void; status?: VkStatus; onVk?: () => void; hakenBusy?: boolean }) {
  const up = z.diffEur > 0;
  const cls = up ? "up" : "down";
  const erledigt = haken ?? z.erledigt;
  const ok = status?.art === "ok";
  const vk =
    z.vk == null ? (
      <span className="hx-passt">{z.grund}</span>
    ) : z.vorschlag != null ? (
      <>
        <span className="hx-paar">
          <span className="hx-vkalt">{eur(z.vk)}</span>
          <span className="hx-pf">→</span>
          <span className="hx-neu hx-vor">{eur(z.vorschlag)}</span>
        </span>
        <span className="hx-unter">{z.grund}</span>
      </>
    ) : (
      <>
        <span className="hx-paar">
          <span className="hx-neu hx-leicht">{eur(z.vk)}</span>
        </span>
        <span className="hx-unter">{z.grund}</span>
      </>
    );
  const href = `/sortiment?artikel=${encodeURIComponent(z.articleId)}`;
  const aktion = z.pruefen ? (
    <Link className="hx-btn hx-warnbtn" href={href}>Zuordnung prüfen</Link>
  ) : ok ? (
    <span className="hx-btn hx-fertig">✓ übernommen</span>
  ) : z.vorschlag != null && onVk ? (
    <button type="button" className="hx-btn hx-acc" disabled={status?.art === "laeuft"} onClick={onVk}>{status?.art === "laeuft" ? "Setze …" : "VK übernehmen"}</button>
  ) : z.stock === 0 ? (
    <a className="hx-btn hx-leise" href="#renner">zum Renner →</a>
  ) : (
    <span className="hx-faint hx-klein">nichts zu tun</span>
  );
  return (
    <div className={`hx-row${z.pruefen ? " hx-pruefen" : ""}${erledigt || ok ? " hx-erledigt" : ""}`}>
      <input className="hx-chk" type="checkbox" title="Abhaken = 7 Tage Ruhe" aria-label={`${z.name} abhaken`} checked={erledigt} disabled={hakenBusy} style={ohneHaken ? { visibility: "hidden" } : undefined} onChange={(e) => onHaken?.(e.target.checked)} />
      <KartenBild id={z.articleId} version={z.bild} />
      <div className="hx-name">
        <Link href={href} title="öffnet den Artikel im Sortiment">{z.name}</Link>
        <small>
          {z.setCode && <span className="hx-code">{z.setCode}</span>}
          {z.rarity ? ` · ${z.rarity}` : ""}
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
          <span className="hx-alt">{eur(z.vorher)}</span>
          <span className="hx-pf">→</span>
          <span className="hx-neu">{eur(z.nachher)}</span>
        </span>
        <span className="hx-unter">{z.trend != null ? `gg. Ø 30: ${pctText(z.trend)}` : "kein Ø 30"}</span>
      </div>
      <div className={`hx-diff ${cls}`}>
        <b>{sgn(z.diffEur)}{eur(Math.abs(z.diffEur))}</b>
        <small>{up ? "▲" : "▼"} {pctText(z.pct)}</small>
      </div>
      <div className="hx-vk">
        {vk}
        {status?.art === "fehler" && <span className="hx-unter hx-fehler" title={status.text}>{status.text}</span>}
      </div>
      <div className="hx-act">{aktion}</div>
    </div>
  );
}

