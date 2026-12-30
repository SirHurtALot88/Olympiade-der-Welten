"use client";

import { Erklaerung } from "@/components/shell/Erklaerung";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { RennerKarte } from "@/lib/report/marktZeilen";
import { dm, eur } from "./heuteFormat";
import { KartenBild } from "./MarktZeileAnsicht";
import { ArtikelLink } from "./HeuteArtikel";

const ZURUECK_TAGE = 30;
const RENNER_ZUERST = 12;

function Monate({ werte }: { werte: number[] }) {
  const mx = Math.max(1, ...werte);
  return (
    <div className="hx-monate" title="Verkäufe je Monat, 12 Monate (rechts der laufende)">
      {werte.map((v, i) => <i key={i} className={v ? undefined : "z"} style={{ height: `${Math.max(8, (v / mx) * 100)}%` }} />)}
    </div>
  );
}

function Karte({ k }: { k: RennerKarte }) {
  const router = useRouter();
  const [stand, setStand] = useState<null | "laeuft" | "nachbestellt" | "zurueck" | "fehler">(null);
  async function sende(art: "nachbestellt" | "zurueck") {
    setStand("laeuft");
    try {
      const url = art === "nachbestellt" ? `/api/article-reordered/${encodeURIComponent(k.id)}` : `/api/article-reorder/${encodeURIComponent(k.id)}`;
      const body = art === "nachbestellt" ? { reordered: true } : { days: ZURUECK_TAGE };
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error();
      setStand(art);
      router.refresh();
    } catch {
      setStand("fehler");
    }
  }
  const leer = k.stock === 0;
  return (
    <div className={`hx-rn ${leer ? "leer" : "knapp"}${stand === "nachbestellt" || stand === "zurueck" ? " weg" : ""}`}>
      <div className="hx-bild">
        <KartenBild id={k.id} version={k.bild} />
        {leer && <em>LEER</em>}
      </div>
      <div>
        <div className="hx-titel">
          <div className="hx-name">
            <ArtikelLink id={k.id}>{k.name}</ArtikelLink>
            <small>{k.setCode && <span className="hx-code">{k.setCode}</span>}{k.rarity ? ` · ${k.rarity}` : ""}</small>
          </div>
          <Monate werte={k.monate} />
        </div>
        <div className="hx-werte">
          <div className="bestand"><small>Bestand</small><b>{k.stock}</b></div>
          <div><small>Verk. 365 T</small><b>{k.units365} St.</b></div>
          <div><small>zuletzt</small><b>{k.lastSoldAt ? dm(k.lastSoldAt) : "–"}</b></div>
          <div><small>MW / EK</small><b>{k.mw != null ? eur(k.mw).replace(" €", "") : "–"} / {k.ek != null ? eur(k.ek) : "–"}</b></div>
        </div>
        <div className="hx-hinweis hx-mute">
          {leer && k.leerSeitTage != null && <span className="hx-pill crit">{k.leerSeitTage === 0 ? "leer seit heute" : `leer seit ${k.leerSeitTage} ${k.leerSeitTage === 1 ? "Tag" : "Tagen"}`}</span>}{" "}
          {k.hinweis && <span className={k.hinweis.richtung}>{k.hinweis.text}</span>}
        </div>
        <div className="hx-knoepfe">
          {stand === "nachbestellt" || stand === "zurueck" ? (
            <span className={`hx-pill${stand === "nachbestellt" ? " good" : ""}`}>{stand === "nachbestellt" ? "✓ als nachbestellt gemerkt" : `zurückgestellt für ${ZURUECK_TAGE} Tage`}</span>
          ) : (
            <>
              <button type="button" className="hx-btn hx-ok" disabled={stand === "laeuft"} onClick={() => void sende("nachbestellt")}>Nachbestellt</button>
              <button type="button" className="hx-btn hx-leise" disabled={stand === "laeuft"} onClick={() => void sende("zurueck")}>Erstmal nicht</button>
              {k.cm ? (
                <a className="hx-btn hx-mktbtn" href={k.cm} target="_blank" rel="noopener noreferrer" title="Karte bei Cardmarket kaufen (Sprache der Karte, ab NM)">Cardmarket ↗</a>
              ) : (
                <Link className="hx-btn hx-mktbtn" href="/einkauf">Einkauf ↗</Link>
              )}
              {stand === "fehler" && <span className="hx-fehler hx-klein">Nicht gespeichert, bitte noch einmal.</span>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Rechte Spalte der Seite „Heute“: Renner nachkaufen, Leere zuerst, darin die mit den meisten Verkäufen oben. */
export function RennerBlock({ karten }: { karten: RennerKarte[] }) {
  // Lange Listen zeigen zuerst 12 Karten (Leere zuerst); „Alle anzeigen“ holt den Rest, nichts wird ausgeblendet oder gelöscht.
  const [alle, setAlle] = useState(false);
  const leerAlle = karten.filter((k) => k.stock === 0);
  const knappAlle = karten.filter((k) => k.stock > 0);
  const zeigeN = alle ? karten.length : RENNER_ZUERST;
  const leer = leerAlle.slice(0, zeigeN);
  const knapp = knappAlle.slice(0, Math.max(0, zeigeN - leer.length));
  // Leerer Zustand klein (wie bei Marktwert bewegt): eine Zeile mit Link statt einer hohen leeren Karte.
  if (karten.length === 0) {
    return (
      <aside className="hx-card hx-einzeiler hx-seite-renner" id="renner" style={{ flexWrap: "nowrap", alignItems: "center" }}>
        <h3 className="hx-h3">Renner nachkaufen</h3>
        <span className="hx-mute">Kein Renner leer oder fast leer.</span>
        <Link className="hx-btn" href="/einkauf" style={{ marginLeft: "auto" }}>Einkauf ↗</Link>
      </aside>
    );
  }
  return (
    <aside className="hx-card hx-seite-renner" id="renner">
      <div className="hx-kartenkopf">
        <h3 className="hx-h3">Renner nachkaufen</h3>
        {leerAlle.length > 0 && <span className="hx-pill crit">{leerAlle.length} leer</span>}
        {knappAlle.length > 0 && <span className="hx-pill warn">{knappAlle.length} fast leer</span>}
        <div className="hx-rechts"><Link className="hx-btn" href="/einkauf">Einkauf ↗</Link></div>
      </div>
      <div className="hx-renner-liste">
        {karten.length === 0 && <p className="hx-leer-liste">Kein Renner leer oder fast leer.</p>}
        {leer.length > 0 && <div className="hx-renner-gruppe crit">Leer · {leerAlle.length}</div>}
        {leer.map((k) => <Karte key={k.id} k={k} />)}
        {knapp.length > 0 && <div className="hx-renner-gruppe warn">Fast leer · {knappAlle.length}</div>}
        {knapp.map((k) => <Karte key={k.id} k={k} />)}
        {!alle && karten.length > RENNER_ZUERST && <button type="button" className="hx-btn" onClick={() => setAlle(true)}>Alle {karten.length} Renner anzeigen</button>}
      </div>
      <Erklaerung>Renner = mindestens 4 Stück in 365 Tagen und Bestand höchstens 1. Leere zuerst, darin die mit den meisten Verkäufen oben. „Nachbestellt“ und „Erstmal nicht“ wirken wie im Sortiment (30 Tage Ruhe).</Erklaerung>
    </aside>
  );
}
