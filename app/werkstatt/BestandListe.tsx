"use client";

/**
 * „Alle Spieler“: die Auswahlliste der Spieler, die schon im Spiel sind. Rund 3.000 Zeilen, deshalb wachsen sie beim
 * Scrollen nach und die Bilder laden erst, wenn sie zu sehen sind.
 */
import { useEffect, useMemo, useState } from "react";

import { getClassColorToken } from "@/app/foundation/classVisuals";
import { WERKSTATT_GROESSEN, type WerkstattListenSpieler } from "@/lib/werkstatt/typen";

const SCHRITT = 80;
const SORTIERUNG = { name: "Name", marktwert: "Marktwert", groesse: "Größe" } as const;
export type BestandFilter = { suche: string; rasse: string; groesse: string; nurNeu: boolean; nurGeaendert: boolean; nurPruefen: boolean; sortierung: keyof typeof SORTIERUNG };
export const BESTAND_FILTER_LEER: BestandFilter = { suche: "", rasse: "", groesse: "", nurNeu: false, nurGeaendert: false, nurPruefen: false, sortierung: "name" };

const glatt = (s: string) => s.toLocaleLowerCase("de").normalize("NFD").replace(/[̀-ͯ'’]/g, "");

export function filtereBestand(spieler: WerkstattListenSpieler[], f: BestandFilter): WerkstattListenSpieler[] {
  const suche = glatt(f.suche.trim());
  const treffer = spieler.filter(
    (s) =>
      (!suche || glatt(s.name).includes(suche)) &&
      (!f.rasse || s.rasse === f.rasse) &&
      (!f.groesse || String(s.groesse) === f.groesse) &&
      (!f.nurNeu || s.stand === "neu") &&
      (!f.nurGeaendert || s.stand === "geaendert" || s.stand === "freigeschaltet") &&
      (!f.nurPruefen || s.pruefen > 0),
  );
  const nachName = (a: WerkstattListenSpieler, b: WerkstattListenSpieler) => a.name.localeCompare(b.name, "de");
  return treffer.sort(
    f.sortierung === "name" ? nachName : (a, b) => (f.sortierung === "marktwert" ? b.marktwert - a.marktwert : b.groesse - a.groesse) || nachName(a, b),
  );
}

export function BestandListe({
  spieler, rassen, filter, aktId, onFilter, onWahl, originaleFehlen, onOriginale,
}: {
  spieler: WerkstattListenSpieler[] | null;
  rassen: string[];
  filter: BestandFilter;
  aktId: string | null;
  onFilter: (filter: BestandFilter) => void;
  onWahl: (id: string) => void;
  /** Ramonas Originale sind noch nicht auf dem Server und dürfen hochgeladen werden. */
  originaleFehlen: boolean;
  /** Schickt die Datei und liefert die Meldung dazu. */
  onOriginale: (datei: File) => Promise<string>;
}) {
  const [hochgeladen, setHochgeladen] = useState("");
  const treffer = useMemo(() => filtereBestand(spieler ?? [], filter), [spieler, filter]);
  const neue = treffer.filter((s) => s.stand === "neu").length;
  const [anzahl, setAnzahl] = useState(SCHRITT);
  useEffect(() => setAnzahl(SCHRITT), [filter]);
  // Per Tastatur gewählt: die Zeile nachladen, falls nötig, und in Sicht rollen.
  const stelle = treffer.findIndex((s) => s.id === aktId);
  const geladen = stelle >= 0 && stelle < anzahl;
  useEffect(() => {
    if (stelle >= anzahl) setAnzahl(stelle + SCHRITT);
  }, [stelle, anzahl]);
  useEffect(() => {
    if (geladen) document.querySelector('.ww-bestand .ww-q[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [aktId, geladen]);
  const setze = (teil: Partial<BestandFilter>) => onFilter({ ...filter, ...teil });

  return (
    <nav className="ww-box ww-queue ww-bestand" aria-label="Alle Spieler">
      <input type="search" className="ww-suche" aria-label="Spieler suchen" placeholder="Name suchen" value={filter.suche} onChange={(e) => setze({ suche: e.target.value })} />
      <div className="ww-filter">
        <select aria-label="Rasse" value={filter.rasse} onChange={(e) => setze({ rasse: e.target.value })}>
          <option value="">Alle Rassen</option>
          {rassen.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select aria-label="Größe" value={filter.groesse} onChange={(e) => setze({ groesse: e.target.value })}>
          <option value="">Alle Größen</option>
          {WERKSTATT_GROESSEN.map((n, i) => <option key={n} value={String(i + 1)}>{i + 1} · {n}</option>)}
        </select>
        <select aria-label="Sortieren nach" value={filter.sortierung} onChange={(e) => setze({ sortierung: e.target.value as BestandFilter["sortierung"] })}>
          {Object.entries(SORTIERUNG).map(([k, n]) => <option key={k} value={k}>nach {n}</option>)}
        </select>
        <label><input type="checkbox" checked={filter.nurNeu} onChange={(e) => setze({ nurNeu: e.target.checked })} /> nur neue</label>
        <label><input type="checkbox" checked={filter.nurGeaendert} onChange={(e) => setze({ nurGeaendert: e.target.checked })} /> nur geänderte</label>
        <label><input type="checkbox" checked={filter.nurPruefen} onChange={(e) => setze({ nurPruefen: e.target.checked })} /> zur Prüfung</label>
      </div>
      <p className="ww-treffer">{spieler ? `${treffer.length.toLocaleString("de-DE")} Spieler${neue && !filter.nurNeu ? `, davon ${neue.toLocaleString("de-DE")} neu` : ""}` : "Liste wird geladen …"}</p>
      <div
        className="ww-zeilen"
        key={JSON.stringify(filter)}
        onScroll={(e) => {
          const k = e.currentTarget;
          const ende = k.scrollHeight - k.scrollTop - k.clientHeight < 600 && k.scrollWidth - k.scrollLeft - k.clientWidth < 600;
          if (ende) setAnzahl((n) => (n < treffer.length ? n + SCHRITT : n));
        }}
      >
        {treffer.slice(0, anzahl).map((s) => (
          <button key={s.id} type="button" className="ww-q" aria-current={s.id === aktId} onClick={() => onWahl(s.id)}>
            {s.bild ? <img className="ww-pic" src={s.bild} alt="" loading="lazy" decoding="async" /> : <span className="ww-pic">{s.name.slice(0, 1)}</span>}
            <span>
              <b>{s.name}</b>
              <small style={{ color: `var(--ww-${getClassColorToken(s.klasse) ?? "ink"})` }}>{s.klasse}</small> <small>{s.rasse} · Gr. {s.groesse || "?"}</small>
              {s.pruefen ? <> <span className="ww-chip ww-c-gold">zur Prüfung</span></> : null}
              {s.stand === "neu" ? <> <span className="ww-chip ww-c-green">neu</span></> : s.stand ? (
                <>
                  <br />
                  <span className={`ww-chip ww-c-${s.stand === "freigeschaltet" ? "blue" : "gold"}`}>{s.stand === "freigeschaltet" ? "für neue Spiele geändert" : "geändert, nicht frei"}</span>
                </>
              ) : null}
            </span>
          </button>
        ))}
      </div>
      {originaleFehlen ? (
        <label className="ww-hochladen">
          Ramonas Originale hochladen
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const datei = e.target.files?.[0];
              e.target.value = "";
              if (datei) void onOriginale(datei).then(setHochgeladen);
            }}
          />
        </label>
      ) : null}
      {hochgeladen ? <p className="ww-treffer" role="status">{hochgeladen}</p> : null}
    </nav>
  );
}
