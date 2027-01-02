import type { ReactNode } from "react";
import type { KartenBlock } from "@/lib/finance/posten-karte";
const C = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;

const vorzeichen = (v: number) => `${v > 0 ? "+" : "−"}${C(Math.abs(v))}`;

/** Inhalt der Hover-Karte: je Posten ein Balken (alle im selben Maßstab), unten die Summe. Kurz, ohne Erklärtexte. */
export function PostenKarte({ titel, bloecke, fuss }: { titel: string; bloecke: KartenBlock[]; fuss?: ReactNode }) {
  // Draft und Bauten sind ein Vielfaches des Laufenden: der Maßstab kommt vom Laufenden, große Posten stoßen am Rand an.
  const laufend = bloecke.filter((b) => !b.titel.startsWith("Draft"));
  const max = Math.max(0.1, ...(laufend.length > 0 ? laufend : bloecke).flatMap((b) => b.zeilen.map((z) => Math.abs(z.betrag))));
  return (
    <div className="fin-postk" data-testid="fin-posten-karte">
      <div className="bc-hk__kopf"><b>{titel}</b></div>
      {bloecke
        .filter((b) => b.zeilen.length > 0)
        .map((b) => (
          <div key={b.titel} className="fin-postk-block">
            <div className="fin-postk-titel">
              <span>{b.titel}</span>
              <strong className={`bc-t ${b.summe > 0 ? "is-ein" : "is-aus"}`}>{vorzeichen(b.summe)}</strong>
            </div>
            {b.zeilen.map((z) => (
              <div key={z.key} className="fin-postk-posten">
                <div className="fin-postk-zeile">
                  <span>{z.label}</span>
                  <span className="fin-postk-balken">
                    <i className={z.betrag > 0 ? "is-ein" : "is-aus"} style={{ width: `${Math.min(100, Math.max(3, (Math.abs(z.betrag) / max) * 100))}%` }} />
                  </span>
                  <strong className="bc-t">{vorzeichen(z.betrag)}</strong>
                </div>
                {z.teile ? <small className="bc-t">{z.teile.map((t) => `${t.label} ${C(Math.abs(t.betrag))}`).join(" · ")}</small> : null}
              </div>
            ))}
          </div>
        ))}
      {fuss ? <div className="fin-postk-fuss">{fuss}</div> : null}
    </div>
  );
}
