"use client";

/**
 * PRESEASON WOCHE 1: VORSTAND UND SPONSOR (Mockup saison-26-12, Ansicht 5). Links, was der Vorstand will; in der Mitte drei
 * Sponsorenverträge. Unterschrieben wird über die bestehenden Wege (`/api/finance/vorstand`, `/api/sponsor/choose`); Zahlen
 * kommen aus denselben Funktionen, die der Server nachrechnet. Wer selbst am Tisch verhandeln will, öffnet das Budget-Gespräch.
 */
import { machDuDeckt } from "@/app/foundation/assistentin/mach-du-modell";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { SponsorWappenBild } from "@/app/foundation/sponsors-v2/sponsoren-bits";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, SommerUrteilAntwort } from "@/lib/data/olyDataTypes";
import { sommerUrteilVon } from "@/lib/finance/sommer-urteil-lesen";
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
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import type { SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";

import { abgegeben, c } from "./gemeinsam";
import SommerUrteilFlaeche, { SommerAusgegeben } from "./SommerUrteilFlaeche";
import { sponsorKarten, TAGS } from "./sponsor-karten";
import "./preseason.css";

const BudgetGespraech = dynamic(() => import("@/app/foundation/office/BudgetGespraech"), { ssr: false });

type VorstandKarte = { id: string; titel: string; satz: string; versprechen: string[]; transfer: number; zielRang: number | null; aktion: VorstandAktionEingabe };

function zielSatz(rang: number | null) {
  return rang != null ? `Platz ${rang} oder besser` : "Ohne Platzvorgabe";
}

/** Die bis zu drei Angebote des Vorstands, nur solche, denen er auch zustimmt. */
function vorstandKarten(gameState: GameState, teamId: string): VorstandKarte[] {
  if (verhandlungstischGilt(gameState)) {
    const lage = tischLage(gameState, teamId);
    const karte = (id: string, titel: string, wahl: TischWahl | null): VorstandKarte | null => {
      if (wahl == null) return null;
      const u = beurteileTisch(gameState, teamId, lage, wahl);
      if (u.urteil !== "zustimmung") return null;
      // Was man dafür verspricht, steht auf der Karte: sonst sieht ein leichteres Ziel wie geschenkt aus.
      const versprechen = lage.angebot.gib.flatMap((punkt) => {
        const stufe = u.tischWahl[punkt.id];
        if (stufe == null) return [];
        const text = punkt.stufen[stufe]?.text;
        return [text ? `${punkt.titel} (${text})` : punkt.titel];
      });
      return { id, titel, satz: zielSatz(u.zielRang), versprechen, transfer: u.stand.investition.frei, zielRang: u.zielRang, aktion: { aktion: "tisch_unterschreiben" as const, punkte: wahl } };
    };
    const basis = karte("einverstanden", "Einverstanden", {});
    // „Mehr“: erst die Freigabe; gibt er die nicht, dann aus der Rücklage (höchste Stufe, der er zustimmt).
    const mehr = [{ freigabe: 0 }, { ruecklage: 1 }, { ruecklage: 0 }]
      .map((bitte) => karte("mehr", "Ich verspreche dir mehr", wasBrauchstDu(lage, bitte as TischWahl)?.wahl ?? null))
      .find((k) => k != null && basis != null && k.transfer > basis.transfer + 0.05);
    const ruhig = karte("ruhig", "Gib uns ein ruhiges Jahr", wasBrauchstDu(lage, { tief: 0 })?.wahl ?? null);
    return nurMitUnterschied([basis, mehr, ruhig].filter((k): k is VorstandKarte => k != null));
  }
  const wahlen: Array<[string, string, BudgetWahl]> = [
    ["einverstanden", "Einverstanden", BUDGET_VORSCHLAG],
    ["mehr", "Ich verspreche dir mehr", { ...BUDGET_VORSCHLAG, ambition: "hoch" }],
    ["ruhig", "Gib uns ein ruhiges Jahr", { ...BUDGET_VORSCHLAG, ambition: "tief" }],
  ];
  const karten = wahlen.flatMap(([id, titel, wahl]) => {
    const u = beurteileBudgetWahl(gameState, teamId, wahl);
    if (u.urteil !== "zustimmung" && id !== "einverstanden") return [];
    return [{ id, titel, satz: zielSatz(u.zielRang), versprechen: [], transfer: u.stand.investition.frei, zielRang: u.zielRang, aktion: { aktion: "budget_unterschreiben" as const, wahl } }];
  });
  return nurMitUnterschied(karten);
}

/** „Mehr“ nur, wenn es wirklich mehr Geld gibt, „ruhig“ nur, wenn das Ziel wirklich leichter wird. */
function nurMitUnterschied(karten: VorstandKarte[]): VorstandKarte[] {
  const basis = karten.find((k) => k.id === "einverstanden");
  if (!basis) return karten;
  return karten.filter((k) => {
    if (k.id === "mehr") return k.transfer > basis.transfer + 0.05;
    if (k.id === "ruhig") return (k.zielRang ?? 0) > (basis.zielRang ?? 0);
    return true;
  });
}

export default function VorstandSponsorWoche(props: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, roomContext, laden, halt, aktionen, oeffne } = props;
  const [artWahl, setArtWahl] = useState<Record<string, SponsorVertragsart>>({});
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [tisch, setTisch] = useState(false);
  const fertig = useWochenFertig({ saveId, teamId, source, laden });
  // SOMMER_GELD: hat der Vorstand ein Urteil, steht es zuerst da; Vorstand und Sponsor liegen eine Aufgabe weiter.
  const urteil = sommerUrteilVon(gameState, teamId);
  const [ansicht, setAnsicht] = useState<"urteil" | "woche">(() => (urteil && !urteil.antwort ? "urteil" : "woche"));

  const vereinbarung = lesBudgetVereinbarung(gameState, teamId);
  const sperre = useMemo(() => (vereinbarung ? null : budgetGespraechSperre(gameState, teamId)), [gameState, teamId, vereinbarung]);
  const vorstandOffen = !vereinbarung && !sperre;
  const karten = useMemo(() => (vorstandOffen ? vorstandKarten(gameState, teamId) : []), [gameState, teamId, vorstandOffen]);

  const vertrag = getTeamSponsorContract(gameState, teamId);
  const sponsoren = useMemo(() => sponsorKarten(gameState, teamId), [gameState, teamId]);
  const angebote = vertrag ? [] : sponsoren.karten;
  const sponsorOffen = !vertrag && angebote.length > 0 && sponsorWahlVorSpieltagEinsOffen(gameState, teamId);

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

  // „Mach du“ oben erledigt dasselbe: dann steht unten kein zweiter Knopf (die Woche schließt „Weiter“ oben rechts).
  const machDu = source !== "prisma" && machDuDeckt(gameState, teamId, [...(vorstandOffen ? (["vorstand"] as const) : []), ...(sponsorOffen ? (["sponsor"] as const) : [])]);

  const uebernimm = async () => {
    if (vorstandOffen) {
      const aktion: VorstandAktionEingabe = verhandlungstischGilt(gameState)
        ? { aktion: "tisch_unterschreiben", punkte: {} }
        : { aktion: "budget_unterschreiben", wahl: BUDGET_VORSCHLAG };
      if (!(await unterschreibeVorstand({ aktion }))) return;
    }
    if (sponsorOffen) {
      const karte = angebote.find((k) => k.offerId === sponsoren.tipp?.offerId) ?? angebote[0]!;
      const art = sponsoren.tipp?.art ?? karte.vorschlag;
      if (!(await unterschreibeSponsor(karte.offerId, art))) return;
    }
    await fertig.melde(halt.woche.nr, true);
  };

  const zeige = (id: string) => () => {
    setAnsicht("woche");
    window.requestAnimationFrame(() => document.getElementById(id)?.querySelector<HTMLButtonElement>("button")?.focus());
  };

  const antworte = async (antwort: SommerUrteilAntwort) => {
    await unterschreibeVorstand({ aktion: { aktion: "sommer_antwort", antwort } });
  };

  const aufgaben: WochenAufgabe[] = [
    ...(urteil
      ? ([
          {
            id: "urteil",
            titel: "Sein Urteil",
            hinweis: urteil.antwort ? "besprochen" : "nach dem Sommer",
            stand: urteil.antwort ? "erledigt" : abgegeben(props, "vorstand") ? "frei" : "offen",
            kurz: "Antwort",
            oeffnen: () => setAnsicht("urteil"),
          },
        ] satisfies WochenAufgabe[])
      : []),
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

  if (urteil && ansicht === "urteil") {
    return (
      <WochenSeite
        kontext={props}
        aufgaben={aufgaben}
        fertigHinweis="dann beginnt Woche 2"
        // Nach der Antwort gibt es nichts mehr, was ohne dich passiert.
        nichtsTun={urteil.antwort ? null : {
          bild: assistentinPortrait(gameState),
          satz: urteil.urteil === "sparen" ? "Dann ist es wie Ablehnen: keine Zusage, und sein Vertrauen sinkt etwas." : urteil.urteil === "drauf" ? "Dann nehme ich, was er drauflegt." : "Dann ändert sich nichts.",
        }}
        kiKnopf={{ onClick: () => void uebernimm(), gesperrt: laeuft != null || fertig.laeuft }}
        spaltenRaster="minmax(0, 1fr) minmax(0, 2.1fr)"
        spalte={<SommerAusgegeben gameState={gameState} teamId={teamId} urteil={urteil} />}
      >
        <SommerUrteilFlaeche gameState={gameState} teamId={teamId} urteil={urteil} laeuft={laeuft != null} meldung={meldung} antworte={(a) => void antworte(a)} />
      </WochenSeite>
    );
  }

  return (
    <WochenSeite
      kontext={props}
      aufgaben={aufgaben}
      fertigHinweis="dann beginnt Woche 2"
      // Ist alles unterschrieben, gibt es nichts mehr, was ohne dich passiert.
      nichtsTun={machDu && !vorstandOffen && !sponsorOffen ? null : {
        bild: assistentinPortrait(gameState),
        satz: `Ohne dich unterschreibe ich nichts. Erst ${machDu ? "mit „Mach du“ oben" : "wenn du mir die Woche gibst,"} nehme ich seinen Vorschlag und den Sponsor, der am besten passt.`,
      }}
      kiKnopf={machDu ? null : { onClick: () => void uebernimm(), gesperrt: laeuft != null || fertig.laeuft }}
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
                    <small className="dpre-versprechen">{karte.versprechen.length ? `Du versprichst: ${karte.versprechen.join(", ")}` : "Ohne Versprechen"}</small>
                  </span>
                  <span>
                    <strong>{c(karte.transfer)}</strong>
                    <small>frei für Transfers</small>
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
            <h3>Liga {liga === "liga1" ? 1 : 2} wartet auf euch</h3>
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
          <small>
            {angebote.some((k) => k.typ)
              ? "Sicheres Geld, Werbung oder ein Ziel"
              : angebote.length > 1 && angebote.every((k) => k.arten.length === 1 && k.arten[0]!.art === "fest")
              ? "Alle zahlen sicher, der Unterschied liegt im Ziel"
              : "Laufzeit und Farben regelt deine Assistentin mit"}
          </small>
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
            {angebote.map((karte) => {
              const art = karte.arten.find((x) => x.art === (artWahl[karte.offerId] ?? karte.vorschlag)) ?? karte.arten[0]!;
              return (
                <article key={karte.offerId} className="dpre-karte">
                  <SponsorWappenBild quelle={{ sponsorParentBrandId: karte.parentId, name: karte.name }} name={karte.name} />
                  <h3>{karte.name}</h3>
                  {karte.sterne ? <span className="dpre-sterne" aria-label={`${karte.sterne} Sterne`}>{"★".repeat(karte.sterne)}</span> : null}
                  {karte.typ ? <span className="dpre-tag">{karte.typ}</span> : null}
                  {karte.typ && karte.arten.length === 1 ? null : (
                    <div className="dpre-arten" role="group" aria-label="Vertragsart">
                      {karte.arten.map((x) => (
                        <button
                          key={x.art}
                          type="button"
                          aria-pressed={x.art === art.art}
                          onClick={() => setArtWahl((alt) => ({ ...alt, [karte.offerId]: x.art }))}
                        >
                          {TAGS[x.art]}
                        </button>
                      ))}
                    </div>
                  )}
                  <dl>
                    <div>
                      <dt>fest</dt>
                      <dd>{c(art.fest)}</dd>
                    </div>
                    <div>
                      <dt>bis zu</dt>
                      <dd>+{c(art.mehr)}</dd>
                    </div>
                  </dl>
                  {karte.ziel ? <p>{karte.ziel}</p> : null}
                  <button type="button" className="dpre-unterschrift" disabled={laeuft != null} onClick={() => void unterschreibeSponsor(karte.offerId, art.art)}>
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
