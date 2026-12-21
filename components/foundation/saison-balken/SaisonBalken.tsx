"use client";

import "./saison-balken.css";

export type SaisonBalkenProps = {
  /** Wert zum Saisonstart, `null` wenn noch kein Spieltag gebucht ist. */
  start?: number | null;
  /** Wert heute (alles bis hier ist gebucht). */
  heute: number | null | undefined;
  /** Wert am Saisonende laut Prognose. */
  ende: number | null | undefined;
  /** Obergrenze (Decke) als Marke, nur wo es sie gibt. */
  decke?: number | null;
  /** Skala von 0 bis `max` (Standard 100). */
  max?: number;
  /** Hover-Text. */
  tipp?: string;
  testId?: string;
};

function prozent(wert: number, max: number): number {
  return Math.max(0, Math.min(100, (wert / max) * 100));
}

/**
 * Ein Balken, zwei Wahrheiten (Chris, 21.12.): was schon erreicht ist, ist gefüllt; was noch Prognose ist, ist nur schraffiert und umrandet.
 * Von links nach rechts: Basis (neutral) bis zum Saisonstart, das seit Saisonstart gebuchte Plus (gefüllt in Gold) bzw. Minus (gefüllt rot),
 * dahinter der Prognose-Teil bis Saisonende (schraffiert, bei Rückgang rot). Eine feine Marke zeigt den Saisonstart, eine Gold-Marke die Decke.
 * Reine Anzeige, rechnet nichts.
 */
export function SaisonBalken({ start = null, heute, ende, decke = null, max = 100, tipp, testId }: SaisonBalkenProps) {
  if (heute == null || !Number.isFinite(heute)) return <span className="sb sb-leer" aria-hidden="true" />;
  const endeWert = ende != null && Number.isFinite(ende) ? ende : heute;
  const startWert = start != null && Number.isFinite(start) ? start : heute;
  // Basis: bis zum kleinsten der drei Werte, alles darüber wird als gebucht bzw. Prognose gezeichnet.
  const basisBis = Math.min(startWert, heute, endeWert);
  const gebuchtVon = Math.min(startWert, heute);
  const gebuchtBis = Math.max(startWert, heute);
  const gebuchtPlus = heute >= startWert;
  const progVon = Math.min(heute, endeWert);
  const progBis = Math.max(heute, endeWert);
  const progPlus = endeWert >= heute;
  // Kleine Veränderungen bleiben sichtbar (mindestens ein halbes Prozent Breite), echte Nullen nicht.
  const breite = (von: number, bis: number) => (bis - von < 0.005 ? 0 : Math.max(0.6, prozent(bis, max) - prozent(von, max)));
  return (
    <span className="sb" data-testid={testId} data-bc-tip={tipp} title={tipp}>
      <i className="sb-basis" style={{ width: `${prozent(basisBis, max)}%` }} />
      {breite(gebuchtVon, gebuchtBis) > 0 && start != null ? (
        <i className={`sb-gebucht ${gebuchtPlus ? "is-plus" : "is-minus"}`} style={{ left: `${prozent(gebuchtVon, max)}%`, width: `${breite(gebuchtVon, gebuchtBis)}%` }} />
      ) : null}
      {breite(progVon, progBis) > 0 ? (
        <i className={`sb-prognose ${progPlus ? "is-plus" : "is-minus"}`} style={{ left: `${prozent(progVon, max)}%`, width: `${breite(progVon, progBis)}%` }} />
      ) : null}
      {start != null ? <u className="sb-start" style={{ left: `${prozent(startWert, max)}%` }} /> : null}
      {decke != null && Number.isFinite(decke) ? <b className="sb-decke" style={{ left: `${prozent(decke, max)}%` }} /> : null}
    </span>
  );
}

/** Eine Zeile Legende für Seiten mit `SaisonBalken`. */
export function SaisonBalkenLegende({ mitDecke = false, mitStart = true, skala }: { mitDecke?: boolean; mitStart?: boolean; skala?: string }) {
  return (
    <p className="sb-legende" data-testid="saison-balken-legende">
      <span><i className="sb-l-basis" /> Basis</span>
      {mitStart ? <span><i className="sb-l-gebucht" /> gebucht seit Saisonstart</span> : null}
      <span><i className="sb-l-prognose" /> Prognose bis Saisonende</span>
      {mitStart ? <span><u className="sb-l-start" /> Saisonstart</span> : null}
      {mitDecke ? <span><b className="sb-l-decke" /> Decke</span> : null}
      {skala ? <span className="sb-l-skala">{skala}</span> : null}
    </p>
  );
}

export type ZuwachsBalkenProps = {
  /** Zuwachs seit Saisonstart (schon gebucht), `null` wenn noch nichts gebucht ist. */
  gebucht: number | null | undefined;
  /** Noch erwarteter Zuwachs bis Saisonende (Prognose). */
  prognose: number | null | undefined;
  /** Größter Rückgang (>= 0) und größter Zuwachs (>= 0) der ganzen Tabelle: legen Nulllinie und Maßstab fest, damit Zeilen vergleichbar bleiben. */
  maxMinus: number;
  maxPlus: number;
  tipp?: string;
  testId?: string;
};

/**
 * Zuwachs der Saison als Balken ab einer Nulllinie (Chris, 21.12.): erst der schon gebuchte Teil (gefüllt), dahinter der Teil, der noch Prognose ist
 * (schraffiert und umrandet). Nach rechts Zuwachs, nach links Rückgang; Maßstab für die ganze Tabelle gleich. Auch kleine Zuwächse bleiben sichtbar.
 */
export function ZuwachsBalken({ gebucht, prognose, maxMinus, maxPlus, tipp, testId }: ZuwachsBalkenProps) {
  const g = gebucht != null && Number.isFinite(gebucht) ? gebucht : 0;
  const p = prognose != null && Number.isFinite(prognose) ? prognose : 0;
  const spanne = Math.max(0.01, maxMinus + maxPlus);
  const nullPos = (maxMinus / spanne) * 100;
  const pos = (wert: number) => nullPos + (wert / spanne) * 100;
  const segment = (von: number, bis: number) => {
    const a = Math.min(von, bis);
    const b = Math.max(von, bis);
    return { left: `${pos(a)}%`, width: `${Math.max(0, pos(b) - pos(a))}%` };
  };
  const ende = g + p;
  return (
    <span className="sb sb-zuwachs" data-testid={testId} data-bc-tip={tipp} title={tipp}>
      {Math.abs(g) >= 0.005 ? <i className={`sb-gebucht ${g >= 0 ? "is-plus" : "is-minus"}`} style={segment(0, g)} /> : null}
      {Math.abs(p) >= 0.005 ? <i className={`sb-prognose ${p >= 0 ? "is-plus" : "is-minus"}`} style={segment(g, ende)} /> : null}
      <u className="sb-null" style={{ left: `${nullPos}%` }} />
    </span>
  );
}
