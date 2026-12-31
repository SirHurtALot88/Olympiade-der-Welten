"use client";

/** „Alle Saisons“ in „Attribut für Attribut“: je Saisonende eine Spalte, darunter die Veränderung zur Spalte davor. Lädt erst beim Öffnen. */
import { useEffect, useRef, useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { AttributSaisonSpalte } from "@/lib/foundation/spielerprofil-attribut-saisons";
import type { AttributZeile } from "./entwicklung-modell";
import { de, ton, vz } from "./bausteine";

export function AlleSaisons({ playerId, attribute }: { playerId: string; attribute: AttributZeile[] }) {
  const kontext = useFoundationStateOptional();
  const saveId = kontext?.activeSaveId ?? null;
  const [stand, setStand] = useState<{ spalten: AttributSaisonSpalte[] | null; fehler: string | null }>({ spalten: null, fehler: null });
  const rollen = useRef<HTMLDivElement>(null);
  const [sortierung, setSortierung] = useState<{ id: string; absteigend: boolean } | null>(null);

  useEffect(() => {
    let abgebrochen = false;
    void (async () => {
      try {
        if (!saveId) throw new Error("Kein Spielstand gewählt.");
        const antwort = await fetch(`/api/player/attribut-saisons?saveId=${encodeURIComponent(saveId)}&playerId=${encodeURIComponent(playerId)}`, { cache: "no-store" });
        const json = (await antwort.json()) as { spalten?: AttributSaisonSpalte[]; error?: string };
        if (!antwort.ok || !json.spalten) throw new Error(json.error ?? "fehler");
        if (!abgebrochen) setStand({ spalten: json.spalten, fehler: null });
      } catch {
        if (!abgebrochen) setStand({ spalten: null, fehler: "Die früheren Saisons konnten nicht geladen werden." });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [saveId, playerId]);

  // Die neueste Saison steht rechts und ist beim Öffnen sichtbar.
  useEffect(() => {
    if (rollen.current) rollen.current.scrollLeft = rollen.current.scrollWidth;
  }, [stand.spalten]);

  if (stand.fehler) return <div className="ew-leer">{stand.fehler}</div>;
  if (!stand.spalten) return <div className="ew-leer">Lädt …</div>;
  const spalten = stand.spalten;
  if (spalten.length <= 1) return <div className="ew-leer">Noch keine abgeschlossene Saison. Ab dem ersten Saisonende steht sie hier.</div>;

  const sortiert = sortierung
    ? [...attribute].sort((a, b) => {
        if (sortierung.id === "name") return (sortierung.absteigend ? -1 : 1) * a.label.localeCompare(b.label, "de");
        const s = spalten.find((x) => x.id === sortierung.id);
        const va = s?.werte[a.key] ?? null;
        const vb = s?.werte[b.key] ?? null;
        if (va == null) return vb == null ? 0 : 1;
        if (vb == null) return -1;
        return sortierung.absteigend ? vb - va : va - vb;
      })
    : attribute;
  const kopf = (id: string, titel: string) => (
    <th scope="col" key={id} aria-sort={sortierung?.id === id ? (sortierung.absteigend ? "descending" : "ascending") : "none"}>
      <button type="button" title="Sortieren" onClick={() => setSortierung((alt) => ({ id, absteigend: alt?.id === id ? !alt.absteigend : id !== "name" }))}>
        {titel}
        {sortierung?.id === id ? (sortierung.absteigend ? " ▾" : " ▴") : ""}
      </button>
    </th>
  );
  const zelle = (wert: number | null, davor: number | null | undefined, key: string) => {
    const d = wert != null && davor != null ? Math.round((wert - davor) * 10) / 10 : null;
    return (
      <td key={key}>
        <b>{wert == null ? "–" : de(wert)}</b>
        <small className={d != null ? ton(d) : ""}>{d == null ? " " : d === 0 ? "±0" : vz(d)}</small>
      </td>
    );
  };
  return (
    <div className="ew-as" ref={rollen} data-testid="entwicklung-alle-saisons">
      <table>
        <thead>
          <tr>
            {kopf("name", "Attribut")}
            {spalten.map((s) => kopf(s.id, s.titel))}
          </tr>
        </thead>
        <tbody>
          {sortiert.map((a) => (
            <tr key={a.key} className={`spr-${a.achse}`}>
              <th scope="row">{a.label}</th>
              {spalten.map((s, i) => zelle(s.werte[a.key], i > 0 ? spalten[i - 1]!.werte[a.key] : null, s.id))}
            </tr>
          ))}
          <tr className="is-fuss">
            <th scope="row">Schnitt der 12, echt</th>
            {spalten.map((s, i) => zelle(s.schnitt, i > 0 ? spalten[i - 1]!.schnitt : null, s.id))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
