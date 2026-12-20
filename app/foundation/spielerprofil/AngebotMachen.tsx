"use client";

import { pronomen } from "@/lib/text/pronomen";
import { useMemo, useState } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ANGEBOT_STATUS_TEXT, angebotGrundText, angebotLebt, angeboteVonKaeufer } from "@/lib/market/angebot-lesen";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { vormerkGrundText } from "@/lib/market/vormerk-regel";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";

/** Gruende, die der Server beim Anlegen nennt, in einem Satz (sonst `vormerkGrundText`). */
const ANLEGEN_GRUND: Record<string, string> = {
  regel_aus: "Angebote an andere Teams gibt es in diesem Spielstand nicht.",
  kein_fenster: "In dieser Saison kommt kein Transferfenster mehr.",
  eigenes_team: "Das ist dein eigener Spieler.",
  spieler_nicht_im_kader: "Der Spieler gehört keinem Team mehr.",
  betrag_ungueltig: "Gib einen Betrag über 0 ein.",
  betrag_zu_hoch: "Das Gebot liegt weit über dem Marktwert. Bitte prüfen.",
  vertrag_endet: "Der Vertrag läuft aus, der Spieler wird ablösefrei. Warte aufs Fenster.",
  schon_offen_fuer_spieler: "Du hast für den Spieler schon ein Angebot laufen.",
  zu_viele_offene: "Höchstens drei Angebote gleichzeitig.",
  budget_reicht_nicht: "Das Budget reicht nicht (abzüglich Vormerkungen und anderer Angebote).",
  vorstand_budget: "Der Vorstand gibt dafür nicht genug Transferbudget frei.",
  player_sold_this_season_unavailable: "Der Spieler ist nach dem Abgang für alle Teams gesperrt, bis zum Fenster der nächsten Saison.",
  nicht_dein_angebot: "Das ist nicht dein Angebot.",
};

/**
 * ANGEBOT AN EIN ANDERES TEAM (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`): im Profil eines Spielers, den ein anderes Team hat. Das Gebot
 * wird im Budget reserviert; die Verkaeufer-KI antwortet im Spieltagsabschluss (Annahme, Gegenforderung, Absage), ein Wechsel laeuft nur im
 * Transferfenster. Den verlangten Preis (Richtpreis) zeigt das Profil nicht: er bleibt verdeckt, bis das Team antwortet.
 */
export function AngebotMachen({ data, gameState, weg }: { data: PlayerDetailDrawerData; gameState: GameState; weg: AngebotWeg }) {
  const aktiv = angebotVorgangFuer(gameState, gameState.matchdayState?.matchdayId ?? null) === "neu";
  const marktwert = data.marketValue ?? 0;
  const [betrag, setBetrag] = useState<string>(marktwert > 0 ? marktwert.toFixed(1) : "");
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const meine = useMemo(
    () => (weg.meinTeamId ? angeboteVonKaeufer(gameState, weg.meinTeamId).filter((a) => a.playerId === data.playerId) : []),
    [gameState, weg.meinTeamId, data.playerId],
  );
  const laufend = meine.find(angebotLebt) ?? null;
  const letztes = meine[0] ?? null;
  if (!aktiv || !weg.meinTeamId || weg.meinTeamId === data.teamId) return null;
  const zahl = Number(betrag.replace(",", "."));
  const gueltig = Number.isFinite(zahl) && zahl > 0;

  async function abschicken() {
    if (!gueltig || busy) return;
    setBusy(true);
    setMeldung(null);
    try {
      const antwort = await weg.biete(data.playerId, Math.round(zahl * 100) / 100);
      setMeldung(
        antwort.ok
          ? { ok: true, text: "Angebot abgegeben. Das Team antwortet im nächsten Spieltagsabschluss, das Geld ist reserviert." }
          : { ok: false, text: ANLEGEN_GRUND[antwort.reason ?? ""] ?? vormerkGrundText(antwort.reason) },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="spr-vor spr-angebot" data-testid="spielerprofil-angebot" title={`Du bietest dem Team Geld für ${{ m: "diesen Spieler", f: "diese Spielerin", n: "dieses Wesen" }[pronomen(data.gender).key]}. ${pronomen(data.gender).Er} wechselt nur im Transferfenster (Saisonmitte, Saisonwechsel), ohne Abschlag. Das Team nennt ${pronomen(data.gender).sein("en")} Preis erst mit der Antwort.`}>
      <h4>Angebot an {data.teamName ?? "das Team"}</h4>
      {laufend ? (
        <div data-testid="spielerprofil-angebot-laufend">
          Dein Angebot: <b>{geld(laufend.status === "gegenforderung" && laufend.gegenBetrag != null ? laufend.gegenBetrag : laufend.betrag, 1)}</b>, {ANGEBOT_STATUS_TEXT[laufend.status]}
          {laufend.status === "gegenforderung" ? ". Antworte unter „Vorgemerkt“ im Transfermarkt oder im Postfach." : "."}
        </div>
      ) : (
        <>
          <div className="spr-angebot-zeile">
            <label>
              <span>Dein Gebot in C</span>
              <input
                type="text"
                inputMode="decimal"
                value={betrag}
                onChange={(e) => setBetrag(e.target.value)}
                aria-label="Gebot in C"
                data-testid="spielerprofil-angebot-betrag"
              />
            </label>
            <small>Marktwert {geld(marktwert, 1)}</small>
            <button type="button" className={`spr-kn is-gold${!gueltig || busy ? " is-zu" : ""}`} disabled={!gueltig || busy} onClick={() => void abschicken()} data-testid="spielerprofil-angebot-senden">
              Angebot abgeben
            </button>
          </div>
          {letztes && !angebotLebt(letztes) ? (
            <div data-testid="spielerprofil-angebot-letztes">
              Letztes Angebot ({geld(letztes.betrag, 1)}): {ANGEBOT_STATUS_TEXT[letztes.status]}
              {letztes.grund ? `. ${angebotGrundText(letztes.grund)}` : ""}.
            </div>
          ) : null}
        </>
      )}
      {meldung ? (
        <div className={meldung.ok ? "is-plus" : "is-minus"} role="status" data-testid="spielerprofil-angebot-meldung">
          {meldung.text}
        </div>
      ) : null}
    </div>
  );
}
