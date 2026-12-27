"use client";

/** „Zu haben“: die Liste oben links und die Karte zum angeklickten Spieler (Mockup Markt und Klubbeziehungen, „Der große Markt“). */
import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { mwSpanneText, gehaltSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import type { useZuHaben } from "@/app/foundation/saison-woche/zu-haben/use-zu-haben";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import type { ZuHabenEintrag } from "@/lib/market/zu-haben-eintraege";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./zu-haben.css";

type Stand = ReturnType<typeof useZuHaben>;

const c = (wert: number) => formatTransfermarktCurrency(wert);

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
                <OptimizedMediaImage className="zh-bild" src={bild(props, e)} alt="" fallbackLabel="?" loading="eager" />
                <span>
                  <b>{e.item.name}</b>
                  <small>{e.klub}</small>
                  <em>{e.angebot ? (e.angebot.status === "angenommen" ? "ihr seid euch einig" : "du bietest") : e.grundKurz}</em>
                </span>
                <strong className={e.fehlt === 0 ? "is-geht" : undefined}>{c(e.preis)}</strong>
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

export function ZuHabenKarte({ props, stand, eintrag, zurueck }: { props: WochenSeitenProps; stand: Stand; eintrag: ZuHabenEintrag; zurueck: string }) {
  const { gameState, teamId, saveId, roomContext, laden, aktionen, oeffne } = props;
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const { item, angebot } = eintrag;
  const klub = gameState.teams.find((t) => t.teamId === eintrag.klubId);
  const sprung = eintrag.wahl.bester;
  const disziplin = gameState.disciplines.find((d) => d.id === sprung.disziplinId)?.name ?? sprung.disziplinId;
  const weg = eintrag.wahl.weg;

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
          {item.name} {weg ? "ist schon weg" : angebot?.status === "angenommen" ? "kommt zu dir" : "ist zu haben"}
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
            <small>Sie wollen</small>
            <b>{c(eintrag.preis)}</b>
            <span>{weg ? "nicht mehr zu haben" : angebot ? `dein Gebot: ${c(angebot.betrag)}` : eintrag.fehlt > 0 ? `dir fehlen ${c(eintrag.fehlt)}` : "das kannst du zahlen"}</span>
          </p>
          <div className="zh-warum">
            {klub ? <OptimizedMediaImage className="zh-logo" src={getTeamLogoBrowserUrl(klub.teamId, klub.logoPath)} alt="" fallbackLabel="" /> : null}
            <p>
              <b>Warum sie ihn abgeben:</b> {eintrag.grundLang}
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
                Will <b>{gehaltSpanneText(item.salary, item.gehaltSpanne)} C</b> Gehalt je Saison.{" "}
              </>
            ) : null}
            {eintrag.bezahltDurch
              ? `Gehst du bei ${eintrag.bezahltDurch} mit, reicht das Geld.`
              : weg || angebot
                ? ""
                : "Warten kann den Preis drücken, aber ein anderer Klub kann schneller sein."}
          </p>
          {angebot ? (
            <p className="zh-hinweis">
              {angebot.status === "angenommen"
                ? "Ihr seid euch einig. Er kommt, sobald alles unterschrieben ist."
                : "Dein Gebot liegt bei ihnen. Sie antworten spätestens am Ende der Woche."}
            </p>
          ) : null}
          {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
          <div className="zh-knoepfe">
            <button type="button" className="dwo-kn" disabled={laeuft || weg || angebot != null || eintrag.fehlt > 0 || !eintrag.wahl.bezahlbar} onClick={() => void zahlen()}>
              {c(eintrag.preis)} zahlen
            </button>
            <button type="button" className="dwo-kn is-gold" disabled={laeuft || weg || angebot?.status === "angenommen"} onClick={verhandeln}>
              Verhandeln
            </button>
            <button type="button" className="dwo-kn" onClick={() => oeffne.spieler(item.playerId)}>
              Profil ansehen
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
