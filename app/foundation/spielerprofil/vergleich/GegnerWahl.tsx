"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { leseZuletztAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";

/**
 * Auswahl des Vergleichsspielers (Chris, 20.12.): „Zuletzt angesehen“ (lokal im Browser, je Manager-Team) und „Aus deinem Kader“
 * (die besten nach Stärke). REINE ANZEIGE, nichts im Spielstand.
 */

export type Wahlzeile = { id: string; name: string; unter: string; bild: string | null };
export type Wahlgruppe = { titel: string; zeilen: Wahlzeile[] };

/** Gruppen der Auswahl. `ausser` ist der Spieler, dessen Profil offen ist (er kann nicht gegen sich selbst antreten). */
export function baueWahlGruppen(gameState: GameState, betrachterTeamId: string | null, ausser: string): Wahlgruppe[] {
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const teamName = (spielerId: string) => {
    const eintrag = gameState.rosters.find((r) => r.playerId === spielerId);
    const team = eintrag ? gameState.teams.find((t) => t.teamId === eintrag.teamId) : null;
    return eintrag ? `${team?.name ?? "Team"}${eintrag.teamId === betrachterTeamId ? " · dein Team" : ""}` : "Vertragslos";
  };
  const zeile = (id: string): Wahlzeile | null => {
    const p = spielerVon.get(id);
    return p ? { id, name: p.name, unter: teamName(id), bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl ?? null, p.portraitPath ?? null) } : null;
  };
  const zuletzt = leseZuletztAngesehen(betrachterTeamId)
    .filter((id) => id !== ausser)
    .map(zeile)
    .filter((z): z is Wahlzeile => z != null)
    .slice(0, 4);
  const schonGenannt = new Set(zuletzt.map((z) => z.id));
  const karte = getCachedPlayerRatingContractMap(gameState);
  const kader = gameState.rosters
    .filter((r) => r.teamId === betrachterTeamId && r.playerId !== ausser && !schonGenannt.has(r.playerId))
    .map((r) => r.playerId)
    .sort((x, y) => (karte.get(y)?.ovrNormalized ?? 0) - (karte.get(x)?.ovrNormalized ?? 0))
    .map(zeile)
    .filter((z): z is Wahlzeile => z != null)
    .slice(0, 6);
  return [
    { titel: "Zuletzt angesehen", zeilen: zuletzt },
    { titel: "Aus deinem Kader", zeilen: kader },
  ].filter((g) => g.zeilen.length > 0);
}

export function GegnerWahl({
  gameState,
  betrachterTeamId,
  ausser,
  gegnerId,
  onWaehle,
  beschriftung,
  onLoesche,
}: {
  gameState: GameState;
  betrachterTeamId: string | null;
  ausser: string;
  gegnerId: string | null;
  onWaehle: (id: string) => void;
  beschriftung: string;
  /** Gesetzt: oben in der Liste steht „Kein Vergleich“ (für die Wahl im Kopf des Profils, wo der Vergleich auch aus sein darf). */
  onLoesche?: () => void;
}) {
  const [offen, setOffen] = useState(false);
  const huelle = useRef<HTMLSpanElement | null>(null);
  const liste = useRef<HTMLDivElement | null>(null);
  // Die Liste hängt per Portal an der Seitenwurzel und ist `fixed`: im Regieband (overflow hidden) würde sie sonst abgeschnitten (Chris 21.12.).
  const [lage, setLage] = useState<{ links: number; oben: number; hoehe: number } | null>(null);
  useLayoutEffect(() => {
    if (!offen || !huelle.current) return;
    const a = huelle.current.getBoundingClientRect();
    const breite = Math.min(340, window.innerWidth - 16);
    setLage({
      links: Math.max(8, Math.min(a.left, window.innerWidth - breite - 8)),
      oben: a.bottom + 6,
      hoehe: Math.max(160, Math.min(400, window.innerHeight - a.bottom - 20)),
    });
  }, [offen]);
  useEffect(() => {
    if (!offen) return;
    const beiKlick = (ereignis: MouseEvent) => {
      const ziel = ereignis.target as Node;
      if (huelle.current && !huelle.current.contains(ziel) && !(liste.current && liste.current.contains(ziel))) setOffen(false);
    };
    const beiTaste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape") {
        // Escape schließt nur die Auswahl, nicht zusätzlich das Profil (die Shell hört auf Escape als „Zurück“).
        ereignis.stopPropagation();
        setOffen(false);
      }
    };
    document.addEventListener("mousedown", beiKlick);
    document.addEventListener("keydown", beiTaste);
    return () => {
      document.removeEventListener("mousedown", beiKlick);
      document.removeEventListener("keydown", beiTaste);
    };
  }, [offen]);
  const gruppen = useMemo(() => (offen ? baueWahlGruppen(gameState, betrachterTeamId, ausser) : []), [offen, gameState, betrachterTeamId, ausser]);
  return (
    <span className="vgl-wahl" ref={huelle}>
      <button type="button" className={`vgl-knopf${offen ? " is-an" : ""}`} onClick={() => setOffen(!offen)} aria-expanded={offen} data-testid="vergleich-wahl">
        ⇄ {beschriftung}
      </button>
      {offen && lage && typeof document !== "undefined"
        ? createPortal(
        <div className="bc spr vgl-portal">
        <div
          className="vgl-liste vgl-liste--fest"
          ref={liste}
          role="listbox"
          aria-label="Spieler zum Vergleich"
          data-testid="vergleich-auswahl"
          style={{ left: lage.links, top: lage.oben, maxHeight: lage.hoehe }}
        >
          {onLoesche ? (
            <button
              type="button"
              role="option"
              aria-selected={gegnerId == null}
              className="vgl-zeile vgl-zeile--kein"
              data-testid="vergleich-gegner-keiner"
              onClick={() => {
                onLoesche();
                setOffen(false);
              }}
            >
              <span className="vgl-ohne" />
              <span>
                <b>Kein Vergleich</b>
                <em>Nur dieser Spieler</em>
              </span>
            </button>
          ) : null}
          {gruppen.length === 0 ? <span className="vgl-leer">Noch kein anderer Spieler zur Auswahl.</span> : null}
          {gruppen.map((gruppe) => (
            <div key={gruppe.titel} className="vgl-gruppe">
              <small>{gruppe.titel}</small>
              {gruppe.zeilen.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  role="option"
                  aria-selected={z.id === gegnerId}
                  className="vgl-zeile"
                  data-testid={`vergleich-gegner-${z.id}`}
                  onClick={() => {
                    onWaehle(z.id);
                    setOffen(false);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {z.bild ? <img src={z.bild} alt="" /> : <span className="vgl-ohne" />}
                  <span>
                    <b>{z.name}</b>
                    <em>{z.unter}</em>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
        </div>,
        document.body,
      )
        : null}
    </span>
  );
}
