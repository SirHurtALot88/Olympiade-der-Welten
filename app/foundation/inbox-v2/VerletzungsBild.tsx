"use client";

/**
 * KÖRPERBILD IM VERLETZUNGSBRIEF (Chris 01.01., Skizze freigegeben): betroffene Stelle, Schwere, Ausfall, bleibender Schaden, frühere Verletzungen.
 * Reine Anzeige: liest dieselben Funktionen wie der Rest des Spiels (gezeigt = gebucht), keine Körperstelle wird gespeichert.
 */
import type { CSSProperties } from "react";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildPlayerInjuryHistoryFromEvents } from "@/lib/foundation/player-injury-history";
import { spieltageText, verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import {
  STELLE_HINTEN, STELLEN_NAME, istSeelischeVerletzung, koerperstelleFuer, umrissFuer, type Koerperstelle, type Umriss,
} from "@/lib/verletzung/verletzungs-koerperstelle";
import { punkteZahl, verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";

/** Punkte je Stelle im Feld 80 × 170; alle drei Umrisse haben dieselben Maße. Ellipse: [x, y, rx, ry]. */
const MARKEN: Record<Exclude<Koerperstelle, "ganz">, ReadonlyArray<readonly [number, number, number, number]>> = {
  kopf: [[40, 12, 10, 8]], gesicht: [[40, 19, 8, 7]], auge: [[36, 15, 3, 2.5], [44, 15, 3, 2.5]], hals: [[40, 29, 6, 5]],
  schulter: [[23, 40, 7, 7], [57, 40, 7, 7]], arm: [[17, 56, 5, 11], [63, 56, 5, 11]], hand: [[9, 90, 6, 7], [71, 90, 6, 7]],
  brust: [[40, 48, 13, 9]], flanke: [[29, 64, 6, 10]], bauch: [[40, 70, 11, 10]], ruecken: [[40, 60, 8, 22]], huefte: [[31, 90, 6, 6], [49, 90, 6, 6]],
  becken_hinten: [[40, 88, 13, 8]], oberschenkel: [[32, 103, 5, 11], [48, 103, 5, 11]], oberschenkel_hinten: [[32, 105, 5, 11], [48, 105, 5, 11]],
  knie: [[33, 122, 6, 6], [47, 122, 6, 6]], schienbein: [[33, 140, 4, 11], [47, 140, 4, 11]], wade: [[33, 138, 5, 11], [47, 138, 5, 11]],
  achilles: [[34, 154, 4, 8], [46, 154, 4, 8]], knoechel: [[34, 158, 5, 5], [46, 158, 5, 5]], fuss: [[33, 164, 7, 4], [47, 164, 7, 4]],
};

const MENSCH = "M34 28h12l14 7 8 22 4 30 3 8-8 3-3-11-5-30-2 30 5 20-2 14-1 38 3 10h-10l-1-46-3-16-1 0-3 16-1 46h-10l3-10-1-38-2-14 5-20-2-30-5 30-3 11-8-3 3-8 4-30 8-22z";

function Figur({ umriss, hinten, stelle }: { umriss: Umriss; hinten: boolean; stelle: Koerperstelle | null }) {
  const ganz = stelle === "ganz";
  const marken = stelle && stelle !== "ganz" && STELLE_HINTEN.has(stelle) === hinten ? MARKEN[stelle] : [];
  const fuellung = ganz ? "rgba(255,96,88,.28)" : "rgba(244,230,196,.05)";
  return (
    <figure style={{ margin: 0, textAlign: "center" }}>
      <svg viewBox="0 0 80 172" style={{ width: "calc(5.2 * var(--ibx-u))", height: "auto", display: "block" }} aria-hidden="true">
        <g fill={fuellung} stroke="var(--leise)" strokeWidth="1.4" strokeLinejoin="round">
          {umriss === "konstrukt" ? (
            <>
              <path d="M30 4h20v22H30z M35 26h10v5H35z M22 32h36v50H22z M26 82h28v12H26z" />
              <path d="M11 34h10v28H11z M59 34h10v28H59z M6 64h10v30H6z M64 64h10v30H64z M27 95h12v32H27z M41 95h12v32H41z M28 128h10v40H28z M42 128h10v40H42z" />
            </>
          ) : (
            <>
              <path d={MENSCH} />
              {umriss === "tier" ? (
                <>
                  <path d="M31 10 25 1l10 5c3-2 7-2 10 0l10-5-6 9c3 6 2 13-2 17l-2 4H35l-2-4c-4-4-5-11-2-17z" />
                  {hinten ? <path d="M36 86c0 26 2 44 14 58 6 7 14 10 24 9-8-3-14-9-18-18-6-14-10-32-12-49z" /> : null}
                </>
              ) : (
                <circle cx="40" cy="16" r="11.5" />
              )}
            </>
          )}
          {hinten && umriss !== "konstrukt" ? <path d="M40 36v46" fill="none" /> : null}
        </g>
        {marken.map(([x, y, rx, ry]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} fill="var(--warn)" opacity=".85" data-testid="verletzung-marke" />
        ))}
      </svg>
      <figcaption style={{ color: "var(--stumm)", fontSize: ".85em" }}>{hinten ? "hinten" : "vorne"}</figcaption>
    </figure>
  );
}

const ABSCHNITT: CSSProperties = { color: "var(--stumm)", textTransform: "uppercase", letterSpacing: ".08em", fontSize: ".78em", marginTop: ".7em" };

/**
 * `null`, wenn es keine laufende benannte Verletzung gibt (alte Regel, genesen): dann bleibt der Brief wie bisher.
 * `mitSchaden` = false im Folgeschaden-Brief, dort stehen die Punkte schon in den Kacheln.
 */
export function verletzungsBildDaten(gameState: GameState, spieler: Player) {
  const angabe = verletzungsAngabeFuer(gameState, spieler.id);
  if (!angabe) return null;
  const verlauf = buildPlayerInjuryHistoryFromEvents({ playerId: spieler.id, gameState, persistedHistory: spieler.injuryHistory });
  const stand = gameState.seasonState.playerAvailabilityState?.find((e) => e.playerId === spieler.id && e.injuryStatus === "injured");
  const laufend = verlauf.find((e) => e.seasonId === gameState.season.id && e.matchdayId === stand?.injuredAtMatchdayId) ?? null;
  const ereignis = gameState.seasonState.injuryEvents?.find(
    (e) => e.playerId === spieler.id && e.result === "injured" && e.seasonId === gameState.season.id && e.matchdayId === stand?.injuredAtMatchdayId,
  );
  return { angabe, art: ereignis?.art ?? null, frueher: verlauf.filter((e) => e.eventId !== laufend?.eventId) };
}

export function VerletzungsBild({ gameState, spieler, teamId, mitSchaden }: { gameState: GameState; spieler: Player; teamId: string | null; mitSchaden: boolean }) {
  const daten = verletzungsBildDaten(gameState, spieler);
  if (!daten) return null;
  const { angabe, art, frueher } = daten;
  const seelisch = istSeelischeVerletzung(art);
  const stelle = koerperstelleFuer(art, angabe.diagnose);
  const umriss = umrissFuer(spieler.race);
  const schaden = mitSchaden ? verletzungsSchaedenFuer(gameState, spieler.id, teamId).find((s) => s.titel === angabe.diagnose && s.seit.seasonId === gameState.season.id) : undefined;
  const farbe = seelisch ? "var(--tinte)" : angabe.schwere === "leicht" ? "var(--leise)" : angabe.schwere === "mittel" ? "var(--acht)" : "var(--warn)";
  return (
    <div
      data-testid="postfach-verletzungsbild"
      style={{ display: "flex", gap: "calc(1.1 * var(--ibx-u))", padding: "calc(.8 * var(--ibx-u))", border: "1px solid var(--linie)", borderRadius: "var(--r)", background: "var(--flaeche-2)" }}
    >
      {seelisch ? null : (
        <div style={{ display: "flex", gap: "calc(.5 * var(--ibx-u))", alignItems: "flex-start", flex: "none" }}>
          <Figur umriss={umriss} hinten={false} stelle={stelle} />
          <Figur umriss={umriss} hinten stelle={stelle} />
        </div>
      )}
      <div style={{ minWidth: 0, flex: 1, lineHeight: 1.45 }}>
        <div style={{ fontFamily: "var(--haus)", fontSize: "1.35em" }}>{angabe.diagnose}</div>
        <div>
          <b style={{ color: farbe }}>{angabe.schwereName}</b>
          <span style={{ color: "var(--leise)" }}> · {angabe.ursacheText}{stelle ? ` · ${STELLEN_NAME[stelle]}` : ""}</span>
        </div>
        <div style={{ marginTop: ".5em" }}>
          {angabe.restSpieltage == null ? <b>Fehlt {angabe.restText}</b> : <>Fehlt <b>noch {spieltageText(angabe.restSpieltage)}</b></>}
        </div>
        {angabe.restSpieltage != null ? (
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap", marginTop: ".25em" }} aria-hidden="true">
            {Array.from({ length: Math.min(angabe.restSpieltage, 20) }, (_, i) => (
              <i key={i} style={{ width: ".75em", height: ".75em", background: seelisch ? "var(--stumm)" : "var(--warn)", display: "block" }} />
            ))}
          </div>
        ) : null}
        {schaden ? (
          <div data-testid="verletzung-schaden">
            <div style={ABSCHNITT}>Bleibender Schaden</div>
            <div>{schaden.attribute.map((a) => `${a.name} −${punkteZahl(a.verloren)}`).join(" · ")}</div>
            <div>
              <span style={{ color: "var(--gut)" }}>{punkteZahl(schaden.kommtZurueck)} kommen zurück</span> · <span style={{ color: "var(--warn)" }}>{punkteZahl(schaden.bleibt)} bleiben weg</span>
            </div>
            {schaden.potenzial ? <div style={{ color: "var(--leise)" }}>{schaden.potenzial}</div> : null}
          </div>
        ) : null}
        <div style={ABSCHNITT}>Frühere Verletzungen</div>
        {frueher.length === 0 ? (
          <div style={{ color: "var(--leise)" }}>keine</div>
        ) : (
          <>
            {frueher.slice(0, 3).map((e) => (
              <div key={e.eventId} style={{ color: "var(--leise)" }}>
                {e.diagnose ?? "Verletzung"} · {(e.seasonName ?? e.seasonId).replace(/^Season/, "Saison")}, {e.matchdayLabel ?? ""}
              </div>
            ))}
            {frueher.length > 3 ? <div style={{ color: "var(--stumm)" }}>und {frueher.length - 3} weitere</div> : null}
          </>
        )}
      </div>
    </div>
  );
}
