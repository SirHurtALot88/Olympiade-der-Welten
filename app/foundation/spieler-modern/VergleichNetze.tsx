"use client";

/**
 * NETZ IM SPIELER-VERGLEICH (Chris, 25.12.): jeder Spieler hat in seiner Spalte das Disziplin-Netz aus dem Profil. Wer
 * überfahren wird, legt sein Netz violett über die der anderen; nie mehr als zwei in einem Netz. Fremde Spieler: breites
 * Band aus der Scouting-Spanne bzw. der Nebel-Stufe, keine genauen Werte. REINE ANZEIGE.
 */
import { useMemo } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { GameState, Discipline } from "@/lib/data/olyDataTypes";
import { baueNetzFelder, eckenPunkt, nebelBereichText } from "@/lib/foundation/disziplin-netz-modell";
import { achseVonKategorie } from "@/lib/foundation/spielerprofil-modell";

import { EckKaestchen, NETZ_FLAECHE, NetzZeichnung, eckenFuer, type Ecke } from "../spielerprofil/start/StartNetz";
import { netzSeiteAusZeile, zeilenSicht, type SpielerZeile } from "./spieler-modell";

const FARBFELD = { skala: "absolut", feldName: "Absolut" } as const;

/** Ausschnitt der Profil-Fläche ohne den freien Rand links und rechts: so wird das Netz in der schmalen Spalte größer. */
const RAND = 30;
const BILD_BREITE = NETZ_FLAECHE.breite - 2 * RAND;

export function VergleichNetze({
  gameState,
  viewerTeamId,
  zeilen,
  disziplinen,
  hover,
  setHover,
}: {
  gameState: GameState;
  viewerTeamId: string | null;
  zeilen: SpielerZeile[];
  disziplinen: Discipline[];
  /** Überfahrener Spieler. */
  hover: string | null;
  setHover: (id: string | null) => void;
}) {
  const felder = useMemo(() => baueNetzFelder(gameState, viewerTeamId).absolut, [gameState, viewerTeamId]);
  const achsen = useMemo(() => new Map(disziplinen.map((d) => [d.id, achseVonKategorie(d.category)] as const)), [disziplinen]);
  const netze = zeilen.map((z) => {
    const ecken = eckenFuer(netzSeiteAusZeile(z, disziplinen));
    return { z, ecken, alsBand: ecken.some((e) => e.breite > 0 || e.wert == null) };
  });
  const oben = netze.find((n) => n.z.id === hover) ?? null;
  return (
    <div className="vr spm-netzreihe" style={{ ["--n" as string]: zeilen.length }} data-testid="spieler-vergleich-netze">
      <span>Netz</span>
      {netze.map((n) => {
        const gegner = oben && oben !== n ? oben : null;
        return (
          <span
            key={n.z.id}
            className={`spm-netzzelle${oben === n ? " is-oben" : ""}`}
            data-testid="spieler-vergleich-netz"
            data-player-id={n.z.id}
            data-band={n.alsBand ? "ja" : "nein"}
            tabIndex={0}
            onMouseEnter={() => setHover(n.z.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(n.z.id)}
            onBlur={() => setHover(null)}
          >
            <span className="spm-netz">
              <svg viewBox={`${RAND} 0 ${BILD_BREITE} ${NETZ_FLAECHE.hoehe}`} role="img" aria-label={`Netz mit acht Ecken für ${n.z.name}`}>
                <NetzZeichnung
                  achseVon={(id) => achsen.get(id) ?? "pow"}
                  ecken={n.ecken}
                  alsBand={n.alsBand}
                  gegner={gegner ? { ecken: gegner.ecken, alsBand: gegner.alsBand } : null}
                />
              </svg>
              {n.ecken.map((e) => (
                <EckName key={e.gruppe.id} ecke={e} zeile={n.z} disziplinen={disziplinen} feld={felder.get(e.gruppe.id)} />
              ))}
            </span>
            <span className="spm-netzfuss">
              {gegner ? (
                <>
                  <u aria-hidden /> {gegner.z.name}
                </>
              ) : n.alsBand ? (
                "Breites Band: nicht genau bekannt"
              ) : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Eckname mit Wert; der Hover nennt die Disziplinen der Ecke, so wie der Betrachter sie in der Tabelle sieht. */
function EckName({ ecke, zeile, disziplinen, feld }: { ecke: Ecke; zeile: SpielerZeile; disziplinen: Discipline[]; feld: number[] | undefined }) {
  const L = eckenPunkt(ecke.index, NETZ_FLAECHE.radius + NETZ_FLAECHE.eckAbstand, NETZ_FLAECHE.mitte);
  const seite = ecke.index === 0 ? "o" : ecke.index === 4 ? "u" : ecke.index < 4 ? "r" : "l";
  // Schräge Ecken etwas nach außen, damit Name und Wert nicht auf dem farbigen Rand liegen.
  const hoch = ecke.index === 1 || ecke.index === 7 ? -9 : ecke.index === 3 || ecke.index === 5 ? 9 : 0;
  const wert = ecke.wert == null ? "kein Wert" : ecke.breite > 0 ? nebelBereichText(ecke.wert, ecke.breite) : String(Math.round(ecke.wert));
  return (
    <HoverKarte<HTMLSpanElement>
      ausrichtung="mitte"
      inhalt={
        <>
          <div className="bc-hk__kopf">
            <b>{ecke.gruppe.name}</b>
            <span>{zeile.name}</span>
          </div>
          <div className="spm-netzkarte">
            {ecke.gruppe.disziplinen.map((id) => {
              const index = disziplinen.findIndex((d) => d.id === id);
              return index < 0 ? null : <Zeile key={id} name={disziplinen[index]!.name} text={zeilenSicht(zeile, "d", index).text} />;
            })}
          </div>
        </>
      }
    >
      {(p) => (
        <span
          {...p}
          className={`spm-netz__ecke is-${seite}`}
          style={{ left: `${((L[0] - RAND) / BILD_BREITE) * 100}%`, top: `${((L[1] + hoch) / NETZ_FLAECHE.hoehe) * 100}%` }}
          aria-label={`${ecke.gruppe.name}: ${wert}`}
        >
          <b>{ecke.gruppe.name}</b>
          <EckKaestchen wert={ecke.wert} breite={ecke.breite} mitteFarbe={ecke.mitteFarbe} feld={feld} felder={FARBFELD} ohneHover />
        </span>
      )}
    </HoverKarte>
  );
}

function Zeile({ name, text }: { name: string; text: string }) {
  return (
    <>
      <span>{name}</span>
      <b>{text}</b>
    </>
  );
}
