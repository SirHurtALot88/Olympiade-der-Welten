"use client";

/**
 * GEHALTSSUMME JE SAISON am Verhandlungstisch (Chris, 24.12.): laufende und die nächsten vier Saisons, bestehende Verträge unten, das Angebot
 * farbig obendrauf, dazu die Linien von heute (Gehaltsrahmen, Apron). Zahlen aus `lib/market/tisch-gehaltsverlauf.ts`.
 */
import type { VerlaufSaison } from "@/lib/market/tisch-gehaltsverlauf";

import { betragC, de } from "./tm-format";

export type VerlaufLinie = { art: "rahmen" | "apron1" | "apron2"; wert: number; name: string; hinweis: string };

export default function GehaltsVerlauf({ saisons, linien, apronTestId }: { saisons: readonly VerlaufSaison[]; linien: readonly VerlaufLinie[]; apronTestId?: string }) {
  if (saisons.length === 0 && linien.length === 0) return null;
  const hoechster = Math.max(1, ...saisons.map((s) => s.summe), ...linien.map((l) => l.wert));
  const pct = (v: number) => `${(v / hoechster) * 100}%`;
  const rahmen = linien.find((l) => l.art === "rahmen")?.wert ?? null;
  const apron = linien.find((l) => l.art === "apron1")?.wert ?? null;
  const darueber = (summe: number) => [apron != null && summe > apron + 0.05 ? "über 1st Apron" : null, rahmen != null && summe > rahmen + 0.05 ? "über dem Rahmen" : null].filter(Boolean).join(", ");
  const mitZusagen = saisons.some((s) => s.zugesagt > 0);
  return (
    <div className="gv" data-testid="tisch-gehaltsverlauf">
      <h4 title="Alle heute unterschriebenen Verträge nach ihrem Jahresplan, dazu dieses Angebot. Auslaufende Verträge fallen weg, spätere Verpflichtungen fehlen natürlich noch.">Gehaltssumme je Saison (C)</h4>
      {saisons.length > 0 ? (
        <>
          <div className="gv-plot">
            {linien.map((l) => <u key={l.art} className={`gv-linie ${l.art}`} style={{ bottom: pct(l.wert) }} />)}
            {saisons.map((s) => {
              const ueber = darueber(s.summe);
              return (
                <div key={s.saison} className="gv-s" data-testid="tisch-gehaltsverlauf-saison"
                  title={`S${s.saison}: ${betragC(s.summe)}${s.neu > 0 ? `, davon dieses Angebot ${betragC(s.neu)}` : ""}${s.zugesagt > 0 ? `, zugesagte Neuzugänge ${betragC(s.zugesagt)}` : ""}. ${s.spieler} Spieler unter Vertrag.${ueber ? ` Liegt ${ueber}.` : ""}`}>
                  <div className="gv-saeule" style={{ height: pct(s.summe) }}>
                    <b className={`t ${ueber ? "minus" : ""}`}>{de(s.summe, 1)}</b>
                    {s.neu > 0 ? <i className="neu" style={{ flexGrow: s.neu }} /> : null}
                    {s.zugesagt > 0 ? <i className="zu" style={{ flexGrow: s.zugesagt }} /> : null}
                    {s.bestand > 0 ? <i className="alt" style={{ flexGrow: s.bestand }} /> : null}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="gv-fuss">
            {saisons.map((s) => (
              <span key={s.saison}>
                <b>S{s.saison}{s.neu > 0 ? <em className="t"> +{de(s.neu, 1)}</em> : null}</b>
                <small>{s.spieler} Spieler</small>
              </span>
            ))}
          </div>
        </>
      ) : null}
      <div className="gv-leg">
        <span><i className="alt" />Verträge</span>
        {mitZusagen ? <span><i className="zu" />zugesagt</span> : null}
        <span><i className="neu" />dieses Angebot</span>
        {linien.map((l) => (
          <span key={l.art} title={l.hinweis} data-testid={l.art === "apron1" ? apronTestId : undefined}><u className={l.art} />{l.name} <b className="t">{de(l.wert, 1)}</b></span>
        ))}
      </div>
    </div>
  );
}
