"use client";

/**
 * DIE ASSISTENTIN FUER DIE ROUTINE (26.12., P12). Vorlage: das freigegebene Saison-Mockup, Ansicht 3 (rechte Spalte). Steht bis zur
 * neuen Startseite (P8) bei der Delegation, weil sie deren Ausbau ist. Nur eigene Teams; Regeln und Saetze aus `lib/assistent/`.
 */
import { useState } from "react";

import type { AssistentVorgaben, GameState, Team } from "@/lib/data/olyDataTypes";
import {
  ASSISTENT_GRENZEN,
  aufzaehlung,
  assistentBetrag,
  assistentFuer,
  assistentinSatz,
  berichtDerWoche,
  erledigtZeilen,
  geschonteSpielerIds,
  offeneFaelle,
} from "@/lib/assistent/assistent-stand";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { listGmIdsMitPortraet, getGmAussehen, gmPortraetPfad } from "@/lib/foundation/gm-aussehen";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";

/** Zuerst das Bild aus dem Mockup, dann ihm aehnliche; wer in diesem Spielstand als GM einen Klub fuehrt, scheidet aus. */
function assistentinPortrait(gameState: GameState): string | null {
  const vergeben = new Set(Object.values(gameState.seasonState.teamGeneralManagers ?? {}).map((a) => a.gmId));
  const wahl = [
    "gm-culture-keeper-09",
    "gm-systems-tinkerer-05",
    "gm-culture-keeper-03",
    "gm-depth-spammer-07",
    ...listGmIdsMitPortraet().filter((id) => getGmAussehen(id)?.geschlecht === "w"),
  ];
  return gmPortraetPfad(wahl.find((id) => !vergeben.has(id)) ?? wahl[0]);
}

function Gesicht({ gameState, playerId }: { gameState: GameState; playerId: string }) {
  const player = gameState.players.find((p) => p.id === playerId);
  const src = player ? getPlayerPortraitBrowserUrl(player.id, player.portraitUrl, player.portraitPath) : null;
  return (
    <span className="ein-as-ges" title={player?.name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={player?.name ?? ""} loading="lazy" /> : <b>{player?.name.slice(0, 1) ?? "?"}</b>}
    </span>
  );
}

function Regler(props: {
  titel: string;
  hinweis: string;
  wert: number;
  grenzen: { min: number; max: number; schritt: number };
  text: (wert: number) => string;
  gesperrt: boolean;
  onWert: (wert: number) => void;
  testId: string;
  ki?: string | null;
}) {
  const { wert, grenzen, gesperrt, onWert } = props;
  return (
    <div className="ein-as-zeile" data-testid={props.testId}>
      <span>
        <b>{props.titel}</b>
        <small>{props.ki ?? props.hinweis}</small>
      </span>
      {props.ki ? (
        <span className="wl ki">KI</span>
      ) : (
        <span className="ein-as-regler">
          <button type="button" aria-label={`${props.titel} weniger`} disabled={gesperrt || wert <= grenzen.min} onClick={() => onWert(wert - grenzen.schritt)}>
            −
          </button>
          <output>{props.text(wert)}</output>
          <button type="button" aria-label={`${props.titel} mehr`} disabled={gesperrt || wert >= grenzen.max} onClick={() => onWert(wert + grenzen.schritt)}>
            +
          </button>
        </span>
      )}
    </div>
  );
}

export function AssistentinKarte(props: {
  gameState: GameState;
  team: Team;
  saveId: string;
  roomContext: unknown;
  gesperrt: boolean;
  onGespeichert: () => Promise<unknown>;
  onFehler: (text: string) => void;
}) {
  const { gameState, team } = props;
  const [schreibt, setSchreibt] = useState(false);
  const assistent = assistentFuer(gameState, team.teamId);
  if (!assistent) return null;
  const { stand, bereich } = assistent;
  const vorgaben = stand.vorgaben;
  const gesperrt = props.gesperrt || schreibt;

  async function setze(teil: Partial<AssistentVorgaben>) {
    if (gesperrt) return;
    setSchreibt(true);
    try {
      const body = withRoomContextBody(
        { saveId: props.saveId, teamId: team.teamId, vorgaben: { ...vorgaben, ...teil }, activeManagerTeamId: team.teamId, controlMode: "manual" as const },
        props.roomContext as Parameters<typeof withRoomContextBody>[1],
      );
      const response = await fetch("/api/assistent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        props.onFehler(formatRoomWriteErrorCode(payload.error) ?? "Die Vorgabe konnte nicht gespeichert werden.");
        return;
      }
      await props.onGespeichert();
    } catch (error) {
      props.onFehler(error instanceof Error ? error.message : "Die Vorgabe konnte nicht gespeichert werden.");
    } finally {
      setSchreibt(false);
    }
  }

  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const gebaeudeName = (id: string) => FACILITY_CATALOG_BY_ID[id as FacilityId]?.label ?? id;
  const zeilen = erledigtZeilen(gameState, stand, { spieler: spielerName, gebaeude: gebaeudeName });
  const gesichter = [...new Set([...geschonteSpielerIds(gameState, stand), ...(berichtDerWoche(gameState, stand)?.verlaengert.map((v) => v.playerId) ?? [])])];
  const offen = offeneFaelle(gameState, team.teamId, stand).map((fall) => ({ ...fall, name: fall.art === "vertrag" ? spielerName(fall.id) : gebaeudeName(fall.id) }));
  const aktiv =
    (bereich.gebaeude && vorgaben.reparierenBisC > 0) || (bereich.vertraege && vorgaben.vertragBisC > 0) || (bereich.training && vorgaben.muedeLeicht);
  // Gleiche Gruende zusammenfassen, damit zwoelf teure Vertraege nicht zwoelf Zeilen werden.
  const gruende = new Map<string, typeof offen>();
  for (const fall of offen) gruende.set(fall.grund, [...(gruende.get(fall.grund) ?? []), fall]);
  const portrait = assistentinPortrait(gameState);

  return (
    <section className="ein-pan ein-as" aria-label="Deine Assistentin" data-testid="assistentin">
      <div className="ein-pk">
        <h2>Deine Assistentin</h2>
        <small>{team.name}: du gibst die Grenzen vor</small>
      </div>
      <div className="ein-pb">
        <div className="ein-as-kopf">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {portrait ? <img src={portrait} alt="" /> : null}
          <p data-testid="assistentin-satz">„{assistentinSatz({ aktiv, erledigt: zeilen.length, offen })}“</p>
        </div>
        <Regler
          titel="Reparieren"
          hinweis="Gebäude, höchstens je Woche"
          ki={bereich.gebaeude ? null : "Gebäude macht schon die KI"}
          wert={vorgaben.reparierenBisC}
          grenzen={ASSISTENT_GRENZEN.reparierenBisC}
          text={(w) => (w === 0 ? "aus" : assistentBetrag(w))}
          gesperrt={gesperrt}
          onWert={(w) => void setze({ reparierenBisC: w })}
          testId="assistentin-reparieren"
        />
        <Regler
          titel="Kleine Verträge"
          hinweis="bis zu diesem Gehalt verlängern"
          ki={bereich.vertraege ? null : "Verträge macht schon die KI"}
          wert={vorgaben.vertragBisC}
          grenzen={ASSISTENT_GRENZEN.vertragBisC}
          text={(w) => (w === 0 ? "aus" : assistentBetrag(w))}
          gesperrt={gesperrt}
          onWert={(w) => void setze({ vertragBisC: w })}
          testId="assistentin-vertraege"
        />
        {bereich.vertraege && vorgaben.vertragBisC > 0 ? (
          <Regler
            titel="Neue Laufzeit"
            hinweis="danach kein Wechsel im nächsten Fenster"
            wert={vorgaben.vertragSaisons}
            grenzen={ASSISTENT_GRENZEN.vertragSaisons}
            text={(w) => `${w} J.`}
            gesperrt={gesperrt}
            onWert={(w) => void setze({ vertragSaisons: w })}
            testId="assistentin-laufzeit"
          />
        ) : null}
        <div className="ein-as-zeile" data-testid="assistentin-training">
          <span>
            <b>Müde trainieren leicht</b>
            <small>{bereich.training ? "sonst gilt dein Plan" : "Training macht schon die KI"}</small>
          </span>
          {bereich.training ? (
            <button
              type="button"
              className={`ein-sw ein-as-sw${vorgaben.muedeLeicht ? " an" : ""}`}
              aria-pressed={vorgaben.muedeLeicht}
              aria-label="Müde trainieren leicht"
              disabled={gesperrt}
              onClick={() => void setze({ muedeLeicht: !vorgaben.muedeLeicht })}
            />
          ) : (
            <span className="wl ki">KI</span>
          )}
        </div>
        {zeilen.length > 0 ? (
          <div className="ein-as-fertig" data-testid="assistentin-erledigt">
            <b>Diese Woche erledigt</b>
            {zeilen.map((zeile) => (
              <span key={zeile}>
                <i aria-hidden="true">✓</i> {zeile}
              </span>
            ))}
            {gesichter.length > 0 ? (
              <div className="ein-as-reihe">
                {gesichter.slice(0, 6).map((id) => (
                  <Gesicht key={id} gameState={gameState} playerId={id} />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {offen.length > 0 ? (
          <div className="ein-as-offen" data-testid="assistentin-offen">
            <b>Das bleibt bei dir</b>
            {[...gruende.entries()].sort(([, a], [, b]) => Number(b[0]!.art === "vertrag") - Number(a[0]!.art === "vertrag")).map(([grund, faelle]) => (
              <div key={grund}>
                {faelle[0]!.art === "vertrag" ? (
                  <div className="ein-as-reihe">
                    {faelle.slice(0, 6).map((fall) => (
                      <Gesicht key={fall.id} gameState={gameState} playerId={fall.id} />
                    ))}
                  </div>
                ) : null}
                <span>
                  {aufzaehlung(faelle.slice(0, 3).map((f) => f.name))}
                  {faelle.length > 3 ? ` und ${faelle.length - 3} weitere` : ""}: {grund}.
                </span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="ein-hinw">Sie arbeitet nach jedem Spieltag und jeder Woche ohne Spiel. Die Trainingsregel gilt sofort.</p>
      </div>
    </section>
  );
}
