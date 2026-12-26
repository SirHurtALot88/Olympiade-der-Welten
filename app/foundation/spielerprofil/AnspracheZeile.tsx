"use client";

import { useState } from "react";

import type { AnspracheEintrag } from "@/lib/data/olyDataTypes";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import {
  ANSPRACHE_TOENE,
  ANSPRACHE_TON_WORT,
  anspracheFormNachSpieltag,
  anspracheHaltung,
  anspracheHinweis,
  anspracheVon,
  type AnspracheTon,
} from "@/lib/morale/ansprache-kern";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import "./ansprache-zeile.css";

/** Was nach dem Klick dasteht. */
const GETAN: Record<AnspracheTon, string> = { loben: "Gelobt.", klartext: "Klartext geredet.", ruhe: "Ruhe gegeben." };
const KLEIN: Record<AnspracheTon, string> = { loben: "gelobt", klartext: "Klartext", ruhe: "Ruhe gegeben" };

const zahl = (wert: number) => wert.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const vz = (wert: number) => (wert > 0 ? `+${zahl(wert)}` : wert < 0 ? `−${zahl(-wert)}` : "±0");
const ton = (wert: number) => (wert > 0 ? "is-gut" : wert < 0 ? "is-schlecht" : "");

/**
 * ANSPRACHE im Profil (26.12., Skizze `menschen-knoepfe-26-12/1-ansprache.png`): ein Klick, kein Fenster, nicht zurückzunehmen.
 * Vor der Wahl nur ein Charakterhinweis in neutralen Farben, erst danach Zahlen. Nur für Spieler des aktiven Teams und nur,
 * solange `anspracheOffen` es erlaubt (Regel `menschenRegel`, Teil „gespraech“; geprüft im Überblick). Schreibweg `POST /api/ansprache`.
 */
export function AnspracheZeile({ data }: { data: PlayerDetailDrawerData }) {
  const kontext = useFoundationStateOptional();
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const gameState = kontext?.gameState ?? null;
  const teamId = kontext?.activeManagerTeamId ?? null;
  const playerId = data.playerId;

  // Wem die Zeile gezeigt wird, entscheidet der Überblick (eigenes aktives Team, nicht nur Ansicht, `anspracheOffen`).
  if (!kontext || !gameState || !teamId) return null;
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player || !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) return null;
  const matchdayId = gameState.matchdayState.matchdayId;

  const spieltage = gameState.season.matchdayIds ?? [];
  const nummer = spieltage.indexOf(matchdayId) + 1;
  const eintrag: AnspracheEintrag | null = anspracheVon(gameState, teamId, matchdayId);
  const naechste = nummer < spieltage.length ? `nächste Ansprache vor Spieltag ${nummer + 1}` : "nächste Ansprache in der neuen Saison";

  async function sprich(wahl: AnspracheTon) {
    if (!kontext || !teamId) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/ansprache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId: kontext.activeSaveId, teamId, playerId, ton: wahl, matchdayId, activeManagerTeamId: teamId, source: kontext.readMeta.source },
            readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const payload = (await antwort.json().catch(() => ({}))) as { ok?: boolean; meldung?: string };
      // Den Stand holt der Server: er bucht auch die Moral und die Ansprachen der KI-Klubs.
      await kontext.loadSave(kontext.activeSaveId);
      if (!antwort.ok || !payload.ok) setMeldung(payload.meldung ?? "Das hat nicht geklappt.");
    } catch {
      setMeldung("Nicht gespeichert. Bitte noch einmal versuchen.");
    } finally {
      setLaeuft(false);
    }
  }

  let inhalt;
  let rechts: string;
  if (eintrag && eintrag.playerId === playerId) {
    const moralJetzt = gameState.playerMoraleState?.find((m) => m.playerId === playerId && m.teamId === teamId)?.morale ?? null;
    const form = anspracheFormNachSpieltag(eintrag);
    inhalt = (
      <div className="sps-ansprache-satz" data-testid="ansprache-ergebnis">
        <span>
          <b>{GETAN[eintrag.ton]}</b> {player.name} {anspracheHaltung(player, eintrag.ton).grund}.
        </span>
        {moralJetzt != null ? (
          <span>
            <i>Moral</i> {zahl(moralJetzt - eintrag.moral)} → <b>{zahl(moralJetzt)}</b> <b className={ton(eintrag.moral)}>{vz(eintrag.moral)}</b>
          </span>
        ) : null}
        {form !== 0 ? (
          <span>
            <i>Form nach dem Spieltag</i> <b className={ton(form)}>{vz(form)} zusätzlich</b>
          </span>
        ) : null}
      </div>
    );
    rechts = naechste;
  } else if (eintrag) {
    const anderer = gameState.players.find((p) => p.id === eintrag.playerId)?.name ?? "ein anderer Spieler";
    inhalt = (
      <div className="sps-ansprache-satz" data-testid="ansprache-vergeben">
        <span>
          <i>Diesmal schon vergeben:</i> {anderer}, {KLEIN[eintrag.ton]}.
        </span>
      </div>
    );
    rechts = naechste;
  } else {
    inhalt = (
      <div className="sps-ansprache-wahl">
        {ANSPRACHE_TOENE.map((wahl) => (
          <button key={wahl} type="button" disabled={laeuft} onClick={() => void sprich(wahl)} data-testid={`ansprache-${wahl}`}>
            <b>{ANSPRACHE_TON_WORT[wahl]}</b>
            <span>{anspracheHinweis(gameState, teamId, player, wahl)}</span>
          </button>
        ))}
      </div>
    );
    rechts = "eine je Spieltag · gilt sofort";
  }

  return (
    <section className="sps-ansprache" data-testid="spielerprofil-ansprache">
      <header>
        <h3>Ansprache</h3>
        <small>vor Spieltag {nummer}</small>
      </header>
      {inhalt}
      <p
        className="sps-ansprache-rechts"
        title="Eine Ansprache je Spieltag für den ganzen Klub. Die Moral ändert sich sofort, die Form erst nach dem Spieltag. Der falsche Ton schadet, derselbe Ton an denselben Spieler wirkt jedes Mal schwächer. Nicht zurückzunehmen."
      >
        {meldung ?? rechts}
      </p>
    </section>
  );
}
