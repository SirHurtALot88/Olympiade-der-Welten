"use client";

import { useState } from "react";
import type { HeuteTag } from "@/lib/report/heuteMarkt";
import { MarktZeileAnsicht } from "./MarktZeileAnsicht";
import { useVkUebernehmen } from "./useVkUebernehmen";

const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const wt = (d: string) => WT[new Date(`${d}T12:00:00Z`).getUTCDay()];
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
const dmy = (d: string) => `${dm(d)}${d.slice(0, 4)}`;

/** 14-Tage-Leiste: je Tag ein grüner Balken (gestiegen) und ein roter (gefallen); ein Klick zeigt den Tag darunter in derselben Zeilenform. */
export function MwVerlaufLeiste({ tage }: { tage: HeuteTag[] }) {
  const heute = tage[tage.length - 1]?.day;
  const vorTag = [...tage].reverse().find((t) => t.day !== heute && t.zeilen.length > 0)?.day ?? null;
  const [an, setAn] = useState<string | null>(vorTag);
  const vk = useVkUebernehmen();
  const [alle, setAlle] = useState<string | null>(null);
  const mx = Math.max(1, ...tage.map((t) => Math.max(t.hoch, t.runter)));
  const t = tage.find((x) => x.day === an) ?? null;
  const istHeute = t?.day === heute;
  // Leerer Zustand (29.12.2026): ohne jede Bewegung sagt schon die Zeile „Marktwert bewegt · 14 Tage“ darüber dasselbe, hier nichts doppelt.
  if (tage.every((k) => k.hoch + k.runter === 0)) return null;
  return (
    <section className="hx-card hx-verlauf" id="verlauf">
      <div className="hx-kartenkopf">
        <h3 className="hx-h3">Marktwert-Verlauf · 14 Tage</h3>
        <div className="hx-rechts hx-legende">
          <span><i style={{ background: "var(--good)" }} />gestiegen</span>
          <span><i style={{ background: "var(--crit)" }} />gefallen</span>
          <span><i style={{ background: "var(--market)", borderRadius: "50%" }} />mit Meldung</span>
        </div>
      </div>
      <div className="hx-tage" role="group" aria-label="Tage wählen">
        {tage.map((k) => (
          <button key={k.day} type="button" className={`hx-tag${an === k.day ? " an" : ""}${k.gemeldet > 0 ? " gemeldet" : ""}`} aria-pressed={an === k.day} onClick={() => setAn(k.day)} title={`${k.hoch} gestiegen, ${k.runter} gefallen`}>
            <span className="hx-zahl">{k.hoch + k.runter}</span>
            <span className="hx-balken">
              <i className="h" style={{ height: `${(k.hoch / mx) * 100}%` }} />
              <i className="t" style={{ height: `${(k.runter / mx) * 100}%` }} />
            </span>
            <span className="hx-d">{wt(k.day)} {dm(k.day)}</span>
            <span className="hx-m" />
          </button>
        ))}
      </div>
      {t ? (
        <>
          <div className="hx-tagkopf">
            <b>{wt(t.day)} {dmy(t.day)}{istHeute ? " · heute" : ""}</b>
            <span className="hx-mute">
              {t.zeilen.length} {t.zeilen.length === 1 ? "Karte" : "Karten"} · <span className="up">{t.hoch} gestiegen</span> · <span className="down">{t.runter} gefallen</span>{t.gemeldet ? ` · ${t.gemeldet} gemeldet` : ""}
            </span>
            {istHeute ? <span className="hx-faint">= die Liste oben</span> : <span className="hx-faint">ältere Tage zeigen den Stand von damals, der VK-Vorschlag rechnet immer mit dem MW von heute</span>}
          </div>
          {!istHeute && (t.zeilen.length === 0 ? <p className="hx-leer-liste">An diesem Tag hat sich kein Marktwert um 10 % oder mehr bewegt.</p> : (alle === t.day ? t.zeilen : t.zeilen.slice(0, 40)).map((z) => <MarktZeileAnsicht key={z.articleId} z={z} ohneHaken status={vk.status[z.articleId]} onVk={(preis) => void vk.setze(z, preis)} />))}
          {!istHeute && alle !== t.day && t.zeilen.length > 40 && <button type="button" className="hx-btn" style={{ margin: "10px 0" }} onClick={() => setAlle(t.day)}>Alle {t.zeilen.length} Karten dieses Tages anzeigen</button>}
        </>
      ) : (
        <p className="hx-leer-liste">In den letzten 14 Tagen hat sich bei keiner Karte der Marktwert um 10 % und 0,30 € oder mehr verändert.</p>
      )}
    </section>
  );
}
