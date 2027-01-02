"use client";

/** „So müde wird dein Kader“ (Skizze 02.01.): Ø Erschöpfung je Spieltag ohne/mit dem gewählten Spieler, gestrichelt die Überlastungsschwelle. */
import { UEBERLASTUNG_SCHWELLE } from "@/lib/training/spieltag-training";
import type { MuedeVorschau } from "@/lib/market/transfermarkt-muede-vorschau";

const W = 200;
const H = 70;

export default function MuedeKasten({ vorschau, spieler }: { vorschau: MuedeVorschau | null; spieler: ReadonlyMap<string, { name: string; portraitUrl: string | null }> }) {
  const tage = vorschau?.tage ?? [];
  if (!vorschau || tage.length === 0) {
    return (
      <div className="mks-muede" data-testid="tm-muede">
        <h3>So müde wird dein Kader</h3>
        <div className="mks-leise">In dieser Saison kommt kein Spieltag mehr.</div>
      </div>
    );
  }
  const alle = tage.flatMap((t) => [t.ohne, t.mit ?? t.ohne]);
  const oben = Math.max(UEBERLASTUNG_SCHWELLE + 8, ...alle);
  const unten = Math.min(UEBERLASTUNG_SCHWELLE - 25, ...alle);
  const x = (i: number) => (tage.length === 1 ? W / 2 : (i / (tage.length - 1)) * (W - 4) + 2);
  const y = (v: number) => H - 3 - ((v - unten) / (oben - unten)) * (H - 6);
  const linie = (wert: (t: (typeof tage)[number]) => number) => tage.map((t, i) => `${x(i).toFixed(1)},${y(wert(t)).toFixed(1)}`).join(" ");
  const letzter = tage[tage.length - 1]!;
  const mitte = tage[Math.floor((tage.length - 1) / 2)]!;
  return (
    <div className="mks-muede" data-testid="tm-muede">
      <h3 title={`Durchschnitt deiner Spieler (ohne den Neuen mitzuzählen), Spieltag für Spieltag bis Saisonende. Aufstellung nach Vorschlag, künftige Verletzungen unbekannt. Ab ${UEBERLASTUNG_SCHWELLE} (gestrichelt) gilt ein Spieler als überlastet: das Verletzungsrisiko steigt deutlich. Der Neue geht mit seinen sichtbaren Werten (Mitte der Spanne), frisch und ohne Traits ein.`}>So müde wird dein Kader</h3>
      <div className="mks-graf">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Erschöpfung bis Saisonende: ohne ${Math.round(letzter.ohne)}${letzter.mit != null ? `, mit ${Math.round(letzter.mit)}` : ""}`}>
          <line className="schwelle" x1={0} x2={W} y1={y(UEBERLASTUNG_SCHWELLE)} y2={y(UEBERLASTUNG_SCHWELLE)} />
          <polyline className="ohne" points={linie((t) => t.ohne)} />
          {letzter.mit != null ? <polyline className="mit" points={linie((t) => t.mit ?? t.ohne)} /> : null}
        </svg>
        <div className="mks-zahlen">
          <small>ohne</small>
          <b className="ohne t" data-testid="tm-muede-ohne">{Math.round(letzter.ohne)}</b>
          <small>mit</small>
          <b className="mit t" data-testid="tm-muede-mit">{letzter.mit != null ? Math.round(letzter.mit) : "—"}</b>
        </div>
      </div>
      <div className="mks-achse t">
        <span>Spieltag {tage[0]!.nummer}</span>
        {tage.length > 2 ? <span>{mitte.nummer}</span> : null}
        <span>{letzter.nummer}</span>
      </div>
      <div className="mks-entlastet">
        <span>{vorschau.entlastet.length ? "am stärksten entlastet" : "entlastet niemanden spürbar"}</span>
        {vorschau.entlastet.map((e) => {
          const p = spieler.get(e.playerId);
          const titel = `${p?.name ?? e.playerId}: im Schnitt ${Math.round(e.punkte)} Punkte weniger müde`;
          return p?.portraitUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={e.playerId} src={p.portraitUrl} alt={titel} title={titel} />
          ) : (
            <i key={e.playerId} title={titel}>{(p?.name ?? "?").slice(0, 1)}</i>
          );
        })}
      </div>
    </div>
  );
}
