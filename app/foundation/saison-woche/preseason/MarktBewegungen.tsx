"use client";

/**
 * „Seit der letzten Runde“ und „Deine eigenen Gebote“ auf dem großen Markt (Mockup Markt und Klubbeziehungen). Die Rechnung steht rein in
 * `lib/foundation/saison-woche/markt-feed.ts`; beantwortet wird über `/api/transfermarkt/angebote`, verhandelt am Verhandlungstisch.
 */
import { merkeAbschlussWunsch } from "@/lib/foundation/postfach-wunsch";
import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import type { EigenesGebot, MarktBewegung } from "@/lib/foundation/saison-woche/markt-feed";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import { c } from "./gemeinsam";
import { TeamLink } from "@/components/foundation/broadcast";

function portrait(gameState: GameState, playerId: string) {
  const spieler = gameState.players.find((p) => p.id === playerId);
  return getPlayerPortraitBrowserUrl(playerId, spieler?.portraitUrl, spieler?.portraitPath);
}

/**
 * Die Bewegungen der Liga. `form`: `gross` füllt die leere Mitte, `spalte` steht schmal unter einer Liste (was nicht mehr ganz passt,
 * fällt als ganze Zeile weg), `breit` liegt zweispaltig unter den Vorschlägen.
 */
export function MarktFeed({
  gameState,
  zeilen,
  runde,
  form,
  onSpieler,
}: {
  gameState: GameState;
  zeilen: readonly MarktBewegung[];
  runde: number;
  form: "gross" | "spalte" | "breit";
  onSpieler: (playerId: string) => void;
}) {
  if (!zeilen.length && form !== "gross") return null;
  return (
    <section className={`dwo-t dpre-feed is-${form}`} data-testid="preseason-seit">
      <header>
        <h2>{runde === 1 ? "Schon passiert" : "Seit der letzten Runde"}</h2>
      </header>
      {zeilen.length ? (
        <ul>
          {zeilen.slice(0, form === "breit" ? 4 : 5).map((z) => {
            const klub = gameState.teams.find((t) => t.teamId === z.klubId);
            return (
              <li key={z.id} className={z.mein ? "is-mein" : undefined}>
                <button type="button" onClick={() => onSpieler(z.playerId)}>
                  <TeamLink id={z.klubId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-feed__wappen" src={klub ? getTeamLogoBrowserUrl(klub.teamId, klub.logoPath) : istAuslandKlubId(z.klubId) ? auslandLogoUrl(z.klubId) : null} alt="" fallbackLabel="?" /></TeamLink>
                  <span>
                    <span className="dpre-feed__satz">{z.satz.map((teil, i) => (teil.fett ? <b key={i}>{teil.text}</b> : <span key={i}>{teil.text}</span>))}</span>
                    <small>{z.folge}</small>
                  </span>
                  <OptimizedMediaImage className="dpre-feed__bild" src={portrait(gameState, z.playerId)} alt="" fallbackLabel="?" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="dpre-fertig">In der Liga ist es gerade ruhig.</p>
      )}
    </section>
  );
}

/** Meine Gebote mit ihrem Stand; auf eine Gegenforderung: zahlen, verhandeln oder lassen. */
export function EigeneGebote({
  props,
  gebote,
  max,
  nachAktion,
  onGespraech,
}: {
  props: WochenSeitenProps;
  gebote: readonly EigenesGebot[];
  /** So viele Zeilen haben Platz; der Rest steht im Postfach. */
  max: number;
  nachAktion: () => Promise<unknown>;
  /** Öffnet das Gespräch mit dem Spieler. */
  onGespraech: (playerId: string) => void;
}) {
  const { gameState, teamId, saveId, roomContext, oeffne } = props;
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  if (!gebote.length) return null;

  const antworte = async (angebotId: string, aktion: "gegen_annehmen" | "gegen_ablehnen") => {
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody({ saveId, teamId, activeManagerTeamId: teamId, angebotId, aktion }, roomContext ?? readFoundationRoomContextFromLocation()),
        ),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string };
      await nachAktion();
      if (!antwort.ok || daten.success === false) setMeldung(daten.error ? `${angebotGrundText(daten.error)}.` : "Das hat nicht geklappt.");
    } catch {
      setMeldung("Keine Verbindung zum Server.");
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <section className="dwo-t dpre-gebote" data-testid="preseason-gebote">
      <header>
        <h2>Deine eigenen Gebote</h2>
        {gebote.length > max ? (
          <small>
            <button type="button" className="dpre-link" onClick={() => oeffne.ansicht("inboxV2")}>
              {gebote.length - max} weitere im Postfach
            </button>
          </small>
        ) : null}
      </header>
      <ul>
        {gebote.slice(0, max).map((g) => (
          <li key={g.angebotId} className={`is-${g.stand}`}>
            <button type="button" className="dpre-gebote__wer" onClick={() => oeffne.spieler(g.playerId)}>
              <OptimizedMediaImage className="dpre-feed__bild" src={portrait(gameState, g.playerId)} alt="" fallbackLabel="?" />
              <span>
                <b>{g.name}</b>
                <small>{g.satz}</small>
              </span>
            </button>
            <div className="dpre-gebote__wege">
              {g.stand === "gegenforderung" ? (
                <>
                  <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte(g.angebotId, "gegen_annehmen")}>
                    {g.gegenBetrag != null ? `${c(g.gegenBetrag)} zahlen` : "Zahlen"}
                  </button>
                  <button
                    type="button"
                    className="dwo-kn is-gold"
                    disabled={laeuft}
                    onClick={() => (angebotsTischMoeglich(gameState, { angebotId: g.angebotId }) ? oeffneAngebotsTisch({ angebotId: g.angebotId }) : oeffne.spieler(g.playerId))}
                  >
                    Verhandeln
                  </button>
                  <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte(g.angebotId, "gegen_ablehnen")}>
                    Lassen
                  </button>
                </>
              ) : g.stand === "gespraech" ? (
                <button type="button" className="dwo-kn is-gold" onClick={() => onGespraech(g.playerId)}>
                  Gespräch führen
                </button>
              ) : g.stand === "bestaetigen" ? (
                <button type="button" className="dwo-kn is-gold" onClick={() => { merkeAbschlussWunsch({ saveId, teamId, art: "angebot", id: g.angebotId }); oeffne.ansicht("inboxV2"); }}>
                  Im Postfach bestätigen
                </button>
              ) : (
                <span className="dpre-gebote__chip">
                  {g.stand === "offen" ? "Antwort steht aus" : g.stand === "zugesagt" ? "Zugesagt" : g.stand === "gewonnen" ? "Da" : g.stand === "abgesagt" ? "Abgesagt" : "Verloren"}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
    </section>
  );
}
