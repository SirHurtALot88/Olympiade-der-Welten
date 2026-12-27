"use client";

/**
 * PRESEASON WOCHE 1: VORSTAND UND SPONSOR (Mockup saison-26-12, Ansicht 5). Links, was der Vorstand will; in der Mitte drei
 * Sponsorenverträge. Unterschrieben wird über die bestehenden Wege (`/api/finance/vorstand`, `/api/sponsor/choose`); Zahlen
 * kommen aus denselben Funktionen, die der Server nachrechnet. Wer selbst am Tisch verhandeln will, öffnet das Budget-Gespräch.
 */
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { SponsorWappenBild } from "@/app/foundation/sponsors-v2/sponsoren-bits";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VorstandAktionEingabe } from "@/lib/finance/vorstand-aktion-typen";
import {
  beurteileBudgetWahl,
  budgetGespraechSperre,
  BUDGET_VORSCHLAG,
  lesBudgetVereinbarung,
  type BudgetWahl,
} from "@/lib/finance/vorstand-budget-gespraech";
import { CHARAKTER_TEXT_VERHANDLUNG, gespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { beurteileTisch, tischLage, verhandlungstischGilt, wasBrauchstDu, type TischWahl } from "@/lib/finance/verhandlungstisch";
import { sponsorWahlVorSpieltagEinsOffen } from "@/lib/foundation/game-flow-controller";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { kiTopfWahl } from "@/lib/sponsors/sponsor-topf-wahl";
import type { SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";
import { baueSponsorUebersicht } from "@/lib/sponsors/sponsor-uebersicht";

import { abgegeben, c } from "./gemeinsam";
import "./preseason.css";

const BudgetGespraech = dynamic(() => import("@/app/foundation/office/BudgetGespraech"), { ssr: false });

type VorstandKarte = { id: string; titel: string; satz: string; transfer: number; aktion: VorstandAktionEingabe };

function zielSatz(rang: number | null, zusatz: string) {
  return rang != null ? `Platz ${rang} oder besser${zusatz}` : zusatz.replace(/^, /, "");
}

/** Die bis zu drei Angebote des Vorstands, nur solche, denen er auch zustimmt. */
function vorstandKarten(gameState: GameState, teamId: string): VorstandKarte[] {
  if (verhandlungstischGilt(gameState)) {
    const lage = tischLage(gameState, teamId);
    const versuche: Array<[string, string, TischWahl | null]> = [
      ["einverstanden", "Einverstanden", {}],
      ["mehr", "Ich verspreche dir mehr", wasBrauchstDu(lage, { freigabe: 0 })?.wahl ?? null],
      ["ruhig", "Gib uns ein ruhiges Jahr", wasBrauchstDu(lage, { tief: 0 })?.wahl ?? null],
    ];
    return versuche.flatMap(([id, titel, wahl]) => {
      if (wahl == null) return [];
      const u = beurteileTisch(gameState, teamId, lage, wahl);
      if (u.urteil !== "zustimmung") return [];
      const zugesagt = u.zusagen.map((z) => z.text);
      const zusatz = zugesagt.length ? `, dazu: ${zugesagt.join(", ")}` : "";
      return [{ id, titel, satz: zielSatz(u.zielRang, zusatz), transfer: u.stand.investition.gesamt, aktion: { aktion: "tisch_unterschreiben" as const, punkte: wahl } }];
    });
  }
  const wahlen: Array<[string, string, BudgetWahl]> = [
    ["einverstanden", "Einverstanden", BUDGET_VORSCHLAG],
    ["mehr", "Ich verspreche dir mehr", { ...BUDGET_VORSCHLAG, ambition: "hoch" }],
    ["ruhig", "Gib uns ein ruhiges Jahr", { ...BUDGET_VORSCHLAG, ambition: "tief" }],
  ];
  return wahlen.flatMap(([id, titel, wahl]) => {
    const u = beurteileBudgetWahl(gameState, teamId, wahl);
    if (u.urteil !== "zustimmung" && id !== "einverstanden") return [];
    return [{ id, titel, satz: zielSatz(u.zielRang, ""), transfer: u.stand.investition.gesamt, aktion: { aktion: "budget_unterschreiben" as const, wahl } }];
  });
}

const TAGS: Record<SponsorVertragsart, string> = { fest: "Sicher", leistung: "Ausgewogen", praemie: "Riskant" };

export default function VorstandSponsorWoche(props: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, roomContext, laden, halt, aktionen, oeffne } = props;
  const [artWahl, setArtWahl] = useState<Record<string, SponsorVertragsart>>({});
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [tisch, setTisch] = useState(false);
  const fertig = useWochenFertig({ saveId, teamId, source, laden });

  const vereinbarung = lesBudgetVereinbarung(gameState, teamId);
  const sperre = useMemo(() => (vereinbarung ? null : budgetGespraechSperre(gameState, teamId)), [gameState, teamId, vereinbarung]);
  const vorstandOffen = !vereinbarung && !sperre;
  const karten = useMemo(() => (vorstandOffen ? vorstandKarten(gameState, teamId) : []), [gameState, teamId, vorstandOffen]);

  const vertrag = getTeamSponsorContract(gameState, teamId);
  const uebersicht = useMemo(() => baueSponsorUebersicht(gameState, teamId), [gameState, teamId]);
  const angebote = vertrag ? [] : (uebersicht?.angebote ?? []).slice(0, 3);
  const sponsorOffen = !vertrag && angebote.length > 0 && sponsorWahlVorSpieltagEinsOffen(gameState, teamId);
  const roh = getTeamSponsorOffers(gameState, teamId);
  const zielVon = (offerId: string) => roh.find((o) => o.offerId === offerId)?.components.find((k) => k.kind === "special")?.label ?? null;

  const unterschreibeVorstand = async (karte: { aktion: VorstandAktionEingabe }) => {
    setLaeuft("vorstand");
    setMeldung(null);
    const antwort = await aktionen.vorstand(karte.aktion);
    if (!antwort.ok) setMeldung(antwort.meldung || "Der Vorstand hat nicht zugestimmt.");
    setLaeuft(null);
    return antwort.ok;
  };

  const unterschreibeSponsor = async (offerId: string, vertragsart: SponsorVertragsart) => {
    setLaeuft(offerId);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/sponsor/choose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId, teamId, activeManagerTeamId: teamId, offerId, vertragsart, dryRun: false, source },
            roomContext ?? readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string };
      await laden();
      if (!antwort.ok || !daten.success) {
        setMeldung("Der Vertrag ließ sich nicht unterschreiben.");
        return false;
      }
      return true;
    } catch {
      setMeldung("Keine Verbindung zum Server.");
      return false;
    } finally {
      setLaeuft(null);
    }
  };

  const uebernimm = async () => {
    if (vorstandOffen) {
      const aktion: VorstandAktionEingabe = verhandlungstischGilt(gameState)
        ? { aktion: "tisch_unterschreiben", punkte: {} }
        : { aktion: "budget_unterschreiben", wahl: BUDGET_VORSCHLAG };
      if (!(await unterschreibeVorstand({ aktion }))) return;
    }
    if (sponsorOffen) {
      const beste = [...angebote].sort((a, b) => b.passung.wert - a.passung.wert)[0]!;
      const art = kiTopfWahl(gameState, teamId).vertragsart;
      const passend = beste.arten.find((x) => x.vertragsart === art) ?? beste.arten[0]!;
      if (!(await unterschreibeSponsor(beste.offerId, passend.vertragsart))) return;
    }
    await fertig.melde(halt.woche.nr, true);
  };

  const zeige = (id: string) => () => {
    const ziel = document.getElementById(id);
    ziel?.querySelector<HTMLButtonElement>("button")?.focus();
  };

  const aufgaben: WochenAufgabe[] = [
    {
      id: "vorstand",
      titel: "Vorstand",
      hinweis: vereinbarung ? "Budget steht" : sperre ? "diesmal ohne Gespräch" : "offen",
      stand: !vorstandOffen ? "erledigt" : abgegeben(props, "vorstand") ? "frei" : "offen",
      kurz: "Vorstand",
      oeffnen: zeige("dpre-vorstand"),
    },
    {
      id: "sponsor",
      titel: "Sponsor",
      hinweis: vertrag ? vertrag.name : sponsorOffen ? "offen" : "kein Angebot",
      stand: !sponsorOffen ? "erledigt" : abgegeben(props, "sponsor") ? "frei" : "offen",
      kurz: "Sponsor",
      oeffnen: zeige("dpre-sponsor"),
    },
  ];

  const liga = getLeagueOf(gameState, teamId);
  const ligaTeams = liga ? getLeagueTeamIds(gameState, liga) : [];
  const teamVon = new Map(gameState.teams.map((t) => [t.teamId, t]));
  const neuigkeiten = useMemo(() => neuesAusDerLiga(gameState, teamId), [gameState, teamId]);
  const charakter = gespraechCharakter(gameState, teamId).charakter;
  const vorstandSatz = CHARAKTER_TEXT_VERHANDLUNG[charakter].satz;

  return (
    <WochenSeite
      kontext={props}
      aufgaben={aufgaben}
      fertigHinweis="dann beginnt Woche 2"
      nichtsTun={{ bild: assistentinPortrait(gameState), satz: "Ohne dich unterschreibe ich nichts. Erst wenn du mir die Woche gibst, nehme ich seinen Vorschlag und den Sponsor, der am besten passt." }}
      kiKnopf={{ onClick: () => void uebernimm(), gesperrt: laeuft != null || fertig.laeuft }}
      spaltenRaster="minmax(0, 1fr) minmax(0, 1.85fr)"
      spalte={
        neuigkeiten.length ? (
          <section className="dpre-neues">
            <h3>Neues aus der Liga</h3>
            <ul>
              {neuigkeiten.map((n) => (
                <li key={n.id}>
                  {n.logo ? <OptimizedMediaImage className="dpre-logo" src={n.logo} alt="" fallbackLabel="" /> : <i />}
                  <div>
                    <b>{n.titel}</b>
                    <small>{n.unter}</small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null
      }
    >
      <section className="dwo-t dpre-vorstand" id="dpre-vorstand" data-testid="preseason-vorstand">
        <header>
          <h2>Der Vorstand</h2>
          <small>{CHARAKTER_TEXT_VERHANDLUNG[charakter].name}</small>
        </header>
        <p className="dpre-zitat">{vorstandSatz}</p>
        {vereinbarung || sperre ? (
          <p className="dpre-fertig">{vereinbarung ? "Ihr seid euch einig. Das Budget steht für diese Saison." : sperre}</p>
        ) : (
          <ul className="dpre-wahlen">
            {karten.map((karte) => (
              <li key={karte.id}>
                <button type="button" disabled={laeuft != null} onClick={() => void unterschreibeVorstand(karte)} data-testid={`vorstand-${karte.id}`}>
                  <span>
                    <b>{karte.titel}</b>
                    <small>{karte.satz}</small>
                  </span>
                  <span>
                    <strong>{c(karte.transfer)}</strong>
                    <small>für Transfers</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {vorstandOffen && verhandlungstischGilt(gameState) ? (
          <button type="button" className="dpre-link" onClick={() => setTisch(true)}>
            Selbst am Tisch verhandeln
          </button>
        ) : null}
        {ligaTeams.length ? (
          <div className="dpre-liga">
            <h3>Liga {liga} wartet auf euch</h3>
            <ul>
              {ligaTeams.map((id) => {
                const team = teamVon.get(id);
                return team ? (
                  <li key={id} className={id === teamId ? "is-ich" : undefined}>
                    <button type="button" title={team.name} onClick={() => oeffne.team(id)}>
                      <OptimizedMediaImage className="dpre-logo" src={getTeamLogoBrowserUrl(team.teamId, team.logoPath)} alt={team.name} fallbackLabel="" />
                    </button>
                  </li>
                ) : null;
              })}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="dwo-t dpre-sponsor" id="dpre-sponsor" data-testid="preseason-sponsor">
        <header>
          <h2>{vertrag ? "Dein Sponsor" : angebote.length === 1 ? "Ein Angebot" : "Drei Sponsoren, eine Unterschrift"}</h2>
          <small>Laufzeit und Farben regelt deine Assistentin mit</small>
        </header>
        {vertrag ? (
          <div className="dpre-karten">
            <article className="dpre-karte is-gewaehlt">
              <SponsorWappenBild quelle={vertrag} name={vertrag.name} />
              <h3>{vertrag.name}</h3>
              <span className="dpre-tag">unterschrieben</span>
              <p>Alles Weitere steht auf der Sponsorenseite.</p>
            </article>
          </div>
        ) : angebote.length ? (
          <div className="dpre-karten">
            {angebote.map((angebot) => {
              const art = angebot.arten.find((x) => x.vertragsart === artWahl[angebot.offerId]) ?? angebot.arten.find((x) => x.vertragsart === "leistung") ?? angebot.arten[0]!;
              const ziel = zielVon(angebot.offerId);
              return (
                <article key={angebot.offerId} className="dpre-karte">
                  <SponsorWappenBild quelle={{ sponsorParentBrandId: angebot.sponsorParentBrandId }} name={angebot.markeName} />
                  <h3>{angebot.markeName}</h3>
                  <div className="dpre-arten" role="group" aria-label="Vertragsart">
                    {angebot.arten.map((x) => (
                      <button
                        key={x.vertragsart}
                        type="button"
                        aria-pressed={x.vertragsart === art.vertragsart}
                        title={x.label}
                        onClick={() => setArtWahl((alt) => ({ ...alt, [angebot.offerId]: x.vertragsart }))}
                      >
                        {TAGS[x.vertragsart]}
                      </button>
                    ))}
                  </div>
                  <dl>
                    <div>
                      <dt>fest</dt>
                      <dd>{c(angebot.grundbetragRichtwert.saison)}</dd>
                    </div>
                    <div>
                      <dt>nach Plan</dt>
                      <dd>+{c(art.spannweite.beiErwartung)}</dd>
                    </div>
                  </dl>
                  <p>{ziel ?? art.label}</p>
                  <small>als Erster +{c(art.spannweite.besterRang)}</small>
                  <button
                    type="button"
                    className="dpre-unterschrift"
                    disabled={laeuft != null}
                    onClick={() => void unterschreibeSponsor(angebot.offerId, art.vertragsart)}
                  >
                    Unterschrift
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="dpre-fertig">Gerade liegt kein Angebot auf dem Tisch.</p>
        )}
        {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
      </section>

      {tisch ? (
        <div className="dpre-overlay" role="dialog" aria-label="Budget-Gespräch">
          <button type="button" className="dpre-overlay__zu" onClick={() => setTisch(false)}>
            Schließen
          </button>
          <BudgetGespraech
            gameState={gameState}
            saveId={saveId}
            teamId={teamId}
            onAktion={aktionen.vorstand}
            kannSchreiben
            fertigLabel="Zurück zur Woche"
            onFertig={() => setTisch(false)}
          />
        </div>
      ) : null}
    </WochenSeite>
  );
}

/** Drei Zeilen: die letzten Transfers anderer Klubs, sonst ihre Sponsoren. */
function neuesAusDerLiga(gameState: GameState, teamId: string) {
  const teamVon = new Map(gameState.teams.map((t) => [t.teamId, t]));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p.name]));
  const logo = (id: string) => {
    const team = teamVon.get(id);
    return team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) : null;
  };
  const kaeufe = (gameState.transferHistory ?? [])
    .filter((t) => t.transferType === "buy" && t.toTeamId && t.toTeamId !== teamId)
    .slice(-3)
    .reverse()
    .map((t) => ({
      id: t.id,
      logo: logo(t.toTeamId!),
      titel: `${teamVon.get(t.toTeamId!)?.name ?? "Ein Klub"} holt ${t.playerName ?? spielerVon.get(t.playerId) ?? "einen Spieler"}`,
      unter: `${c(t.fee)} Ablöse`,
    }));
  if (kaeufe.length) return kaeufe;
  return gameState.teams
    .filter((t) => t.teamId !== teamId)
    .flatMap((t) => {
      const vertrag = getTeamSponsorContract(gameState, t.teamId);
      return vertrag ? [{ id: t.teamId, logo: logo(t.teamId), titel: `${t.name} hat einen Sponsor`, unter: vertrag.name }] : [];
    })
    .slice(0, 3);
}
