"use client";

/**
 * „Spieler will weg“ (22.12.): die Angebote zur Vertragsaufloesung. Die Karte steht nur da, wenn wirklich jemand gehen will; ohne Angebot rendert sie nichts.
 * Preise rechnet der Server (`/api/contracts/dissolution`), hier wird nur gezeigt. Jede Folge, die hier steht, hat der Code auch.
 */
import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { NamenLink } from "@/components/foundation/broadcast";
import type { ContractDissolutionOffer } from "@/lib/morale/contract-dissolution-service";
import { pronomen } from "@/lib/text/pronomen";
import type { GameState } from "@/lib/data/olyDataTypes";

import { de } from "../transfermarkt-modern/tm-format";
import "./aufloesung.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

export type TeamAufloesungProps = {
  gameState: GameState;
  angebote: readonly ContractDissolutionOffer[];
  beschaeftigt: string | null;
  portraitVon: (playerId: string) => { src: string | null; initials: string } | null;
  onEntscheiden: (playerId: string, entscheidung: "accepted" | "declined") => void;
  onOpenSpieler: (playerId: string) => void;
};

export default function TeamAufloesung({ gameState, angebote, beschaeftigt, portraitVon, onEntscheiden, onOpenSpieler }: TeamAufloesungProps) {
  // Aufloesen ist endgueltig: erst die Nachfrage, dann wird gebucht.
  const [nachfrage, setNachfrage] = useState<string | null>(null);
  if (angebote.length === 0) return null;
  return (
    <section className="tsa" data-testid="team-aufloesung">
      <div className="tsa-kopf">
        <h3>{angebote.length === 1 ? "Ein Spieler will weg" : `${angebote.length} Spieler wollen weg`}</h3>
        <span>Ohne Entscheidung bleibt alles, wie es ist.</span>
      </div>
      <ul className="tsa-liste">
        {angebote.map((angebot) => {
          const spieler = gameState.players.find((p) => p.id === angebot.playerId) ?? null;
          const pr = pronomen(spieler);
          const portrait = portraitVon(angebot.playerId);
          const zuWenig = angebot.kasseReicht === false;
          const netto = angebot.salePrice - angebot.payableBuyout;
          const kostet = angebot.ohneMarktwert || netto < 0;
          const laeuft = beschaeftigt === angebot.playerId;
          const Er = `${pr.er.slice(0, 1).toUpperCase()}${pr.er.slice(1)}`;
          const betrag = de(Math.abs(angebot.ohneMarktwert ? angebot.payableBuyout : netto));
          const fragt = nachfrage === angebot.playerId && !zuWenig;
          return (
            <li key={angebot.playerId} className="tsa-zeile" data-testid="team-aufloesung-zeile" data-player-id={angebot.playerId}>
              <span className="tsa-bild">
                <SpielerBildLink id={angebot.playerId}>
                  {portrait?.src ? <OptimizedMediaImage src={portrait.src} alt="" className="" loading="eager" fallback={<></>} /> : null}
                  <i>{portrait?.initials ?? angebot.playerName.slice(0, 1)}</i>
                </SpielerBildLink>
              </span>
              <div className="tsa-wer">
                <b>
                  <NamenLink onOpen={() => onOpenSpieler(angebot.playerId)} titel={`${angebot.playerName} · Spielerprofil öffnen`} testId="team-aufloesung-name">
                    {angebot.playerName}
                  </NamenLink>
                </b>
                <span>
                  Vertrag <VertragsEnde saison={vertragsEndSaisonFuerSpieler(gameState, angebot.playerId, angebot.teamId)} />
                  {angebot.previouslyDeclined ? " · fragt erneut" : ""}
                  {angebot.gruende?.length ? ` · Grund: ${angebot.gruende.join(", ")}` : ""}
                </span>
                <span className="tsa-nein">
                  Ablehnen: {Er} bleibt{angebot.moralSinkt ? ", wird noch unzufriedener" : ""} und darf nächste Saison erneut fragen.
                </span>
              </div>
              <div className="tsa-geld">
                <small>{kostet ? "Auflösen kostet dich" : "Auflösen bringt dir"}</small>
                <strong className="bc-t">{betrag} C</strong>
                {fragt ? (
                  <span className="tsa-frage" data-testid="team-aufloesung-nachfrage">
                    {angebot.playerName} verlässt das Team, du {kostet ? "zahlst" : "bekommst"} {betrag} C. Das lässt sich nicht zurücknehmen.
                  </span>
                ) : (
                  <span>
                    {angebot.verzichtSatz
                      ? `${angebot.verzichtSatz} ${Er} erlässt ${de(angebot.waivedBuyout)} von ${de(angebot.openBuyout)} C Abfindung.`
                      : angebot.ohneMarktwert
                      ? `Kein Erlös. ${Er} erlässt ${de(angebot.waivedBuyout)} von ${de(angebot.openBuyout)} C Restgehalt.`
                      : `Preis ${de(angebot.salePrice)} C minus ${de(angebot.payableBuyout)} C Restgehalt.`}
                  </span>
                )}
                {zuWenig ? <span className="tsa-warn" data-testid="team-aufloesung-kasse">Deine Kasse reicht dafür nicht.</span> : null}
                {angebot.inRaten ? <span data-testid="team-aufloesung-raten">Die Kasse reicht nicht: du zahlst in Raten je Spieltag, verteilt auf die restlichen Vertragsjahre.</span> : null}
              </div>
              <div className="tsa-knoepfe">
                {fragt ? (
                  <>
                    <button
                      type="button"
                      className="tsm-knopf tsa-endgueltig"
                      disabled={beschaeftigt != null}
                      onClick={() => {
                        setNachfrage(null);
                        onEntscheiden(angebot.playerId, "accepted");
                      }}
                      data-testid="team-aufloesung-bestaetigen"
                    >
                      Ja, auflösen
                    </button>
                    <button type="button" className="tsm-knopf" onClick={() => setNachfrage(null)} data-testid="team-aufloesung-abbrechen">
                      Abbrechen
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="tsm-knopf"
                      disabled={beschaeftigt != null || zuWenig}
                      title={zuWenig ? "Die Kasse reicht nicht" : "Fragt noch einmal nach"}
                      onClick={() => setNachfrage(angebot.playerId)}
                      data-testid="team-aufloesung-annehmen"
                    >
                      {laeuft ? "…" : "Auflösen"}
                    </button>
                    <button
                      type="button"
                      className="tsm-knopf"
                      disabled={beschaeftigt != null}
                      onClick={() => onEntscheiden(angebot.playerId, "declined")}
                      data-testid="team-aufloesung-ablehnen"
                    >
                      Ablehnen
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
