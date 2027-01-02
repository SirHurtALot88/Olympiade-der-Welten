"use client";

/**
 * PRESEASON WOCHE 2: DER GROSSE MARKT (Skizze saisonwochen-26-12, Bild 1). Links das Angebot für einen eigenen Spieler (das
 * nächste rückt nach), in der Mitte drei Spieler, die passen. Angenommen und abgesagt wird über `/api/transfermarkt/angebote`;
 * verhandelt wird am Verhandlungstisch (ohne ihn im Postfach bzw. im Markt). Die KI-Klubs kaufen erst danach.
 * Mit Marktrunden kommen dazu, was seit der letzten Runde in der Liga los war, und die eigenen Gebote (`MarktBewegungen.tsx`).
 */
import { merkeAbschlussWunsch } from "@/lib/foundation/postfach-wunsch";
import { useMemo, useState, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getClassColorClassName } from "@/app/foundation/classVisuals";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { useMarktFeed } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { useWunschGehaelter } from "@/app/foundation/transfermarkt-modern/wunsch-gehalt";
import { gehaltSpanneText, mwSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import { abloeseFuerKauf } from "@/app/foundation/transfermarkt-modern/tm-team";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { KlubVerhandlung } from "@/app/foundation/transfermarkt-modern/KlubVerhandlung";
import { marktBewegungen, marktEigeneGebote } from "@/lib/foundation/saison-woche/markt-feed";
import { gebotsLeiter, MARKT_RUNDEN_NAMEN, MARKT_RUNDEN_UNTER, umworbenSatz } from "@/lib/foundation/saison-woche/markt-runden";
import { useZuHaben } from "@/app/foundation/saison-woche/zu-haben/use-zu-haben";
import { ZuHabenKarte, ZuHabenListe } from "@/app/foundation/saison-woche/zu-haben/ZuHaben";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { auslandsAngeboteFuerTeam, auslandsHindernisSatz } from "@/lib/schatten/auslands-lesen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ENTWICKLUNGS_ALTER_MAX, entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { DISZIPLIN_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { angeboteAnVerkaeufer } from "@/lib/market/angebot-lesen";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { baueLigaStaerken, bereiteTeamVor, wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import { zuHabenWochenSatz } from "@/lib/market/zu-haben";
import { zugesagteSpieler, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { pronomen } from "@/lib/text/pronomen";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";

import { abgegeben, c } from "./gemeinsam";
import { EigeneGebote, MarktFeed } from "./MarktBewegungen";
import { waehleVorschlaege } from "./markt-vorschlaege";
import "./preseason.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

const DISZIPLINEN = [...officialDisciplineWeightOrder] as string[];

/** Wie viele Spieler, gemessen am Sprung, vorab ihr gebuchtes Wunschgehalt geholt bekommen. */
const GEHALT_FUER = 150;

/** Was der Vorstand für Neue freigibt (ohne Sperre, etwa in Saison 1: die Kasse). */
function freiFuerNeue(gameState: GameState, teamId: string) {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  return {
    frei: stand.gedeckelt ? stand.investition.frei : kasse,
    gehaltFrei: stand.gedeckelt ? stand.gehalt.frei : null,
    erloesFrei: stand.gedeckelt ? stand.erloesFrei : 1,
  };
}

export default function GrosserMarktWoche(props: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, roomContext, laden, halt, aktionen, oeffne } = props;
  // ZU_HABEN: links, was die Klubs von sich aus anbieten; rechts das Angebot bzw. der angeklickte Spieler (statt der drei Vorschläge).
  const zuHaben = zuHabenAktivFuer(gameState);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  // Gegenforderung an einen Auslandsklub: offenes Feld je Angebot.
  const [forderung, setForderung] = useState<{ id: string; wert: string } | null>(null);
  const [neuLaden, setNeuLaden] = useState(0);
  // Ist der Klub einverstanden, wird hier mit dem Spieler geredet (wie in der Winterpause).
  const [spielerTisch, setSpielerTisch] = useState<string | null>(null);
  const gespraech = props.verhandlung ? setSpielerTisch : oeffne.spieler;
  const fertig = useWochenFertig({ saveId, teamId, source, laden });
  const feed = useMarktFeed({ saveId, seasonId: gameState.season.id, teamId, source, bereit: true, suche: "", neuLaden, roomContext });

  const saison1 = /season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`);
  const spielerVon = useMemo(() => new Map(gameState.players.map((p) => [p.id, p])), [gameState.players]);
  const teamVon = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t])), [gameState.teams]);
  const meinKader = useMemo(() => new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId)), [gameState.rosters, teamId]);
  const kasse = teamVon.get(teamId)?.cash ?? 0;
  const { frei, gehaltFrei, erloesFrei } = useMemo(() => freiFuerNeue(gameState, teamId), [gameState, teamId]);
  // Angebote aus der Liga und aus dem Ausland in einer Reihe, das höchste zuerst (bei Auslandsklubs ist "Verhandeln" eine Forderung mit Antwort).
  const auslandListe = auslandsAngeboteFuerTeam(gameState, teamId);
  const angebote = [
    ...angeboteAnVerkaeufer(gameState, teamId)
      .filter((a) => a.status === "offen")
      .map((a) => ({ id: a.id, playerId: a.playerId, betrag: a.betrag, kaeuferTeamId: a.kaeuferTeamId, ausland: null })),
    ...auslandListe.filter((a) => a.status === "offen").map((a) => ({ id: a.id, playerId: a.playerId, betrag: a.betrag, kaeuferTeamId: a.kaeuferId, ausland: a })),
  ].sort((a, b) => b.betrag - a.betrag);
  const angebot = angebote[0] ?? null;
  const fremd = angebot?.ausland ?? null;
  // Normale Plätze und Entwicklungsplätze aus derselben Rechnung wie Kader-Ausblick und Kaufsperre.
  const kader = entwicklungsKaderVon(gameState, teamId);
  const zugaenge = zusagenReserviert(gameState, teamId).kader;
  const normalFrei = Math.max(0, kader.normalMax - kader.groesse);
  // Sind die normalen Plätze voll, bleiben die Entwicklungsplätze: wer dafür zu alt ist, fällt an der Kaufsperre heraus.
  const platz = Math.max(0, (normalFrei > 0 ? normalFrei : kader.frei) - zugaenge);

  // Erst der Sprung in den Rängen (ohne Gehalt), dann für die Vordersten das gebuchte Wunschgehalt, dann die Auswahl.
  const spruenge = useMemo(() => {
    if (zuHaben) return [];
    const spieler = gameState.rosters.map((r) => ({ playerId: r.playerId, teamId: r.teamId, ratings: spielerVon.get(r.playerId)?.disciplineRatings ?? {} }));
    const liga = getLeagueOf(gameState, teamId);
    const teamIds = liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId);
    const staerken = baueLigaStaerken({ spieler, teamIds, disziplinIds: DISZIPLINEN });
    const vorbereitung = bereiteTeamVor({ spieler, staerken, teamId, disziplinIds: DISZIPLINEN });
    const geld = baueGeldFreigabe(gameState, teamId);
    return feed.items
      .flatMap((item) => {
        const preis = abloeseFuerKauf(item);
        if (meinKader.has(item.playerId) || zugesagteSpieler(gameState).has(item.playerId) || preis == null || preis > frei || preis > kasse || geld.kaderSperre(item.playerId)) return [];
        // Schon das Grundgehalt zu hoch: das Wunschgehalt liegt nie darunter genug, um noch zu passen.
        if (gehaltFrei != null && !item.gehaltSpanne && (item.salary ?? 0) > gehaltFrei) return [];
        const sicht = baueSpielerSicht(item);
        const wirkungen = DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(sicht, d)));
        // Vorsichtig gerechnet: die Mitte aus bestem und schlechtestem Rang, sonst gewinnt die Unschärfe.
        const plaetze = wirkungen.map((w) => Math.max(0, w.vorher - Math.round((w.nachherBest + w.nachherSchlecht) / 2)));
        const gewinn = plaetze.reduce((a, b) => a + b, 0);
        return gewinn > 0 ? [{ item, preis, plaetze, wirkungen, gewinn }] : [];
      })
      .sort((a, b) => b.gewinn - a.gewinn)
      .slice(0, GEHALT_FUER);
  }, [zuHaben, feed.items, gameState, teamId, frei, gehaltFrei, kasse, meinKader, spielerVon]);

  const vorauswahl = useMemo(() => spruenge.map((s) => s.item), [spruenge]);
  const { items: mitGehalt } = useWunschGehaelter({ items: vorauswahl, saveId, teamId, stand: neuLaden, aktiv: source === "sqlite", alle: true });
  const gehaltOffen = mitGehalt.some((item) => "gehaltOffen" in item && item.gehaltOffen);

  // Höchstens drei, die zusammen ins Budget passen und verschiedene Lücken füllen (`markt-vorschlaege.ts`).
  const kandidaten = useMemo(() => {
    if (gehaltOffen) return [];
    const geld = baueGeldFreigabe(gameState, teamId);
    const gehaltVon = new Map(mitGehalt.map((item) => [item.playerId, item]));
    const zeilen = spruenge.flatMap((s) => {
      const item = gehaltVon.get(s.item.playerId) ?? s.item;
      // Verschleiertes Gehalt: mit dem oberen Rand rechnen, sonst verrät die Auswahl den wahren Wert.
      const gehalt = item.gehaltSpanne && !item.gehaltSpanne.exakt ? item.gehaltSpanne.bis : (item.salary ?? 0);
      const handgeld = item.handgeldRichtwert?.betrag ?? 0;
      if (!geld.pruefe({ fee: s.preis, salary: gehalt, playerId: item.playerId }).passt) return [];
      return [{ fee: s.preis, handgeld, gehalt, plaetze: s.plaetze, daten: { item, wirkungen: s.wirkungen } }];
    });
    return waehleVorschlaege(zeilen, {
      gehaltFrei: gehaltFrei ?? Infinity,
      transferFrei: gehaltFrei != null ? frei : Infinity,
      kasse,
      kaderPlaetze: platz,
    }).map((v) => ({
      item: v.daten.item,
      preis: v.fee,
      handgeld: v.handgeld,
      bester: v.daten.wirkungen[v.disziplin]!,
      anzahl: v.plaetze.filter((p) => p > 0).length,
    }));
  }, [gameState, teamId, spruenge, mitGehalt, gehaltOffen, frei, gehaltFrei, kasse, platz]);

  const antworte = async (angebotId: string, aktion: "annehmen" | "ablehnen" | "fordern", ausland = false, betrag?: number) => {
    setLaeuft(true);
    setMeldung(null);
    // Der Name jetzt: nach dem Neuladen steht schon das nächste Angebot da.
    const klub = auslandListe.find((a) => a.id === angebotId)?.kaeuferName;
    try {
      const auftrag = { saveId, teamId, activeManagerTeamId: teamId, angebotId };
      const antwort = await fetch(ausland ? "/api/market/auslands-angebot" : "/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomContextBody(ausland ? { ...auftrag, antwort: aktion, forderung: betrag } : { ...auftrag, aktion }, roomContext ?? readFoundationRoomContextFromLocation())),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; ok?: boolean; reason?: string | null; meldung?: string; ausgang?: string };
      setForderung(null);
      await laden();
      setNeuLaden((n) => n + 1);
      if (!antwort.ok || daten.success === false || daten.ok === false) {
        setMeldung(daten.meldung ?? (ausland && daten.reason ? auslandsHindernisSatz(daten.reason) : "Das hat nicht geklappt."));
      } else if (daten.ausgang === "zugesagt") {
        setMeldung(`Abgemacht: ${klub ?? "der Klub"} zahlt, was du verlangst.`);
      } else if (daten.ausgang === "ausgestiegen") {
        setMeldung(`${klub ?? "Der Klub"}: Das war ihnen zu viel, sie sind raus.`);
      }
    } catch {
      setMeldung("Keine Verbindung zum Server.");
    } finally {
      setLaeuft(false);
    }
  };

  const zh = useZuHaben(props, feed, neuLaden);
  const angeboteSpieler = angebot ? spielerVon.get(angebot.playerId) : null;
  const bieter = angebot?.kaeuferTeamId ? teamVon.get(angebot.kaeuferTeamId) : null;
  const zumFertig = () => void fertig.melde(halt.woche.nr, true, halt.marktRunde);
  // „Die KI soll das machen“: mit `kiFensterPlan` erst die Angebote an mich beantworten, dann fertig. Ohne den Stempel wie bisher nur fertig.
  const kiAntwortet = kiFensterPlanAktivFuer(gameState);
  const kiUebernimmt = async () => {
    if (kiAntwortet) {
      setLaeuft(true);
      setMeldung(null);
      try {
        const antwort = await fetch("/api/transfermarkt/ki-antwortet", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomContextBody({ saveId, teamId, activeManagerTeamId: teamId }, roomContext ?? readFoundationRoomContextFromLocation())),
        });
        const daten = (await antwort.json().catch(() => ({}))) as { ok?: boolean; meldung?: string };
        await laden();
        setNeuLaden((n) => n + 1);
        if (!antwort.ok || !daten.ok) {
          setMeldung(daten.meldung ?? "Das hat nicht geklappt.");
          return;
        }
      } catch {
        setMeldung("Keine Verbindung zum Server.");
        return;
      } finally {
        setLaeuft(false);
      }
    }
    zumFertig();
  };
  // MARKTRUNDEN (K4): die Woche läuft in drei Runden; rechts stehen die Runden, auf der Fläche die Bewegungen und meine Gebote.
  const runde = halt.marktRunde ?? null;
  const feedZeilen = useMemo(() => (runde == null ? [] : marktBewegungen(gameState, teamId, runde)), [gameState, teamId, runde]);
  const meineGebote = useMemo(() => (runde == null ? [] : marktEigeneGebote(gameState, teamId)), [gameState, teamId, runde]);
  const nachGebot = async () => {
    await laden();
    setNeuLaden((n) => n + 1);
  };
  // Legt ein Auslandsklub nach, stehen seine früheren Gebote davor (wie bei den Klubs der Liga).
  const auslandLeiter = fremd?.nachgebote
    ? auslandListe.filter((a) => a.kaeuferId === fremd.kaeuferId && a.playerId === fremd.playerId).map((a) => ({ id: a.id, betrag: a.betrag, offen: a.status === "offen" }))
    : [];
  const leiter = fremd ? auslandLeiter : angebot?.kaeuferTeamId ? gebotsLeiter(gameState, angebot.kaeuferTeamId, angebot.playerId) : [];
  const bieterName = fremd?.kaeuferName ?? bieter?.name;
  const pr = pronomen(angeboteSpieler?.gender ?? "m");
  // Was sein Abgang kostet: die Disziplin, in der mein Kader am weitesten zurückfällt (dieselbe Rechnung wie im Verkaufsfenster).
  const angebotSpielerId = angebot?.playerId ?? null;
  const verlust = useMemo(() => {
    if (!angebotSpielerId) return null;
    return kaderraengeWennErGeht(gameState, teamId, angebotSpielerId, { mitVerletzten: true })
      .filter((w) => w.nachherBest > w.vorher)
      .sort((a, b) => b.nachherBest - b.vorher - (a.nachherBest - a.vorher) || a.vorher - b.vorher)[0] ?? null;
  }, [gameState, teamId, angebotSpielerId]);

  /** Wie oft „Zum Angebot“ geklickt wurde; jeder Klick lässt den Hinweis neu aufleuchten. */
  const [gezeigt, setGezeigt] = useState<{ angebotId: string; klick: number } | null>(null);
  // Ein zugesagter Kauf ohne Gespräch bzw. Bestätigung kommt nicht: steht zuerst unter „Diese Woche“.
  const offeneKaeufe: WochenAufgabe[] = meineGebote
    .filter((g) => g.stand === "gespraech" || g.stand === "bestaetigen")
    .map((g) => {
      const bestaetigen = g.stand === "bestaetigen";
      return {
        id: `kauf-${g.angebotId}`,
        titel: bestaetigen ? `Kauf bestätigen: ${g.name}` : `Gespräch mit ${g.name}`,
        hinweis: "sonst kommt der Kauf nicht",
        stand: abgegeben(props, "transfers") ? "frei" : "offen",
        kurz: bestaetigen ? "zur Bestätigung" : "zum Gespräch",
        knopf: bestaetigen ? "Zur Bestätigung" : "Zum Gespräch",
        oeffnen: () => {
          if (!bestaetigen) return gespraech(g.playerId);
          merkeAbschlussWunsch({ saveId, teamId, art: "angebot", id: g.angebotId });
          oeffne.ansicht("inboxV2");
        },
      };
    });
  const angebotsAufgaben: WochenAufgabe[] = angebot
    ? [
        {
          id: "angebot",
          titel: `Angebot für ${angeboteSpieler?.name ?? "deinen Spieler"}`,
          hinweis: abgegeben(props, "transfers") ? "die KI antwortet" : angebote.length > 1 ? `${angebote.length} offen` : "offen",
          stand: abgegeben(props, "transfers") ? "frei" : "offen",
          // In den Marktrunden sagt „Weiter“, wohin es springt.
          kurz: runde != null ? "zum Angebot" : "Angebot",
          ...(runde != null ? { knopf: "Zum Angebot" } : {}),
          status: "Antwort fehlt · Leertaste",
          oeffnen: () => {
            // Liegt gerade ein Spieler aus „Zu haben“ offen, erst zurück zum Angebot.
            zh.oeffnen(null);
            // Das Angebot steht meist schon im Bild: ohne sichtbares Zeichen wirkte der goldene Knopf wie ein Hänger (Prüfrun 30.12.).
            setGezeigt((v) => ({ angebotId: angebot.id, klick: (v?.klick ?? 0) + 1 }));
            requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#dpre-angebot .dpre-knoepfe button")?.focus());
          },
        },
      ]
    : [];
  const aufgaben = [...offeneKaeufe, ...angebotsAufgaben];

  // Sind die Transfers an die KI abgegeben, wartet niemand auf eine Antwort: kein „Die KI soll das machen“, dafür sagt der Satz, wer antwortet.
  const kiFuehrt = abgegeben(props, "transfers");
  const nichtsTunSatz = kiFuehrt
    ? `Die KI führt deine Transfers. ${angebot ? "Antwortest du nicht selbst, antwortet sie für dich." : "Kaufen und verkaufen übernimmt sie."}`
    : `${angebot ? `${angeboteSpieler?.name ?? "Der Spieler"} bleibt, bis du antwortest. ` : ""}Kaufen tue ich ohne dich nichts.`;

  // Mit Marktrunden braucht „niemand fragt an“ nur eine kleine Box, der Platz gehört den Bewegungen.
  const niemandFragt = runde != null && !(angebot && angeboteSpieler);
  const angebotKasten = (
    <section className={`dwo-t dpre-angebot${zuHaben && !niemandFragt ? " is-breit" : ""}${niemandFragt ? " is-klein" : ""}`} id="dpre-angebot" data-testid="preseason-angebot">
      <header>
        <h2>{angebot ? (leiter.length ? `${bieterName ?? "Ein Klub"} legt nach` : `Sie wollen ${angeboteSpieler?.name ?? "einen Spieler"}`) : "Keine Anfrage offen"}</h2>
      </header>
      {angebot && angeboteSpieler ? (
        <>
          <button type="button" className="dpre-gross" onClick={() => oeffne.spieler(angebot.playerId)}>
            <OptimizedMediaImage
              className="dpre-portrait"
              src={getPlayerPortraitBrowserUrl(angebot.playerId, angeboteSpieler.portraitUrl, angeboteSpieler.portraitPath)}
              alt={angeboteSpieler.name}
              fallbackLabel={angeboteSpieler.name}
            />
            <span className={getClassColorClassName(angeboteSpieler.className)}>{angeboteSpieler.className}</span>
          </button>
          <div className="dpre-antwort">
            <div className="dpre-bieter">
              {fremd ? (
                <TeamLink id={fremd.kaeuferId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-logo" src={auslandLogoUrl(fremd.kaeuferId)} alt="" fallbackLabel="" /></TeamLink>
              ) : bieter ? (
                <TeamLink id={bieter.teamId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-logo" src={getTeamLogoBrowserUrl(bieter.teamId, bieter.logoPath)} alt="" fallbackLabel="" /></TeamLink>
              ) : null}
              <p>
                <b><TeamLink id={fremd?.kaeuferId ?? bieter?.teamId} als="span">{bieterName ?? "Ein Klub von außen"}</TeamLink></b> bietet <strong>{c(angebot.betrag)}</strong>
              </p>
            </div>
            {leiter.length ? (
              <ol className="dpre-leiter" data-testid="preseason-gebotsleiter">
                {leiter.map((stufe) => (
                  <li key={stufe.id} className={stufe.offen ? "is-offen" : undefined}>
                    <b>{c(stufe.betrag)}</b>
                    <small>{stufe.offen ? "liegt jetzt auf dem Tisch" : "vorher"}</small>
                  </li>
                ))}
              </ol>
            ) : null}
            {umworbenSatz(gameState, angebot.id) ? (
              <p className="dpre-zitat" data-testid="preseason-umworben">
                {umworbenSatz(gameState, angebot.id)}
              </p>
            ) : null}
            {fremd ? (
              <p className="dpre-hinweis" data-testid="preseason-angebot-ausland">
                Aus {fremd.kontinentName}. Dort verdient {pr.er} {c(fremd.gehaltDort)} je Saison, bei dir {c(fremd.gehaltJetzt)}.
              </p>
            ) : null}
            <div className="dpre-abwaegen">
              <p className="is-gut">
                <small>Gehst du mit</small>
                <b>{c(frei + (angebot.betrag - (fremd?.restgehalt ?? 0)) * erloesFrei)} zum Einkaufen</b>
                <span>statt {c(frei)}</span>
              </p>
              <p className="is-haken">
                <small>{verlust ? `Aber im ${DISZIPLIN_LABEL[verlust.disziplinId] ?? verlust.disziplinId}` : "Auf dem Platz"}</small>
                <b>{verlust ? `etwa Platz ${verlust.nachherBest}` : "kein Rang sinkt"}</b>
                <span>{verlust ? `statt Platz ${verlust.vorher}` : `auch ohne ${pr.ihn}`}</span>
              </p>
            </div>
            <div className="dpre-unten">
            {fremd?.gefordert != null ? (
              <p className="dpre-hinweis" data-testid="preseason-angebot-letztes-wort">
                Du wolltest {c(fremd.gefordert)}. Mehr als {c(angebot.betrag)} zahlen sie nicht, das ist ihr letztes Wort.
              </p>
            ) : null}
            {fremd && forderung?.id === angebot.id ? (
              <form
                className="dpre-knoepfe"
                data-testid="preseason-forderung"
                onSubmit={(e) => {
                  e.preventDefault();
                  void antworte(angebot.id, "fordern", true, Number(forderung.wert.replace(",", ".")));
                }}
              >
                <p className="dpre-hinweis">Wie viel C verlangst du? Du kannst nur einmal fordern.</p>
                <input type="number" step="any" min={angebot.betrag} value={forderung.wert} aria-label="Deine Forderung in C" onChange={(e) => setForderung({ id: angebot.id, wert: e.target.value })} />
                <button type="submit" className="dwo-haupt" disabled={laeuft || !(Number(forderung.wert.replace(",", ".")) > angebot.betrag)}>
                  Fordern
                </button>
                <button type="button" className="dwo-kn" onClick={() => setForderung(null)}>
                  Zurück
                </button>
              </form>
            ) : (
            <>
            {gezeigt?.angebotId === angebot.id ? (
              <p className="dpre-hier" key={gezeigt.klick} role="status" data-testid="preseason-angebot-hier">
                Hier antwortest du auf das Angebot.
              </p>
            ) : null}
            <div className="dpre-knoepfe">
              <button type="button" className="dwo-haupt" disabled={laeuft} onClick={() => void antworte(angebot.id, "annehmen", fremd != null)}>
                {c(angebot.betrag)} annehmen
              </button>
              {fremd ? (
                fremd.gefordert == null ? (
                  <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => setForderung({ id: angebot.id, wert: String(Math.round(angebot.betrag * 1.15 * 2) / 2) })}>
                    Verhandeln
                  </button>
                ) : null
              ) : (
                <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => (angebotsTischMoeglich(gameState, { angebotId: angebot.id }) ? oeffneAngebotsTisch({ angebotId: angebot.id }) : oeffne.ansicht("inboxV2"))}>
                  Verhandeln
                </button>
              )}
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte(angebot.id, "ablehnen", fremd != null)}>
                Absagen
              </button>
            </div>
            </>
            )}
            {runde != null ? <p className="dpre-hinweis">Sagst du zu, wechselt {pr.er} {fremd ? "sofort" : "am Ende dieser Runde"}.</p> : null}
            {angebote.length > 1 ? <p className="dpre-hinweis">{angebote.length === 2 ? "Danach wartet noch ein Angebot." : `Danach warten noch ${angebote.length - 1} Angebote.`}</p> : null}
            </div>
          </div>
        </>
      ) : (
        <p className="dpre-fertig">Falls noch jemand anfragt, steht es hier.</p>
      )}
      {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
    </section>
  );

  // Die große Fläche gehört den Bewegungen, wenn dort sonst nichts stünde.
  const laedtNoch = feed.busy || gehaltOffen;
  const feedGross = runde != null && (zuHaben ? niemandFragt && !zh.offen : !kandidaten.length && !laedtNoch);
  // Niemand fragt an und rechts stehen Vorschläge: dann ist links unter der kleinen Box Platz.
  const feedLinks = !feedGross && niemandFragt;
  const bewegungenKasten = (form: "gross" | "spalte" | "breit") =>
    runde == null ? null : <MarktFeed gameState={gameState} zeilen={feedZeilen} runde={runde} form={form} onSpieler={oeffne.spieler} />;
  const eigene = (max: number) => (runde == null ? null : <EigeneGebote props={props} gebote={meineGebote} max={max} nachAktion={nachGebot} onGespraech={gespraech} />);
  // Ohne Marktrunden bleibt das Raster wie bisher: jede Fläche direkt, ohne Stapel.
  const stapel = (inhalt: ReactNode) => (runde == null ? inhalt : <div className="dpre-stapel">{inhalt}</div>);

  const kandidatenKasten = zuHaben ? null : (
    <section className={`dwo-t dpre-kandidaten${feedGross ? " is-klein" : ""}`} data-testid="preseason-kandidaten">
      <header>
        <h2>{saison1 ? "Die letzten Transfers" : "Wer uns helfen würde"}</h2>
        <small>
          Passen zusammen ins Budget · Ablöse frei <b>{c(frei)}</b>
          {gehaltFrei != null ? (
            <>
              {" "}
              · Gehalt frei <b>{c(gehaltFrei)}</b>
            </>
          ) : null}
        </small>
      </header>
      {kandidaten.length ? (
        <div className="dpre-drei">
          {kandidaten.map(({ item, preis, handgeld, bester, anzahl }) => (
            <article key={item.playerId}>
              <button type="button" className="dpre-gross" onClick={() => oeffne.spieler(item.playerId)}>
                <OptimizedMediaImage
                  className="dpre-portrait"
                  src={getPlayerPortraitBrowserUrl(item.playerId, item.portraitUrl, spielerVon.get(item.playerId)?.portraitPath)}
                  alt={item.name}
                  fallbackLabel={item.name}
                />
              </button>
              <h3><SpielerLink id={item.playerId} als="span">{item.name}</SpielerLink></h3>
              <span className={getClassColorClassName(item.className)}>{item.className}</span>
              <p className="dpre-preis">
                <span>{item.transferliste ? "Steht auf der Liste" : preis === 0 ? "Ohne Klub, keine Ablöse" : "Ohne Klub, verlangt"}</span>
                <b>{c(preis)}</b>
              </p>
              <p className="dpre-rang">
                <span>Euer Rang {gameState.disciplines.find((d) => d.id === bester.disziplinId)?.name ?? bester.disziplinId}</span>
                <b>
                  {bester.vorher}. → <em>{bester.nachherBest === bester.nachherSchlecht ? `${bester.nachherBest}.` : `${bester.nachherBest}. bis ${bester.nachherSchlecht}.`}</em>
                </b>
              </p>
              <small>
                {anzahl === 1 ? "hebt eine Disziplin" : `hebt ${anzahl} Disziplinen`} · Marktwert {mwSpanneText(item.marketValue, item.marktwertSpanne)}
              </small>
              <button type="button" className="dwo-haupt" onClick={() => aktionen.kaufAngebot(item.playerId)}>
                Angebot machen
              </button>
              <small className="dpre-gehalt">
                {item.salary != null ? (
                  <>
                    Will <b>{gehaltSpanneText(item.salary, item.gehaltSpanne)} C</b> Gehalt je Saison
                  </>
                ) : null}
                {handgeld > 0 ? ` · ${c(handgeld)} Handgeld` : null}
                {preis + handgeld > 0 ? ` · Kasse danach ${c(kasse - preis - handgeld)}` : null}
              </small>
            </article>
          ))}
        </div>
      ) : (
        <p className="dpre-fertig">
          {feed.busy || gehaltOffen
            ? "Ich sehe mich um …"
            : feed.fehler
              ? "Die Liste lädt gerade nicht."
              : platz <= 0
                ? "Der Kader ist voll. Erst muss jemand gehen."
                : "Gerade stärkt uns niemand, den wir bezahlen könnten."}
        </p>
      )}
      <div className="dpre-mehr">
        <button type="button" className="dwo-kn" onClick={() => oeffne.ansicht("marketV2")}>
          Ganzer Markt
        </button>
        <button type="button" className="dwo-kn" onClick={() => oeffne.ansicht("merkliste")}>
          Meine Merkliste
        </button>
        <button type="button" className="dwo-kn" onClick={() => oeffne.ansicht("teams")}>
          Eigenen Spieler anbieten
        </button>
        <small>nur wenn du stöbern willst</small>
      </div>
    </section>
  );

  return (
    <>
    <WochenSeite
      kontext={props}
      aufgaben={aufgaben}
      leerText={zuHaben ? zuHabenWochenSatz(zh.eintraege.filter((e) => !e.wahl.weg && !e.angebot).length) : null}
      fertigHinweis={saison1 ? "dann beginnt Woche 3" : runde != null && runde < 3 ? "dann sind die anderen Klubs dran" : "dann kaufen die anderen Klubs ein"}
      warteText={runde != null && runde < 3 ? "Die anderen Klubs sind dran …" : undefined}
      beschaeftigt={fertig.laeuft}
      spalteOben={
        runde == null ? undefined : (
          <ol className="dpre-runden" data-testid="preseason-runden">
            {MARKT_RUNDEN_NAMEN.map((name, i) => (
              <li key={name} className={i + 1 === runde ? "is-jetzt" : i + 1 < runde ? "is-durch" : undefined} aria-current={i + 1 === runde ? "step" : undefined}>
                <b>{name}</b>
                <small>{MARKT_RUNDEN_UNTER[i]}</small>
              </li>
            ))}
          </ol>
        )
      }
      nichtsTun={{ bild: assistentinPortrait(gameState), satz: nichtsTunSatz }}
      kiKnopf={kiFuehrt ? null : {
        label: "Die KI soll das machen",
        onClick: () => void kiUebernimmt(),
        gesperrt: laeuft || fertig.laeuft,
        satz: kiAntwortet
          ? "Sie beantwortet die Angebote an dich wie ein anderer Klub (annehmen, mehr fordern oder absagen) und macht weiter. Kaufen, Gespräche und Bestätigungen bleiben bei dir."
          : "Macht nur weiter. Offene Angebote bleiben liegen.",
      }}
      spaltenRaster={zuHaben ? "minmax(0, 1fr) minmax(0, 2.2fr)" : "minmax(0, 1fr) minmax(0, 2.1fr)"}
      spalte={
        <section className="dpre-kader">
          {runde != null ? (
            <dl className="dpre-geld">
              <div>
                <dt>Zum Einkaufen</dt>
                <dd>{c(frei)}</dd>
              </div>
              {gehaltFrei != null ? (
                <div>
                  <dt>Gehalt frei</dt>
                  <dd>{c(gehaltFrei)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
          <h3>Dein Kader</h3>
          <div className="dpre-balken" aria-hidden="true">
            {Array.from({ length: kader.normalMax }, (_, i) => (
              <i key={i} data-voll={i < kader.groesse + zugaenge ? "" : undefined} />
            ))}
            {kader.plaetze > 0 ? <span /> : null}
            {Array.from({ length: kader.plaetze }, (_, i) => (
              <i key={`jung-${i}`} className="is-jung" data-voll={i < kader.belegtIds.length ? "" : undefined} />
            ))}
          </div>
          <small>
            <span title={zugaenge > 0 ? `${kader.groesse} im Kader, dazu ${zugaenge} zugesagt` : undefined}>{kader.groesse + zugaenge}</span> Spieler von {kader.normalMax}
            {kader.plaetze > 0 ? ` + ${kader.plaetze}` : ""} Plätzen
            {kader.plaetze > 0 ? <small>Die {kader.plaetze} extra nur für Spieler bis {ENTWICKLUNGS_ALTER_MAX}.</small> : null}
          </small>
        </section>
      }
    >
      {zuHaben ? (
        <>
          {stapel(
            <>
              <ZuHabenListe props={props} stand={zh} />
              {feedGross ? null : bewegungenKasten("spalte")}
            </>,
          )}
          {stapel(
            <>
              {zh.offen ? (
                <ZuHabenKarte key={zh.offen.item.playerId} props={props} stand={zh} eintrag={zh.offen} onGespraech={gespraech} zurueck={angeboteSpieler ? `Zurück zu ${angeboteSpieler.name}` : "Zurück"} />
              ) : (
                angebotKasten
              )}
              {feedGross ? bewegungenKasten("gross") : null}
              {eigene(3)}
            </>,
          )}
        </>
      ) : (
        <>
          {stapel(
            <>
              {angebotKasten}
              {feedLinks ? bewegungenKasten("spalte") : null}
              {eigene(2)}
            </>,
          )}
          {stapel(
            <>
              {kandidatenKasten}
              {feedGross ? bewegungenKasten("gross") : feedLinks ? null : bewegungenKasten("breit")}
            </>,
          )}
        </>
      )}
    </WochenSeite>
    {spielerTisch && props.verhandlung ? (
      <KlubVerhandlung
        hostProps={props.verhandlung.profilHost}
        playerId={spielerTisch}
        weg={props.verhandlung.weg}
        onZu={() => {
          setSpielerTisch(null);
          void nachGebot();
        }}
      />
    ) : null}
    </>
  );
}
