"use client";

/**
 * AUSWÄRTSREISE, eine Zeile unter dem Kopf der Einsatzliste (28.12., lib/reisen/). Nur bei Auswärtsspielen: Ziel, Entfernung,
 * Kosten und Wirkung. Bei weiten Fahrten drei kleine Knöpfe; ohne Klick gilt normal, nichts wird verlangt.
 * Zahlen aus derselben Rechnung wie die Buchung.
 */
import { useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import {
  auswaertsfahrt, eigeneReiseWahl, reisekostenCent, reisenAktiv, reisenAutomatisch, REISE_STUFEN, type ReiseStufe,
} from "@/lib/reisen/reisen-kern";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./reise-zeile.css";

const geld = (cent: number) => `${(cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;
const punkte = (stufe: ReiseStufe) => (REISE_STUFEN[stufe].erschoepfung ? `+${REISE_STUFEN[stufe].erschoepfung} Erschöpfung` : "keine zusätzliche Erschöpfung");

export function ReiseZeile({ gameState, saveId, teamId, matchdayId, gesperrt }: {
  gameState: GameState;
  saveId: string;
  teamId: string;
  matchdayId: string;
  gesperrt: boolean;
}) {
  const kontext = useFoundationStateOptional();
  const schluessel = `${teamId}:${matchdayId}`;
  const [gewaehlt, setGewaehlt] = useState<{ fuer: string; stufe: ReiseStufe; immer: boolean } | null>(null);
  const [immerHaken, setImmerHaken] = useState<boolean | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);

  // Der frischere Stand zählt: nach einer Wahl lädt die App den Spielstand neu, die Einsatzliste behält ihren.
  const stand = kontext?.gameState && kontext.gameState.seasonState.seasonId === gameState.seasonState.seasonId ? kontext.gameState : gameState;
  if (!reisenAktiv(gameState, matchdayId)) return null;
  const fahrt = auswaertsfahrt(gameState, teamId, matchdayId);
  if (!fahrt) return null;

  const eigen = gewaehlt?.fuer === schluessel ? gewaehlt.stufe : fahrt.weit ? eigeneReiseWahl(stand, teamId, matchdayId) : null;
  const automatik = fahrt.weit && !eigen && reisenAutomatisch(stand, teamId);
  const stufe: ReiseStufe = eigen ?? "normal";
  const immer = immerHaken ?? (gewaehlt?.fuer === schluessel ? gewaehlt.immer : Boolean(stand.seasonState.reisen?.wahl?.[teamId]?.immer));
  const liga1 = fahrt.liga === "liga1";

  async function waehle(wahl: ReiseStufe, alsImmer: boolean) {
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/reisen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId, teamId, matchdayId, stufe: wahl, immer: alsImmer, activeManagerTeamId: teamId, source: kontext?.readMeta.source },
            readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const payload = (await antwort.json().catch(() => ({}))) as { ok?: boolean; meldung?: string };
      if (!antwort.ok || !payload.ok) setMeldung(payload.meldung ?? "Das hat nicht geklappt.");
      else {
        setGewaehlt({ fuer: schluessel, stufe: wahl, immer: alsImmer });
        setImmerHaken(null);
        await kontext?.loadSave(saveId);
      }
    } catch {
      setMeldung("Nicht gespeichert. Bitte noch einmal versuchen.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="reise-zeile" data-testid="reise-zeile">
      <span className="reise-zeile__ziel">
        <small>Auswärts</small> <b>{fahrt.ort}</b> · {fahrt.entfernung.toLocaleString("de-DE")} Meilen
      </span>
      <span className="reise-zeile__wirkung" data-testid="reise-wirkung">
        {meldung ?? (automatik
          ? "Die Assistenz wählt nach Kasse und Müdigkeit"
          : <><b className="bc-t">{geld(reisekostenCent(fahrt.entfernung, liga1, stufe))}</b> · {REISE_STUFEN[stufe].gefuehl} ({punkte(stufe)})</>)}
      </span>
      {fahrt.weit ? (
        <span className="reise-zeile__wahl" role="group" aria-label="Wie fahren wir?">
          {(Object.keys(REISE_STUFEN) as ReiseStufe[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`bc-btn bc-btn--klein${!automatik && id === stufe ? " is-an" : ""}`}
              aria-pressed={!automatik && id === stufe}
              disabled={gesperrt || laeuft}
              title={`${REISE_STUFEN[id].gefuehl} (${punkte(id)})`}
              onClick={() => waehle(id, immer)}
            >
              {REISE_STUFEN[id].label} <span className="bc-t">{geld(reisekostenCent(fahrt.entfernung, liga1, id))}</span>
            </button>
          ))}
          <label className="reise-zeile__immer">
            <input
              type="checkbox"
              checked={immer}
              disabled={gesperrt || laeuft}
              onChange={(e) => {
                setImmerHaken(e.target.checked);
                void waehle(stufe, e.target.checked);
              }}
            />
            immer so
          </label>
        </span>
      ) : (
        <span className="reise-zeile__kurz">kurze Fahrt</span>
      )}
    </div>
  );
}
