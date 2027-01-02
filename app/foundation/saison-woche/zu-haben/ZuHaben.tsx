"use client";

/** „Zu haben“: die Liste oben links und die Karte zum angeklickten Spieler (Mockup Markt und Klubbeziehungen, „Der große Markt“). */
import { useEffect, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { mwSpanneText, gehaltSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import type { useZuHaben } from "@/app/foundation/saison-woche/zu-haben/use-zu-haben";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { DISZIPLIN_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { laufzeitAuswahlText } from "@/lib/contracts/vertragsende";
import { naechstesKaufFenster } from "@/lib/market/kauf-zusage";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { angebotBestaetigungFehlt, gespraechOffen } from "@/lib/market/abschluss-bestaetigung";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { pronomen } from "@/lib/text/pronomen";
import type { ZuHabenEintrag } from "@/lib/market/zu-haben-eintraege";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import { merkeAbschlussWunsch } from "@/lib/foundation/postfach-wunsch";

import "./zu-haben.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

type Stand = ReturnType<typeof useZuHaben>;

const c = (wert: number) => formatTransfermarktCurrency(wert);

/** Was die Karte nennt: nach der Einigung der vereinbarte Betrag. */
const zuHabenPreis = (e: ZuHabenEintrag) => (e.angebot?.status === "angenommen" && !e.wahl.weg ? e.angebot.betrag : e.preis);

/** Mit dem Klub einig, aber der Spieler hat noch nicht Ja gesagt. */
function wartetAufGespraech(gameState: GameState, angebotId: string | undefined) {
  const angebot = angeboteDerSaison(gameState).find((a) => a.id === angebotId);
  return Boolean(angebot && angebot.status === "angenommen" && gespraechOffen(gameState, angebot));
}

/** Klub und Spieler haben Ja gesagt, nur das eigene Ja im Postfach fehlt noch: ohne es kommt er nicht. */
function wartetAufBestaetigung(gameState: GameState, angebotId: string | undefined, teamId: string) {
  const angebot = angeboteDerSaison(gameState).find((a) => a.id === angebotId);
  return Boolean(angebot && angebot.status === "angenommen" && !gespraechOffen(gameState, angebot) && angebotBestaetigungFehlt(gameState, angebot).includes(teamId));
}

function bild(props: WochenSeitenProps, e: ZuHabenEintrag) {
  const spieler = props.gameState.players.find((p) => p.id === e.item.playerId);
  return getPlayerPortraitBrowserUrl(e.item.playerId, e.item.portraitUrl, spieler?.portraitPath);
}

export function ZuHabenListe({ props, stand }: { props: WochenSeitenProps; stand: Stand }) {
  return (
    <section className="dwo-t zh-liste" data-testid="zu-haben">
      <header>
        <h2>Zu haben</h2>
        <small>passt zu Lücke und Geld</small>
      </header>
      {stand.eintraege.length ? (
        <ul>
          {stand.eintraege.map((e) => (
            <li key={e.item.playerId}>
              <button type="button" aria-pressed={stand.offen?.item.playerId === e.item.playerId} onClick={() => stand.oeffnen(e.item.playerId)}>
                <SpielerLink id={e.item.playerId} als="span" className="durch-link"><OptimizedMediaImage className="zh-bild" src={bild(props, e)} alt="" fallbackLabel="?" loading="eager" /></SpielerLink>
                <span>
                  <b><SpielerLink id={e.item.playerId} als="span">{e.item.name}</SpielerLink></b>
                  <small><TeamLink id={e.klubId} als="span">{e.klub}</TeamLink></small>
                  <em>{e.angebot ? (e.angebot.status === "angenommen" ? (wartetAufGespraech(props.gameState, e.angebot.id) ? "Gespräch ist offen" : wartetAufBestaetigung(props.gameState, e.angebot.id, props.teamId) ? "bitte bestätigen" : "ihr seid euch einig") : "du bietest") : e.grundKurz}</em>
                </span>
                <strong className={e.wahl.bezahlbar ? "is-geht" : undefined}>{c(zuHabenPreis(e))}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="zh-leer">{stand.laedt ? "Ich sehe mich um …" : stand.fehler ? "Die Liste lädt gerade nicht." : "Diese Runde nichts für dich."}</p>
      )}
    </section>
  );
}

export function ZuHabenKarte({ props, stand, eintrag, zurueck, onGespraech }: { props: WochenSeitenProps; stand: Stand; eintrag: ZuHabenEintrag; zurueck: string; onGespraech?: (playerId: string) => void }) {
  const { gameState, teamId, saveId, roomContext, laden, aktionen, oeffne } = props;
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const { item, angebot } = eintrag;
  const klub = gameState.teams.find((t) => t.teamId === eintrag.klubId);
  const sprung = eintrag.wahl.bester;
  const disziplin = DISZIPLIN_LABEL[sprung.disziplinId] ?? sprung.disziplinId;
  const spieler = gameState.players.find((p) => p.id === item.playerId);
  const pr = pronomen(spieler?.gender ?? "m");
  // Wann er kommt: im offenen Fenster sofort, sonst im nächsten.
  const fenster = naechstesKaufFenster(gameState);
  const kommtWann = props.halt.marktRunde != null ? "am Ende dieser Runde" : isTransferBuyPhaseOpen(gameState) || !fenster ? "sofort" : fenster === "mitte" ? "zur Saisonmitte" : "zum Saisonwechsel";
  const redenOffen = wartetAufGespraech(gameState, angebot?.id);
  const bestaetigenOffen = wartetAufBestaetigung(gameState, angebot?.id, teamId);
  const weg = eintrag.wahl.weg;
  const einig = angebot?.status === "angenommen" && !weg;
  // Was der Standardvertrag bucht (Wechselgehalt eingerechnet): dieselbe Rechnung wie beim Kauf.
  const [standard, setStandard] = useState<{ gehalt: number; laufzeit: number } | null>(null);
  useEffect(() => {
    let abgebrochen = false;
    setStandard(null);
    const parameter = new URLSearchParams({ saveId, teamId, ids: item.playerId, standard: "1", preis: String(eintrag.preis) });
    void fetch(`/api/transfermarkt/wunsch-gehalt?${parameter.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((daten: { standard?: { gehalt: number; laufzeit: number } | null }) => {
        if (!abgebrochen) setStandard(daten.standard ?? null);
      })
      .catch(() => {});
    return () => {
      abgebrochen = true;
    };
  }, [saveId, teamId, item.playerId, eintrag.preis]);

  const zahlen = async () => {
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId, teamId, activeManagerTeamId: teamId, aktion: "anbieten", playerId: item.playerId, betrag: eintrag.preis },
            roomContext ?? readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string };
      await laden();
      if (!antwort.ok || daten.success === false) {
        setMeldung(
          daten.error === "budget_reicht_nicht" || daten.error === "vorstand_budget"
            ? "Dafür reicht das freigegebene Geld nicht."
            : daten.error === "zu_viele_offene"
              ? "Du hast schon zu viele offene Gebote."
              : "Das hat nicht geklappt.",
        );
      }
    } catch {
      setMeldung("Keine Verbindung zum Server.");
    } finally {
      setLaeuft(false);
    }
  };

  const verhandeln = () => {
    const ziel = angebot ? { angebotId: angebot.id } : { playerId: item.playerId };
    if (angebotsTischMoeglich(gameState, ziel)) oeffneAngebotsTisch(ziel);
    else aktionen.kaufAngebot(item.playerId);
  };

  return (
    <section className="dwo-t zh-karte" data-testid="zu-haben-karte">
      <header>
        <h2>
          <SpielerLink id={item.playerId} als="span">{item.name}</SpielerLink> {weg ? "ist schon weg" : redenOffen ? "wartet auf dein Gespräch" : angebot?.status === "angenommen" ? "kommt zu dir" : "ist zu haben"}
        </h2>
        <button type="button" className="dwo-kn" onClick={() => stand.oeffnen(null)}>
          {zurueck}
        </button>
      </header>
      <div className="zh-zwei">
        <button type="button" className="zh-gross" onClick={() => oeffne.spieler(item.playerId)}>
          <OptimizedMediaImage className="zh-portrait" src={bild(props, eintrag)} alt={item.name} fallbackLabel={item.name} loading="eager" />
          <span>
            <b>{item.name}</b>
            <small>Marktwert {mwSpanneText(item.marketValue, item.marktwertSpanne)}</small>
          </span>
        </button>
        <div className="zh-rechts">
          <p className="zh-preis">
            <small>{einig ? "Vereinbart" : "Sie wollen"}</small>
            <b>{c(zuHabenPreis(eintrag))}</b>
            {eintrag.preisVorher != null && !weg && !einig ? <span>Preis gefallen, vorher {c(eintrag.preisVorher)}</span> : null}
            {eintrag.handgeld > 0 ? <span>plus {c(eintrag.handgeld)} Handgeld</span> : null}
            <span>{weg ? "nicht mehr zu haben" : einig ? "dein Angebot ist angenommen" : angebot ? `dein Gebot: ${c(angebot.betrag)}` : eintrag.fehlt > 0 ? `dir fehlen ${c(eintrag.fehlt)}` : eintrag.wahl.bezahlbar ? "das kannst du zahlen" : "das geht gerade nicht"}</span>
          </p>
          <div className="zh-warum">
            {klub || istAuslandKlubId(eintrag.klubId) ? (
              <TeamLink id={eintrag.klubId} als="span" className="durch-link"><OptimizedMediaImage className="zh-logo" src={klub ? getTeamLogoBrowserUrl(klub.teamId, klub.logoPath) : auslandLogoUrl(eintrag.klubId)} alt="" fallbackLabel="" /></TeamLink>
            ) : null}
            <p>
              <b>Warum {item.name} zu haben ist:</b> {eintrag.grundLang}
            </p>
          </div>
          <div className="zh-folgen">
            <div className="is-gut">
              <small>Im {disziplin}</small>
              <b>{sprung.nachher < sprung.vorher ? `etwa Platz ${sprung.nachher}` : `Platz ${sprung.vorher}`}</b>
              <span>{sprung.nachher < sprung.vorher ? `statt Platz ${sprung.vorher}` : "bleibt, er verbreitert den Kader"}</span>
            </div>
            <div className="is-haken">
              <small>Der Haken</small>
              <b>{eintrag.haken.titel}</b>
              <span>{eintrag.haken.text}</span>
            </div>
          </div>
          <p className="zh-hinweis">
            {item.salary != null && !eintrag.haken.titel.endsWith("Gehalt") ? (
              <>
                Will <b>{standard && !item.gehaltSpanne ? c(standard.gehalt) : `${gehaltSpanneText(item.salary, item.gehaltSpanne)} C`}</b> Gehalt je Saison
                {standard ? ` (Standardvertrag, ${laufzeitAuswahlText(gameState, standard.laufzeit)})` : ""}.{" "}
              </>
            ) : null}
            {weg || angebot
              ? ""
              : eintrag.bezahltDurch
                ? `Gehst du bei ${eintrag.bezahltDurch} mit, reicht das Geld.`
                : "Warten kann den Preis drücken, aber ein anderer Klub kann schneller sein."}
          </p>
          {angebot ? (
            <p className="zh-hinweis">
              {redenOffen
                ? `Die Ablöse steht. Jetzt redest du mit ${pr.ihm}.`
                : bestaetigenOffen
                  ? `Ihr seid euch einig. Bestätige den Kauf noch im Postfach, dann kommt ${pr.er} ${kommtWann}.`
                  : angebot.status === "angenommen"
                  ? `Ihr seid euch einig. ${pr.Er} kommt ${kommtWann}.`
                  : "Dein Gebot liegt bei ihnen. Sie antworten spätestens am Ende der Woche."}
            </p>
          ) : null}
          {!angebot && !weg && eintrag.sperre ? <p className="zh-hinweis">{eintrag.sperre}</p> : null}
          {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
          <div className="zh-knoepfe">
            <button type="button" className="dwo-kn" disabled={laeuft || weg || angebot != null || eintrag.fehlt > 0 || !eintrag.wahl.bezahlbar} onClick={() => void zahlen()}>
              {c(zuHabenPreis(eintrag))} {einig ? "vereinbart" : "zahlen"}
            </button>
            {redenOffen ? (
              <button type="button" className="dwo-kn is-gold" onClick={() => (onGespraech ?? oeffne.spieler)(item.playerId)}>
                Gespräch führen
              </button>
            ) : bestaetigenOffen ? (
              <button type="button" className="dwo-kn is-gold" onClick={() => { merkeAbschlussWunsch({ saveId, teamId, art: "angebot", id: angebot!.id }); oeffne.ansicht("inboxV2"); }}>
                Im Postfach bestätigen
              </button>
            ) : (
              <button type="button" className="dwo-kn is-gold" disabled={laeuft || weg || angebot?.status === "angenommen"} onClick={verhandeln}>
                Verhandeln
              </button>
            )}
            <button type="button" className="dwo-kn" onClick={() => oeffne.spieler(item.playerId)}>
              Profil ansehen
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
