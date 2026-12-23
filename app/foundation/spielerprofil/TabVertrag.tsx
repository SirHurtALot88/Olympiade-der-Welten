"use client";

import { darfFreigegebenWerden, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { useMemo, useState } from "react";

import type { AngebotKlauseln } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { SPIELTAGE_JE_SAISON, gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { gehaltAusJahresplan } from "@/lib/foundation/player-economy-contract";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { ForderungsKnoepfe } from "@/app/foundation/shared/ForderungsMarke";
import { istOffeneForderung, offeneForderungenVon } from "@/lib/morale/forderungs-anzeige";
import type { ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { Tafel, geld, marktwertGeld, zahl } from "./bausteine";
import { RichtpreisAbloese } from "./RichtpreisAbloese";
import { TransferlisteKnopf } from "@/app/foundation/transferliste/TransferlisteMarke";
import { GehaltAusLage } from "./GehaltAusLage";
import { VerhandlungsStart } from "./VerhandlungsFenster";
import { VorvertragEigen, VorvertragKasten } from "./VorvertragKasten";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { saisonAnzeige } from "@/lib/season/season-label";
import { Rueckfrage } from "@/app/foundation/shared/Rueckfrage";
import type { VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";

/** Angebot an ein anderes Team (20.12., Stempel `angebotVorgang`): der Schreibweg der Shell. */
export type AngebotWeg = {
  /** Das aktive Team des Managers (der Kaeufer); `null`, wenn keins steuerbar ist. */
  meinTeamId: string | null;
  /** ABSCHLUSS_BESTAETIGUNG: nach der Einigung „Akzeptieren“ oder „Abbrechen“. */
  abschluss?: { kontext: import("@/app/foundation/abschluss/AbschlussKarte").AbschlussKontext; onFertig: () => void };
  /** `klauseln` (S7): Weiterverkaufsanteil und Einsatz-Bonus im Gebot (nur mit Stempel `verhandlungKlauseln`). */
  /** FREIGEBEN (Chris 22.12.): dem eigenen Spieler sagen, dass nicht verlaengert wird, oder das zuruecknehmen. */
  freigabe?: (teamId: string, playerId: string, action: "freigeben" | "zuruecknehmen") => Promise<{ ok: boolean; reason: string | null }>;
  /** VORVERTRAG (22.12.): Spieler mit auslaufendem Vertrag direkt ansprechen (lesen, bieten, zurueckziehen). */
  vorvertrag?: (
    playerId: string,
    aktion: "vorvertrag_lesen" | "vorvertrag_bieten" | "vorvertrag_zurueck",
    daten?: { gehalt?: number; laufzeit?: number; angebotId?: string; handgeldAufschlag?: number },
  ) => Promise<{ ok: boolean; reason: string | null; erwartet?: number | null; ansicht: import("@/lib/market/vorvertrag-ansicht").VorvertragAnsicht | null }>;
  biete: (playerId: string, betrag: number, raten?: { raten: number; sofort: number }, klauseln?: AngebotKlauseln | null) => Promise<{ ok: boolean; reason: string | null }>;
  /** VERHANDLUNG-GEDULD (21.12.): Wunschvorschlag des Verkaeufers (nur lesen); fehlt der Weg oder liefert er `null`, bleibt der Kasten bei der einen Runde. */
  wunsch?: (playerId: string, probe?: { klauseln: AngebotKlauseln | null; betrag?: number | null }) => Promise<VerhandlungsWunsch | null>;
  /** VERHANDLUNG-SPIELER (S5): das Gespraech mit dem Spieler nach der Klub-Einigung (lesen, bieten, Gegenforderung annehmen, Standard); fehlt der Weg, zeigt der Kasten es nicht. */
  spieler?: (
    angebotId: string,
    aktion: "spieler_lesen" | "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard",
    daten?: { gehalt: number; laufzeit: number; rolle: string; form?: string; klausel?: boolean; klauselVielfaches?: number },
  ) => Promise<{ ok: boolean; reason: string | null; gespraech: import("@/lib/market/spieler-gespraech").SpielerGespraechAnsicht | null }>;
  /** VERHANDLUNG-GEDULD: Gegenforderung annehmen oder ablehnen, Angebot zuruecknehmen, nachbessern (neue Runde mit Betrag und Zahlweise). */
  antworte?: (
    angebotId: string,
    antwort: "gegen_annehmen" | "gegen_ablehnen" | "zuruecknehmen" | "nachbessern",
    betrag?: number,
    raten?: { raten: number; sofort: number },
    klauseln?: AngebotKlauseln | null,
  ) => Promise<{ ok: boolean; reason: string | null }>;
};

export type VertragsAktionen = {
  /** Angebot an ein anderes Team machen (fremde Spieler); fehlt der Weg, zeigt das Profil keinen Kasten. */
  angebotWeg?: AngebotWeg;
  /** Gibt es das Recht, für dieses Team zu handeln (steuerbares Team, nicht schreibgeschützt)? */
  darfHandeln: boolean;
  /** Steuert der Betrachter das Team dieses Spielers? Dann gibt es kein „Scouten“ (eigene Spieler kennt man). */
  steuerbar?: boolean;
  grundGesperrt: string | null;
  onVerlaengern?: () => void;
  onVerkaufen?: () => void;
  /** Transferliste (22.12.): Fenster oeffnen; fehlt er, gibt es keinen Knopf. */
  onTransferliste?: () => void;
  /** Forderungen (O21): vorhandene Schreibwege der Shell; fehlen sie, zeigt die Seite nur die Marke ohne Knoepfe. */
  forderungen?: {
    darfHandeln: boolean;
    onAnnehmen?: (f: ForderungsAnzeige) => void;
    onAblehnen?: (f: ForderungsAnzeige) => void;
  };
};

const FORM_LABEL: Record<string, string> = {
  balanced: "gleichmäßig",
  front_loaded: "vorne schwer",
  back_loaded: "hinten schwer",
};

const FORDERUNG_STATUS: Record<string, string> = {
  open: "offen",
  fulfilled: "erfüllt",
  at_risk: "unter Druck",
  failed: "ignoriert",
};

const ABSICHT: Record<string, string> = {
  willing_to_extend: "verlängerungsbereit",
  short_term_only: "nur kurz binden",
  demands_raise: "fordert Aufwertung",
  considering_exit: "denkt an Wechsel",
  refuses_extension: "blockt Verlängerung",
  neutral: "neutral",
};

export function TabVertrag({
  data,
  modell,
  aktionen,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  aktionen: VertragsAktionen;
}) {
  const eintrag = modell.gameState?.rosters.find((r) => r.playerId === data.playerId) ?? null;
  const frei = modell.gameState != null && istFreigegeben(modell.gameState, eintrag);
  const [frageOffen, setFrageOffen] = useState(false);
  const jeSpieltag = gehaltJeSpieltag(data.salary);
  const gespielt = useMemo(() => {
    const gameState = modell.gameState;
    if (!gameState) return 0;
    const index = gameState.season.matchdayIds?.indexOf(gameState.matchdayState.matchdayId) ?? -1;
    if (index < 0) return 0;
    return gameState.matchdayState.status === "resolved" ? index + 1 : index;
  }, [modell.gameState]);

  // Gehalt im Kader: Rang und Mittel (nur Spieler des eigenen Teams, Zahlen aus den Rosterzeilen)
  const kader = useMemo(() => {
    const gameState = modell.gameState;
    if (!gameState || !data.teamId) return null;
    const gehaelter = gameState.rosters.filter((eintrag) => eintrag.teamId === data.teamId).map((eintrag) => gehaltAusJahresplan(eintrag.yearlySalarySchedule, eintrag.salary)).filter((wert) => Number.isFinite(wert));
    if (gehaelter.length === 0 || data.salary == null) return null;
    const rang = gehaelter.filter((wert) => wert > (data.salary ?? 0)).length + 1;
    return { rang, von: gehaelter.length, mittel: gehaelter.reduce((summe, wert) => summe + wert, 0) / gehaelter.length };
  }, [modell.gameState, data.teamId, data.salary]);

  const staffel = data.yearlySalarySchedule ?? [];
  const marktVerlauf = data.historyRows.filter((zeile) => zeile.marketValue != null).slice(-6).reverse();
  const absicht = data.morale?.contractIntent ? (ABSICHT[data.morale.contractIntent] ?? data.morale.contractIntent) : null;
  const vertragslos = !data.teamId;
  return (
    <div className="spr-tab spr-t-vertrag" data-testid="spielerprofil-tab-vertrag">
      <Tafel titel="Gehalt" klein="je Spieltag und je Saison" testId="spielerprofil-gehalt">
        <div className="spr-gehalt">
          <strong className="spr-t" data-testid="spielerprofil-gehalt-saison">{geld(data.salary, 1)}</strong>
          <small>
            Gehalt je Saison
            <br />
            <span data-testid="spielerprofil-gehalt-spieltag">{geld(jeSpieltag, 2)} je Spieltag</span> ({SPIELTAGE_JE_SAISON} Raten)
          </small>
        </div>
        <div className="spr-raten" aria-label="Gehaltsraten dieser Saison">
          {Array.from({ length: SPIELTAGE_JE_SAISON }, (_, index) => (
            <i key={index} className={index < gespielt ? "is-bezahlt" : index === gespielt ? "is-heute" : undefined} title={`Rate ${index + 1}`} />
          ))}
        </div>
        <div className="spr-zeile">
          <span>Vertrag</span>
          <strong className="spr-t">
            <VertragsEnde saison={vertragsEndSaisonFuerSpieler(modell.gameState, data.playerId, data.teamId)} />
          </strong>
        </div>
        <div className="spr-zeile">
          <span>Vertragsform</span>
          <strong>{data.contractShape ? (FORM_LABEL[data.contractShape] ?? data.contractShape) : "—"}</strong>
        </div>
        <div className="spr-zeile">
          <span>
            Marktübliches Gehalt<small>Forderung</small>
          </span>
          <strong className="spr-t">
            {geld(data.normalSalary, 1)} <small>{geld(gehaltJeSpieltag(data.normalSalary), 2)} je Spieltag</small>
          </strong>
        </div>
        <GehaltAusLage lage={modell.gehaltsLage} gehalt={data.salary} />
        <span className="spr-gk">Staffel je Saison</span>
        <div className="spr-staffel">
          {staffel.map((jahr) => (
            <div key={jahr.yearIndex} className="spr-zeile">
              <span>{saisonAnzeige(jahr.label)}</span>
              <strong className="spr-t">
                {geld(jahr.salary, 1)} <small>{geld(gehaltJeSpieltag(jahr.salary), 2)} je Spieltag</small>
              </strong>
            </div>
          ))}
          {staffel.length === 0 ? <div className="spr-leer">Keine Staffel hinterlegt.</div> : null}
        </div>
      </Tafel>

      <Tafel titel="Wert und Vergleich" klein="Marktwert, Kader" testId="spielerprofil-marktwert">
        <div className="spr-zeile">
          <span>Marktwert</span>
          <strong className="spr-t">{marktwertGeld(data.marketValue, data.marktwertSpanne, 1)}</strong>
        </div>
        {modell.marketability ? (
          <div className="spr-zeile" data-testid="spielerprofil-marketability" title="Vermarktbarkeit für dein Team (Fanprofil), Stufe nach Scouting; dieselbe Rechnung wie im Transfermarkt und im Draft">
            <span>Vermarktbarkeit<small>für dein Team</small></span>
            <strong className="spr-t">{modell.marketability.text}</strong>
          </div>
        ) : null}
        <div className="spr-zeile">
          <span>Kaufpreis</span>
          <strong className="spr-t">{geld(data.purchasePrice, 1)}</strong>
        </div>
        {/* VK entfaellt (Chris 21.12.): kein Verkaufswert in der Akte, es zaehlen Marktwert und Abloese. */}
        <RichtpreisAbloese abloese={data.transferContext.abloese} />
        {kader ? (
          <div className="spr-zeile" data-testid="spielerprofil-gehalt-kader">
            <span>
              Gehalt im Kader<small>Rang nach Gehalt</small>
            </span>
            <strong className="spr-t">
              #{kader.rang} von {kader.von} <small>Ø {geld(kader.mittel, 1)}</small>
            </strong>
          </div>
        ) : null}
        <span className="spr-gk">Marktwert je Saison</span>
        <div className="spr-th">
          {marktVerlauf.map((zeile) => (
            <div key={zeile.seasonId ?? zeile.seasonName} className="spr-zeile">
              <span>
                {saisonAnzeige(zeile.seasonName)}
                <small>{zeile.teamCode ?? ""}</small>
              </span>
              <strong className="spr-t">{marktwertGeld(zeile.marketValue, modell.marktwertSpanneSaison(zeile.marketValue, zeile.isActiveSeason), 1)}</strong>
            </div>
          ))}
          {marktVerlauf.length === 0 ? <div className="spr-leer">Noch keine Saison im Verlauf.</div> : null}
        </div>
      </Tafel>

      <Tafel titel="Entscheidungen" klein={data.teamName ?? "vertragslos"} testId="spielerprofil-entscheidungen">
        <div className="spr-ent">
          {absicht ? (
            <div className="spr-zeile">
              <span>Stimmung zum Vertrag</span>
              <strong>{frei ? "wird nicht verlängert" : absicht}</strong>
            </div>
          ) : null}
          {/* Die Freigabe betrifft nur eigene Verträge; bei Spielern anderer Teams steht sie nicht da. */}
          {modell.fremdesTeam ? null : (
          <div className="spr-vor" data-testid="spielerprofil-freigabe">
            <h4>Vorstand-Freigabe</h4>
            Gilt für <b>Verlängerung, Gehaltserhöhung und Verkauf</b>. Der Vorstand nimmt nichts weg: nur ein Teil des Kontos darf für Ablösen und Gehälter ausgegeben werden, Verkaufserlöse eingeschlossen. Die Sperre ist hart.
            <br />
            {data.boardTrust ? (
              <>
                <span title="Bewertung dieses Spielers durch den Vorstand. Das Vertrauen in dein Team steht im Office.">Vertrauen in diesen Spieler</span> <b>{zahl(data.boardTrust.trustScore, 1)}</b>.{" "}
              </>
            ) : null}
          </div>
          )}
          {!vertragslos && !aktionen.steuerbar && aktionen.angebotWeg && modell.gameState ? (
            <VorvertragKasten data={data} gameState={modell.gameState} weg={aktionen.angebotWeg} />
          ) : null}
          {!vertragslos && !modell.fremdesTeam && modell.gameState ? <VorvertragEigen data={data} gameState={modell.gameState} /> : null}
          {!vertragslos && !aktionen.steuerbar && aktionen.angebotWeg && modell.gameState ? (
            <VerhandlungsStart data={data} gameState={modell.gameState} modell={modell} weg={aktionen.angebotWeg} />
          ) : null}
          {frei ? (
            <span className="spr-marke" data-testid="spielerprofil-freigabe-marke">
              Wird nicht verlängert
            </span>
          ) : null}
          {/* Bei Spielern anderer Teams gibt es nichts zu verlängern oder zu verkaufen: keine ausgegrauten Knöpfe. */}
          {modell.fremdesTeam ? null : (
          <div className="spr-knreihe">
            <button
              type="button"
              className={`spr-kn is-gold${!aktionen.darfHandeln || vertragslos || frei ? " is-zu" : ""}`}
              disabled={!aktionen.darfHandeln || vertragslos || frei}
              onClick={aktionen.onVerlaengern}
              title={frei ? "Freigegeben: erst zurücknehmen" : aktionen.grundGesperrt ?? "Verlängerung verhandeln"}
              data-testid="spielerprofil-verlaengern"
            >
              Verlängern
            </button>
            <button
              type="button"
              className="spr-kn is-verkauf"
              disabled={!aktionen.darfHandeln || vertragslos}
              onClick={aktionen.onVerkaufen}
              title={aktionen.grundGesperrt ?? "Verkauf prüfen"}
              data-testid="spielerprofil-verkaufen"
            >
              Verkaufen
            </button>
            {aktionen.angebotWeg?.freigabe && eintrag && aktionen.darfHandeln && (frei || darfFreigegebenWerden(modell.gameState!, eintrag)) ? (
              <button
                type="button"
                className="spr-kn"
                onClick={() => setFrageOffen(true)}
                data-testid="spielerprofil-freigeben"
              >
                {frei ? "Zurücknehmen" : "Freigeben"}
              </button>
            ) : null}
            <TransferlisteKnopf gameState={modell.gameState} playerId={data.playerId} onOeffnen={aktionen.onTransferliste} />
            {frageOffen && eintrag ? (
              <Rueckfrage
                titel={frei ? "Freigabe zurücknehmen?" : "Freigeben?"}
                text={frei ? "Ein Teil der schlechten Stimmung bleibt, die Forderung steigt." : "Alle sehen dann „Wird nicht verlängert“ und die Stimmung sinkt."}
                jaText={frei ? "Zurücknehmen" : "Freigeben"}
                onJa={() => {
                  setFrageOffen(false);
                  void aktionen.angebotWeg?.freigabe?.(eintrag.teamId, data.playerId, frei ? "zuruecknehmen" : "freigeben");
                }}
                onNein={() => setFrageOffen(false)}
              />
            ) : null}
          </div>
          )}
          <span className="spr-gk">Forderungen</span>
          <div className="spr-th" data-testid="spielerprofil-forderungen">
            {offeneForderungenVon(data.demands).length > 0 ? (
              <ForderungsKnoepfe
                forderungen={offeneForderungenVon(data.demands)}
                darfHandeln={Boolean(aktionen.forderungen?.darfHandeln)}
                onAnnehmen={aktionen.forderungen?.onAnnehmen}
                onAblehnen={aktionen.forderungen?.onAblehnen}
              />
            ) : null}
            {(data.demands ?? []).filter((forderung) => !istOffeneForderung(forderung)).map((forderung) => (
              <div key={forderung.demandId} className="spr-zeile">
                <span title={forderung.detail}>
                  {forderung.label}
                  <small>{FORDERUNG_STATUS[forderung.status] ?? forderung.status}</small>
                </span>
                <strong className={forderung.status === "fulfilled" ? "is-plus" : forderung.status === "failed" ? "is-minus" : undefined}>
                  {forderung.status === "fulfilled" ? `+${forderung.moraleReward}` : forderung.status === "failed" ? `−${forderung.moralePenalty}` : "Moral"}
                </strong>
              </div>
            ))}
            {(data.demands ?? []).length === 0 ? <div className="spr-leer">Keine offenen Forderungen.</div> : null}
          </div>
          {!aktionen.darfHandeln && !vertragslos ? (
            <div className="spr-leer">{aktionen.grundGesperrt ?? "Dieses Team steuerst du nicht."}</div>
          ) : null}
        </div>
      </Tafel>
    </div>
  );
}
