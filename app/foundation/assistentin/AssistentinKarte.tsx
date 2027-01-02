"use client";

/**
 * DIE ASSISTENTIN FUER DIE ROUTINE (26.12., P12; seit P8 auf der Startseite, „Deine Woche“). Vorlage: das freigegebene
 * Saison-Mockup, Ansicht 3 (rechte Spalte). Nur eigene Teams; Regeln und Saetze aus `lib/assistent/`.
 */
import { useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { AssistentVorgaben, GameState, Team } from "@/lib/data/olyDataTypes";
import {
  ASSISTENT_GRENZEN,
  aufzaehlung,
  assistentBetrag,
  assistentinLage,
  berichtDerWoche,
  geschonteSpielerIds,
} from "@/lib/assistent/assistent-stand";
import { anfragenZeile, erinnerungen, grosserHinweis, quittung, sortierteAnfragen, type HinweisAntwort } from "@/lib/assistent/vorausschau";
import { oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { angebotsTischAktivFuer } from "@/lib/resolve/angebots-tisch";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";

import "./assistentin.css";
import { SpielerLink } from "@/components/foundation/broadcast";

const preis = (wert: number) => `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;

function Gesicht({ gameState, playerId }: { gameState: GameState; playerId: string }) {
  const player = gameState.players.find((p) => p.id === playerId);
  const bild = player ? getPlayerPortraitMediaModel(player) : null;
  return (
    <span className="assi-ges" title={player?.name}>
      <SpielerLink id={player?.id} als="span" className="durch-link">
        <OptimizedMediaImage className="assi-gesbild" src={bild?.src} alt={player?.name ?? ""} fallbackLabel={bild?.initials} />
      </SpielerLink>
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
    <div className="assi-zeile" data-testid={props.testId}>
      <span>
        <b>{props.titel}</b>
        <small>{props.ki ?? props.hinweis}</small>
      </span>
      {props.ki ? (
        <span className="assi-ki">KI</span>
      ) : (
        <span className="assi-regler">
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
  onMarkt: () => void;
  /** Fester Fuß unter der Karte (27.12.: „Erzähl mir …“). */
  fuss?: ReactNode;
}) {
  const { gameState, team } = props;
  const [schreibt, setSchreibt] = useState(false);
  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const gebaeudeName = (id: string) => FACILITY_CATALOG_BY_ID[id as FacilityId]?.label ?? id;
  const lage = assistentinLage(gameState, team.teamId, { spieler: spielerName, gebaeude: gebaeudeName });
  if (!lage) return null;
  const { stand, bereich, zeilen, offen, satz, aktiv } = lage;
  const vorgaben = stand.vorgaben;
  const gesperrt = props.gesperrt || schreibt;

  const hinweis = grosserHinweis(gameState, team.teamId);
  const erledigt = hinweis ? null : quittung(gameState, team.teamId);
  const merken = erinnerungen(gameState, team.teamId);
  const anfragen = bereich.vertraege ? sortierteAnfragen(gameState, team.teamId) : null;
  const anfrageText = anfragen ? anfragenZeile(anfragen) : null;
  const tisch = angebotsTischAktivFuer(gameState);

  async function schicke(inhalt: Record<string, unknown>) {
    if (gesperrt) return;
    setSchreibt(true);
    try {
      const body = withRoomContextBody(
        { saveId: props.saveId, teamId: team.teamId, ...inhalt, activeManagerTeamId: team.teamId, controlMode: "manual" as const },
        props.roomContext as Parameters<typeof withRoomContextBody>[1],
      );
      const response = await fetch("/api/assistent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        props.onFehler(
          payload.error === "hinweis_veraltet"
            ? "Die Lage hat sich geändert, schau noch einmal hin."
            : (formatRoomWriteErrorCode(payload.error) ?? "Das konnte nicht gespeichert werden."),
        );
        if (payload.error === "hinweis_veraltet") await props.onGespeichert();
        return;
      }
      await props.onGespeichert();
    } catch (error) {
      props.onFehler(error instanceof Error ? error.message : "Das konnte nicht gespeichert werden.");
    } finally {
      setSchreibt(false);
    }
  }

  const setze = (teil: Partial<AssistentVorgaben>) => schicke({ vorgaben: { ...vorgaben, ...teil } });
  const antworte = (antwort: HinweisAntwort) => schicke({ hinweis: { schluessel: hinweis!.schluessel, antwort } });

  const gesichter = [...new Set([...geschonteSpielerIds(gameState, stand), ...(berichtDerWoche(gameState, stand)?.verlaengert.map((v) => v.playerId) ?? [])])];
  // Gleiche Gruende zusammenfassen, damit zwoelf teure Vertraege nicht zwoelf Zeilen werden.
  const gruende = new Map<string, typeof offen>();
  for (const fall of offen) gruende.set(fall.grund, [...(gruende.get(fall.grund) ?? []), fall]);
  const portrait = assistentinPortrait(gameState);

  return (
    <section className="assi" aria-label="Deine Assistentin" data-testid="assistentin">
      <div className="assi-titel">
        <h2>Deine Assistentin</h2>
        <small>{team.name}: du gibst die Grenzen vor</small>
      </div>
      <div className="assi-inhalt">
        <div className="assi-kopf">
          {portrait ? <OptimizedMediaImage className="assi-portrait" src={portrait} alt="" fallbackLabel="A" loading="eager" /> : null}
          <div className={`assi-blase${hinweis ? " is-hinweis" : ""}`}>
            <p data-testid="assistentin-satz">„{hinweis?.satz ?? erledigt?.satz ?? satz}“</p>
            {hinweis ? <small data-testid="assistentin-grund">{hinweis.grund}</small> : null}
            {erledigt ? (
              <small>
                Von Hand aufstellen kannst du trotzdem.
                {erledigt.zurueck ? (
                  <button type="button" className="assi-zurueck" disabled={gesperrt} data-testid="assistentin-doch-nicht" onClick={() => void schicke({ hinweis: { schluessel: erledigt.zurueck, antwort: "doch_nicht" } })}>
                    Doch nicht
                  </button>
                ) : null}
              </small>
            ) : null}
          </div>
        </div>
        {hinweis ? (
          <div className="assi-knoepfe" data-testid="assistentin-hinweis">
            {hinweis.aktion?.art === "pausieren" ? (
              <button type="button" className="assi-ja" disabled={gesperrt} data-testid="assistentin-so-machen" onClick={() => void antworte("so_machen")}>
                So machen
              </button>
            ) : hinweis.aktion?.art === "markt" ? (
              <button type="button" className="assi-ja" onClick={props.onMarkt}>
                Zum Transfermarkt
              </button>
            ) : null}
            {hinweis.playerId ? <Gesicht gameState={gameState} playerId={hinweis.playerId} /> : null}
            <button type="button" className="assi-nein" disabled={gesperrt} data-testid="assistentin-lass-mal" onClick={() => void antworte("lass_mal")}>
              Lass mal
            </button>
          </div>
        ) : null}
        {merken.length > 0 || anfrageText ? (
          <div className="assi-merken" data-testid="assistentin-merken">
            <b>Nicht vergessen</b>
            {merken.map((e) => (
              <span key={e.schluessel}>{e.text}</span>
            ))}
            {anfrageText ? <span>{anfrageText}</span> : null}
            {anfragen?.ernste.map((a) => (
              <div key={a.angebotId} className="assi-anfrage">
                <Gesicht gameState={gameState} playerId={a.playerId} />
                <span>
                  <strong><SpielerLink id={a.playerId} als="span">{a.name}</SpielerLink></strong>
                  <small>
                    {a.klub} bietet {preis(a.betrag)}, Marktwert {preis(a.marktwert)}
                  </small>
                </span>
                {tisch && !a.ausland ? (
                  <button type="button" onClick={() => oeffneAngebotsTisch({ angebotId: a.angebotId })}>
                    Ansehen
                  </button>
                ) : null}
              </div>
            ))}
            {anfragen && anfragen.abgesagt.length > 0 ? (
              <details data-testid="assistentin-abgesagt">
                <summary>Was ich abgesagt habe</summary>
                {anfragen.abgesagt.map((a) => (
                  <small key={a.angebotId}>
                    <SpielerLink id={a.playerId} als="span">{a.name}</SpielerLink>: {a.klub} bot {preis(a.betrag)} bei {preis(a.marktwert)} Marktwert
                  </small>
                ))}
              </details>
            ) : null}
          </div>
        ) : null}
        <details className="assi-grenzen" open={!aktiv} data-testid="assistentin-grenzen">
          <summary>Deine Grenzen</summary>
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
        <div className="assi-zeile" data-testid="assistentin-training">
          <span>
            <b>Müde trainieren leicht</b>
            <small>{bereich.training ? "sonst gilt dein Plan" : "Training macht schon die KI"}</small>
          </span>
          {bereich.training ? (
            <button
              type="button"
              className={`assi-sw${vorgaben.muedeLeicht ? " an" : ""}`}
              aria-pressed={vorgaben.muedeLeicht}
              aria-label="Müde trainieren leicht"
              disabled={gesperrt}
              onClick={() => void setze({ muedeLeicht: !vorgaben.muedeLeicht })}
            />
          ) : (
            <span className="assi-ki">KI</span>
          )}
        </div>
        <Regler
          titel="Anfragen"
          hinweis="unter so viel vom Marktwert sage ich ab"
          ki={bereich.vertraege ? null : "Transfers macht schon die KI"}
          wert={vorgaben.anfragenAbProzent}
          grenzen={ASSISTENT_GRENZEN.anfragenAbProzent}
          text={(w) => (w === 0 ? "aus" : `${w} %`)}
          gesperrt={gesperrt}
          onWert={(w) => void setze({ anfragenAbProzent: w })}
          testId="assistentin-anfragen"
        />
          <p className="assi-hinweis">Sie arbeitet nach jedem Spieltag und jeder Woche ohne Spiel. Die Trainingsregel gilt sofort.</p>
        </details>
        {zeilen.length > 0 ? (
          <div className="assi-fertig" data-testid="assistentin-erledigt">
            <b>Diese Woche erledigt</b>
            {zeilen.map((zeile) => (
              <span key={zeile}>
                <i aria-hidden="true">✓</i> {zeile}
              </span>
            ))}
            {gesichter.length > 0 ? (
              <div className="assi-reihe">
                {gesichter.slice(0, 6).map((id) => (
                  <Gesicht key={id} gameState={gameState} playerId={id} />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {offen.length > 0 ? (
          <div className="assi-offen" data-testid="assistentin-offen">
            <b>Das bleibt bei dir</b>
            {[...gruende.entries()].sort(([, a], [, b]) => Number(b[0]!.art === "vertrag") - Number(a[0]!.art === "vertrag")).map(([grund, faelle]) => (
              <div key={grund}>
                {faelle[0]!.art === "vertrag" ? (
                  <div className="assi-reihe">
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
      </div>
      {props.fuss}
    </section>
  );
}
