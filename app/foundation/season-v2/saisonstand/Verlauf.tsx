"use client";

/**
 * SAISONSTAND, Saisonverlauf: eine Linie je Team der Liga über alle gewerteten Spieltage, die Grafik füllt die Höhe.
 * Links die Plätze (bzw. Punkte), an jedem Linienende Wappen und Kürzel. Zeigen auf eine Linie hebt sie hervor,
 * Klick wählt das Team (wie in der Tabelle). Reine Anzeige aus `baueVerlaufsLinien`.
 */
import { useState, type CSSProperties } from "react";

import { TeamWappen, zahl, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";

export type VerlaufLinie = { teamId: string; raenge: Array<number | null>; punkte: Array<number | null> };

export default function Verlauf({
  tage,
  linien,
  modus,
  teamVon,
  eigeneId,
  wahlId,
  rivalen,
  zonen,
  onWahl,
}: {
  tage: readonly number[];
  linien: readonly VerlaufLinie[];
  modus: "rang" | "punkte";
  teamVon: (id: string) => Team | null;
  eigeneId: string | null;
  wahlId: string | null;
  rivalen: ReadonlySet<string>;
  /** Plätze, die farbig hinterlegt werden (nur im Rang-Modus). */
  zonen: ReadonlyArray<{ art: "titel" | "aufstieg" | "playoff" | "abstieg"; von: number; bis: number }>;
  onWahl: (teamId: string) => void;
}) {
  const [zeigt, setZeigt] = useState<string | null>(null);
  const reihen = Math.max(linien.length, 2);
  const zeile = 100 / reihen;
  const pMax = Math.max(1, ...linien.flatMap((l) => l.punkte.filter((p): p is number => p != null)));
  const n = tage.length;
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (wert: number) => (modus === "rang" ? (wert - 0.5) * zeile : zeile / 2 + (1 - wert / pMax) * (100 - zeile));
  const werteVon = (l: VerlaufLinie) => (modus === "rang" ? l.raenge : l.punkte);
  const pfad = (l: VerlaufLinie) => {
    const punkte = werteVon(l)
      .map((w, i) => (w == null ? null : `${x(i).toFixed(2)},${y(w).toFixed(2)}`))
      .filter(Boolean);
    // Ein einziger Spieltag ergibt sonst keine sichtbare Linie: ein Nullstrich mit runden Enden ist der Punkt.
    return punkte.length === 1 ? `M${punkte[0]}h0.001` : `M${punkte.join(" L")}`;
  };

  // Enden nach Höhe sortiert; bei Gleichstand (Punkte) rücken die Schilder auseinander, damit keines ein anderes verdeckt.
  const enden = linien
    .map((l) => {
      const werte = werteVon(l);
      const letzter = werte[werte.length - 1];
      return letzter == null ? null : { l, wert: letzter, ziel: y(letzter), platz: l.raenge[l.raenge.length - 1] ?? 999 };
    })
    .filter((e): e is NonNullable<typeof e> => e != null)
    .sort((a, b) => a.ziel - b.ziel || a.platz - b.platz);
  const oben: number[] = [];
  enden.forEach((e, i) => {
    oben[i] = Math.max(e.ziel, i === 0 ? zeile / 2 : oben[i - 1]! + zeile);
  });
  for (let i = enden.length - 1; i >= 0; i -= 1) {
    oben[i] = Math.min(oben[i]!, i === enden.length - 1 ? 100 - zeile / 2 : oben[i + 1]! - zeile);
  }

  const art = (id: string, platz: number) =>
    `${id === eigeneId ? " eigene" : id === wahlId ? " wahl" : platz === 1 ? " fuehrer" : rivalen.has(id) ? " rivale" : ""}${zeigt === id ? " zeigt" : ""}`;
  // Zuletzt gezeichnet liegt oben: graue Linien, dann die farbigen, dann das eigene Team, ganz oben das gezeigte.
  const rang = (id: string, platz: number) => (zeigt === id ? 5 : id === eigeneId ? 4 : id === wahlId ? 3 : platz === 1 ? 2 : rivalen.has(id) ? 1 : 0);
  const gezeichnet = [...enden].sort((a, b) => rang(a.l.teamId, a.platz) - rang(b.l.teamId, b.platz));

  const stufen = modus === "rang" ? Array.from({ length: linien.length }, (_, i) => i + 1) : punkteStufen(pMax);
  const gezeigt = zeigt ? enden.find((e) => e.l.teamId === zeigt) ?? null : null;
  const gezeigtTeam = gezeigt ? teamVon(gezeigt.l.teamId) : null;
  // Höchstens rund 20 Spieltag-Zahlen unter der Grafik.
  const jede = Math.max(1, Math.ceil(n / 20));

  return (
    <div className={`ssn-vl${zeigt ? " zeigend" : ""}`} style={{ "--zeile": `${zeile}%` } as CSSProperties} onMouseLeave={() => setZeigt(null)}>
      <div className="ssn-vl-achse" aria-hidden="true">
        {stufen.map((s) => (
          <span key={s} style={{ top: `${y(s)}%` }}>{s}</span>
        ))}
      </div>
      <div className="ssn-vl-feld">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Saisonverlauf: Rang oder Punkte je Spieltag" data-testid="ssm-verlauf">
          {modus === "rang"
            ? zonen.map((z) => <rect key={z.art} x="0" width="100" y={(z.von - 1) * zeile} height={(z.bis - z.von + 1) * zeile} className={`ssm-fl ssm-fl--${z.art}`} />)
            : null}
          {tage.map((tag, i) => (
            <line key={tag} x1={x(i)} x2={x(i)} y1="0" y2="100" className="ssn-vl-raster" />
          ))}
          {gezeichnet.map((e) => (
            <path key={e.l.teamId} d={pfad(e.l)} className={`ssn-vl-linie${art(e.l.teamId, e.platz)}`} data-team-id={e.l.teamId} />
          ))}
          {gezeichnet.map((e) => (
            <path key={`t-${e.l.teamId}`} d={pfad(e.l)} className="ssn-vl-treffer" onMouseEnter={() => setZeigt(e.l.teamId)} onClick={() => onWahl(e.l.teamId)} />
          ))}
        </svg>
        {gezeigt && gezeigtTeam ? (
          <div className="ssn-vl-info" role="status">
            <TeamWappen team={gezeigtTeam} />
            <b>{gezeigtTeam.zeile.teamName}</b>
            <span>Platz {gezeigt.platz}{gezeigtTeam.punkte != null ? ` · ${zahl(gezeigtTeam.punkte)} Punkte` : ""}</span>
          </div>
        ) : null}
      </div>
      <div className="ssn-vl-namen">
        <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true">
          {enden.map((e, i) => (
            <path key={e.l.teamId} d={`M0,${e.ziel} L10,${oben[i]}`} className={`ssn-vl-linie${art(e.l.teamId, e.platz)}`} />
          ))}
        </svg>
        {enden.map((e, i) => {
          const team = teamVon(e.l.teamId);
          if (!team) return null;
          return (
            <button
              type="button"
              key={e.l.teamId}
              className={`ssn-vl-name${art(e.l.teamId, e.platz)}`}
              style={{ top: `${oben[i]}%` }}
              title={`${team.zeile.teamName} · Platz ${e.platz}`}
              data-testid="ssm-verlauf-name"
              onMouseEnter={() => setZeigt(e.l.teamId)}
              onFocus={() => setZeigt(e.l.teamId)}
              onBlur={() => setZeigt(null)}
              onClick={() => onWahl(e.l.teamId)}
            >
              <TeamWappen team={team} />
              <b>{team.zeile.teamCode ?? team.zeile.teamName}</b>
            </button>
          );
        })}
      </div>
      <div className="ssn-vl-tage" aria-hidden="true">
        <em>Spieltag</em>
        {tage.map((tag, i) => (i % jede === 0 || i === n - 1 ? <span key={tag} style={{ left: `${x(i)}%` }}>{tag}</span> : null))}
      </div>
    </div>
  );
}

/** Punkte-Skala links: höchstens etwa zehn runde Stufen von 0 bis zum Höchstwert. */
function punkteStufen(max: number): number[] {
  const schritt = [1, 2, 5, 10, 20, 50].find((s) => max / s <= 10) ?? 100;
  return Array.from({ length: Math.floor(max / schritt) + 1 }, (_, i) => i * schritt);
}
