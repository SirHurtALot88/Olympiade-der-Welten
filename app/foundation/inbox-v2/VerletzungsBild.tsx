"use client";

/**
 * KÖRPERBILD IM VERLETZUNGSBRIEF (Chris 01.01., Skizze freigegeben): betroffene Stelle, Schwere, Ausfall, bleibender Schaden, frühere Verletzungen.
 * Reine Anzeige: liest dieselben Funktionen wie der Rest des Spiels (gezeigt = gebucht), keine Körperstelle wird gespeichert.
 */
import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import type { CSSProperties } from "react";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildPlayerInjuryHistoryFromEvents } from "@/lib/foundation/player-injury-history";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { spanneText } from "@/lib/verletzung/verletzungs-spanne";
import {
  STELLE_HINTEN, STELLEN_NAME, istSeelischeVerletzung, koerperstelleFuer, umrissFuer, type Koerperstelle, type Umriss,
} from "@/lib/verletzung/verletzungs-koerperstelle";
import { punkteZahl, verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";

/** Punkte je Stelle im Feld 80 × 172; alle drei Umrisse haben dieselben Maße, jede Marke liegt innerhalb ihres Glieds. Ellipse: [x, y, rx, ry]. */
const MARKEN: Record<Exclude<Koerperstelle, "ganz">, ReadonlyArray<readonly [number, number, number, number]>> = {
  kopf: [[40, 11, 8, 6]], gesicht: [[40, 18, 7, 6]], auge: [[36, 14, 2.8, 2.3], [44, 14, 2.8, 2.3]], hals: [[40, 28, 5, 4]],
  schulter: [[22, 40, 5, 5], [58, 40, 5, 5]], arm: [[17, 54, 4, 9], [63, 54, 4, 9]], hand: [[11, 89, 3.5, 5], [69, 89, 3.5, 5]],
  brust: [[40, 47, 13, 9]], flanke: [[31, 66, 4, 9]], bauch: [[40, 70, 10, 10]], ruecken: [[40, 60, 7, 22]], huefte: [[32, 88, 5, 5], [48, 88, 5, 5]],
  becken_hinten: [[40, 85, 12, 6]], oberschenkel: [[32, 104, 5, 11], [48, 104, 5, 11]], oberschenkel_hinten: [[32, 106, 5, 11], [48, 106, 5, 11]],
  knie: [[32, 122, 5, 6], [48, 122, 5, 6]], schienbein: [[32, 141, 3.5, 11], [48, 141, 3.5, 11]], wade: [[32, 139, 4.5, 11], [48, 139, 4.5, 11]],
  achilles: [[32, 154, 3, 7], [48, 154, 3, 7]], knoechel: [[32, 159, 4, 4], [48, 159, 4, 4]], fuss: [[32, 165, 5, 3], [48, 165, 5, 3]],
};

/** Mensch und Tier teilen Rumpf, Arme und Beine; nur der Kopf (und beim Tier der Schwanz) unterscheidet sich. */
const ARME = "M21 34C14 36 12 41 11.5 48L7 85C5 92 7 97 11 97s5-4 5.5-9L21 64l6-14z M59 34c7 2 9 7 9.5 14L73 85c2 7 0 12-4 12s-5-4-5.5-9L59 64l-6-14z";
const BEINE = "M25 86h15l-.5 36-1 18-1 20 1.5 8H25l1.5-8-1-20-.5-18z M40 86h15v18l-.5 18-1 18-.5 20 2 8H41l1.5-8-1-20-1-18z";
const RUMPF = "M35 24v6l-14 4c-3 2-3 7 0 12l6 8 2 20-4 17q7 5 15 1q8 4 15-1l-4-17 2-20 6-8c3-5 3-10 0-12l-14-4v-6z";

function Figur({ umriss, hinten, stelle }: { umriss: Umriss; hinten: boolean; stelle: Koerperstelle | null }) {
  const ganz = stelle === "ganz";
  const marken = stelle && stelle !== "ganz" && STELLE_HINTEN.has(stelle) === hinten ? MARKEN[stelle] : [];
  const fuellung = ganz ? "rgba(255,96,88,.3)" : "var(--grund)";
  return (
    <figure style={{ margin: 0, textAlign: "center" }}>
      <svg viewBox="0 0 80 172" style={{ width: "calc(6.9 * var(--ibx-u))", height: "auto", display: "block" }} aria-hidden="true">
        <g fill={fuellung} stroke="var(--leise)" strokeWidth="1.4" strokeLinejoin="round">
          {umriss === "konstrukt" ? (
            <>
              <path d="M30 3h20v21H30z M35 24h10v7H35z M21 31h38v52H21z M25 83h30v10H25z" />
              <path d="M11 33h10v29H11z M59 33h10v29H59z M5 64h11v31H5z M64 64h11v31H64z M26 93h13v33H26z M41 93h13v33H41z M26 128h13v40H26z M41 128h13v40H41z" />
            </>
          ) : (
            <>
              <path d={ARME} />
              <path d={BEINE} />
              <path d={RUMPF} />
              {umriss === "tier" ? (
                <>
                  <path d="M31 10 25 1l10 5c3-2 7-2 10 0l10-5-6 9c3 6 2 13-2 17l-2 3H35l-2-3c-4-4-5-11-2-17z" />
                  {hinten ? <path d="M36 82c0 28 3 47 15 61 6 7 14 10 25 9-8-3-14-9-18-18-6-14-10-33-12-52z" /> : null}
                </>
              ) : (
                <circle cx="40" cy="14" r="11.5" />
              )}
            </>
          )}
          {hinten && umriss !== "konstrukt" ? <path d="M40 34v44" fill="none" /> : null}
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
  const karriereAus = istSportinvalide(gameState, spieler.id);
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
          {karriereAus ? <b>Karriereende</b> : angabe.spanne == null || angabe.vielleichtSaisonende ? <b>Fehlt {angabe.restText}</b> : <>Fehlt <b>noch {spanneText(angabe.spanne)}</b></>}
        </div>
        {!karriereAus && angabe.spanne != null ? (
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap", marginTop: ".25em" }} aria-hidden="true">
            {/* Volle Kästchen: sicher. Umrandete: vielleicht noch. */}
            {Array.from({ length: Math.min(angabe.spanne.max, 20) }, (_, i) => (
              <i key={i} style={{ width: ".75em", height: ".75em", boxSizing: "border-box", border: `1px solid ${seelisch ? "var(--stumm)" : "var(--warn)"}`, background: i < angabe.spanne!.min ? (seelisch ? "var(--stumm)" : "var(--warn)") : "transparent", display: "block" }} />
            ))}
          </div>
        ) : null}
        {schaden ? (
          <div data-testid="verletzung-schaden">
            <div style={ABSCHNITT}>Bleibender Schaden</div>
            <div>{schaden.attribute.map((a) => `${a.name} −${punkteZahl(a.verloren)}`).join(" · ")}</div>
            {karriereAus ? null : (
              <>
                <div>
                  <span style={{ color: "var(--gut)" }}>{punkteZahl(schaden.kommtZurueck)} kommen zurück</span> · <span style={{ color: "var(--warn)" }}>{punkteZahl(schaden.bleibt)} bleiben weg</span>
                </div>
                {schaden.potenzial ? <div style={{ color: "var(--leise)" }}>{schaden.potenzial}</div> : null}
              </>
            )}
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
