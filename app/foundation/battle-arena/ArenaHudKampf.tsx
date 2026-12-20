"use client";

import type { CSSProperties } from "react";

import "./arena-hud-kampf.css";

import {
  KAMPF_ROLLE_NEUTRAL,
  KAMPF_ROLLEN_REIHE,
  kampfPusteStufe,
  kampfPusteText,
  kampfRolleVon,
  kampfStilVon,
  type KampfHoverZeile,
  type KampfRolleInfo,
} from "@/lib/foundation/battle-arena/arena-hud-kampf";

/**
 * HUD-PROFIL „KAMPF“ (13.12., TDM-Benchmark P3): die kleinen Bausteine, die ArenaHudErlebnis.tsx fuer TDM hinter dem Stempel `arenaKern` einsetzt.
 * Reine Anzeige. Die Rechnung und die Festlegungen (Rollen, Farben, Texte) stehen in lib/foundation/battle-arena/arena-hud-kampf.ts.
 */

/** Das Zeichen der Rolle im Kreis: Schwert, Pfeil, Stern, Kreuz, Dolch (Konzept Abschnitt 3); ohne Rolle ein neutraler Ring. */
function Glyphe({ symbol }: { symbol: KampfRolleInfo["symbol"] | "ring" }) {
  switch (symbol) {
    case "schwert":
      return <path d="M18.5 5.5 9 15m-3-1 4 4M5 19l2-2" />;
    case "pfeil":
      return <path d="M6 18 18 6m0 0h-6m6 0v6" />;
    case "stern":
      return <path d="m12 4.5 2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" fill="currentColor" />;
    case "kreuz":
      return <path d="M12 5.5v13M5.5 12h13" strokeWidth="3.4" />;
    case "dolch":
      return <path d="m12 4 3 9-3 7-3-7zM8.5 13h7" />;
    default:
      return <circle cx="12" cy="12" r="3.2" />;
  }
}

/** Rollen-Bodensymbol (rund, in Rollenfarbe). `roh` ist die Rolle aus der Lesesonde; fehlt sie, steht das neutrale Symbol. */
export function KampfRolleSymbol({ roh, klasse = "" }: { roh: string | null | undefined; klasse?: string }) {
  const rolle = kampfRolleVon(roh);
  const farbe = rolle?.farbe ?? KAMPF_ROLLE_NEUTRAL.farbe;
  return (
    <span
      className={`kr-sym ${rolle ? "" : "offen"} ${klasse}`}
      style={{ ["--rf" as string]: farbe } as CSSProperties}
      role="img"
      aria-label={rolle?.name ?? KAMPF_ROLLE_NEUTRAL.name}
      title={rolle ? `${rolle.name} · ${rolle.legende}` : KAMPF_ROLLE_NEUTRAL.legende}
      data-rolle={rolle?.id ?? "offen"}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <Glyphe symbol={rolle?.symbol ?? "ring"} />
      </svg>
    </span>
  );
}

/** Rolle als Wort mit Symbol (Spalte „Rolle“ im Blatt Leistung). */
export function KampfRolleZelle({ roh }: { roh: string | null | undefined }) {
  const rolle = kampfRolleVon(roh);
  return (
    <span className={`kr-zelle ${rolle ? "" : "offen"}`} data-testid="arena-kampf-rolle-zelle">
      <KampfRolleSymbol roh={roh} />
      <span>{rolle?.name ?? "–"}</span>
    </span>
  );
}

/** Legende „Rollen“ (links, Zeile unter der Spaltenüberschrift, über den Karten): zu, nur die fünf Zeichen in einer Zeile; die Erklärung klappt beim Darüberfahren nach unten über die Karten auf, nie über die Bühne (Runde 3 T3: lag vorher unter den Karten über der Bühne). */
export function KampfRollenLegende() {
  return (
    <div className="kr-legende kompakt im-kopf" data-testid="arena-kampf-legende" tabIndex={0} aria-label="Rollen und woran man sie erkennt">
      <div className="kr-zeile">
        <span className="kr-kopf">Rollen</span>
        {KAMPF_ROLLEN_REIHE.map((r) => (
          <KampfRolleSymbol key={r.id} roh={r.id} />
        ))}
      </div>
      <ul className="kr-liste">
        {KAMPF_ROLLEN_REIHE.map((r) => (
          <li key={r.id}>
            <KampfRolleSymbol roh={r.id} />
            <span>
              <b>{r.name}</b>
              <small>{r.legende}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Inhalt der Hover-Karte einer Spielerkarte im Kampf (Chris 18.12.: Hover mit Inhalt statt Text-Tooltip): Rolle mit Legende, Zeilen, Puste mit Balken. Reine Anzeige. */
export function KampfKartenHover({ name, roh, zeilen, puste, pers }: { name: string; roh: string | null | undefined; zeilen: KampfHoverZeile[]; puste: number | null | undefined; pers?: string | null }) {
  const rolle = kampfRolleVon(roh);
  const stil = kampfStilVon(pers);
  const stufe = kampfPusteStufe(puste);
  const pusteText = kampfPusteText(puste);
  return (
    <div className="kk-hover" data-testid="arena-kampf-hover">
      <div className="bc-hk__kopf">
        <KampfRolleSymbol roh={roh} />
        <b>{name}</b>
        <span style={{ color: rolle?.farbe ?? KAMPF_ROLLE_NEUTRAL.farbe }}>{rolle?.name ?? KAMPF_ROLLE_NEUTRAL.name}</span>
      </div>
      {stil ? (
        <div className="kk-stil" data-stil={stil.id}>
          <b>{stil.name}</b>
          <small>{stil.zeile}</small>
        </div>
      ) : null}
      <dl className="kk-zeilen">
        {zeilen.map((z) => (
          <div key={z.label} className={`kk-zeile ${z.ton ?? ""}`}>
            <dt>{z.label}</dt>
            <dd className="t">{z.wert}</dd>
          </div>
        ))}
      </dl>
      {pusteText && stufe ? (
        <div className={`kk-puste ${stufe}`}>
          <span className="bc-hk__balken">
            <i style={{ width: `${Math.max(0, Math.min(100, puste ?? 0))}%` }} />
          </span>
          <small>Puste {pusteText}</small>
        </div>
      ) : null}
      <div className="bc-hk__klein">{rolle ? `${rolle.name}: ${rolle.legende}` : KAMPF_ROLLE_NEUTRAL.legende}</div>
    </div>
  );
}
