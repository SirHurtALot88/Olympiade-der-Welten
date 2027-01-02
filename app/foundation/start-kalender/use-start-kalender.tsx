"use client";

/**
 * Die Startseite mit Kalender (P8) an die App-Schale angeschlossen: Sicht („Start“ / „Deine Woche“), die drei Karten samt Merker,
 * und was die eine Kopfzeile (Titel, Woche, „Weiter“) solange zeigt. Ohne Saisonkalender oder auf fremden Teams: `null`.
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import type { AnsageAnzeige } from "@/app/foundation/start-kalender/Ansage";
import { AssistentinKarte } from "@/app/foundation/assistentin/AssistentinKarte";
import { ErzaehlMir } from "@/app/foundation/assistentin/ErzaehlMir";
import { bucheAntwort, type AntwortWege } from "@/app/foundation/inbox-v2/PostfachModern";
import { baueKartenInhalt, type KartenAktion, type KartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import StartKalender, { type StartSicht } from "@/app/foundation/start-kalender/StartKalender";
import DeinTeam from "@/app/foundation/start-kalender/DeinTeam";
import TrainingKasten from "@/app/foundation/start-kalender/TrainingKasten";
import PostZeitung from "@/app/foundation/start-kalender/PostZeitung";
import { gelesenIdsFuer, inboxBesitzerFuerTeam, istMeldungUngelesen } from "@/lib/foundation/inbox-gelesen";
import { istRoterBrief } from "@/lib/foundation/inbox-rot";
import { baueStartLeiste } from "@/app/foundation/start-kalender/start-leiste-inhalt";
import type { WasAnstehtEintrag, WasAnstehtZiel } from "@/lib/foundation/was-ansteht";
import { holeStartSicht, hoereAufStartSicht } from "@/lib/foundation/start-sicht-anfrage";
import {
  ansageEintraege,
  ansageOffen,
  ansageTeilAktiv,
  ansageVon,
  ansageVorschlaege,
  type AnsageWahl,
} from "@/lib/ansage/ansage";
import { herausforderungKarte } from "@/lib/herausforderung/anzeige";
import { ansageSchlagzeile } from "@/lib/ansage/ansage-texte";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { assistentinLage } from "@/lib/assistent/assistent-stand";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { dreiKartenFuer } from "@/lib/foundation/drei-karten";
import { oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { baueGegnerVorschau } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { kartenMerkerVon } from "@/lib/foundation/start-kalender/merker";
import { WOCHEN_PHASE_NAME } from "@/lib/foundation/saison-woche/wochen-modell";
import { baueStartKalender } from "@/lib/foundation/start-kalender/modell";
import type { StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { StartseiteNeu } from "@/lib/foundation/startseite-neu";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { SEITEN_STAND_PRAEFIX } from "@/lib/foundation/seiten-stand";
import { formAusVerlauf, type SaisonVerlauf } from "@/lib/season/saisonstand-modern-logik";

export type StartKalenderEingabe = {
  /** Die Startseite ist offen und zeigt ein eigenes Team. Ob es einen Kalender gibt, prüft der Hook selbst. */
  offen: boolean;
  /** „Was ansteht“: die Einträge der Zeile ganz oben und ihr Sprung. */
  wasAnsteht: readonly WasAnstehtEintrag[];
  onZiel: (ziel: WasAnstehtZiel) => void;
  gameState: GameState;
  teamId: string | null;
  saveId: string;
  roomContext: unknown;
  schreibgeschuetzt: boolean;
  startseite: (StartseiteDaten & { neu: StartseiteNeu }) | null;
  verlauf: SaisonVerlauf | null;
  items: GameInboxItem[];
  /** „Weiter“ ohne die liegengelassenen Meldungen (`weiterImKalender` aus dem Scope). */
  weiter: { globalNextDisabled: boolean; globalNextLabel: string; globalNextTitle: string; globalNextStatusClass: string; pflicht: boolean; ausloesen: () => void };
  speichereMerker: (teamId: string, merker: NonNullable<ReturnType<typeof dreiKartenFuer>>["merker"]) => void;
  /** Ansage vor dem Spieltag; die Rückgabe ist eine Meldung, wenn der Server ablehnt. */
  speichereAnsage: (teamId: string, wahl: AnsageWahl | null) => Promise<string | null>;
  /** „Rücken stärken“ / „Bremsen“; die Rückgabe ist eine Meldung, wenn der Server ablehnt. */
  speichereHerausforderung: (teamId: string, antwort: "staerken" | "bremsen" | null) => Promise<string | null>;
  wege: AntwortWege & {
    onEreignisAntwort: (eintragId: string, optionId: string) => Promise<{ ok: boolean }>;
    onGelesen: (teamId: string, itemIds: string[]) => void;
    onPostfach: (item: GameInboxItem) => void;
  };
  onAnsicht: (ansicht: "lineup" | "ausruestung" | "seasonV2" | "finances" | "marketV2" | "teams" | "trainingCompact" | "inboxV2" | "zeitung") => void;
  onSponsor: () => void;
  onSpieler: (playerId: string) => void;
  onTeam: (teamId: string) => void;
  onNeuLaden: () => Promise<unknown>;
};

export type StartKalenderAnschluss = {
  seite: ReactNode;
  breadcrumb: { group: string; view: string };
  saisonKopf: { klein: string; gross: string; striche: string[] };
  /** `null`: die Schale zeigt ihren eigenen Weiter-Knopf (etwas Dringendes wartet). */
  /** `zuKarten`: der Knopf führt nur zu den Karten; er hält nichts auf und springt nicht an den Ablauf vorbei. */
  takt: { label: string; title: string; statusClass: string; onClick: () => void; gesperrt?: boolean; zuKarten?: boolean } | null;
};

export function useStartKalender(eingabe: StartKalenderEingabe): StartKalenderAnschluss | null {
  const { gameState, teamId, items, speichereMerker } = eingabe;
  const kalender = useMemo(() => (eingabe.offen && teamId ? kalenderFuer(gameState) : null), [eingabe.offen, gameState, teamId]);
  const [gewaehlt, setGewaehlt] = useState<{ woche: number; sicht: StartSicht }>({ woche: 0, sicht: "start" });
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const woche = kalender?.aktuell.nr ?? 0;
  // Eine neue Woche beginnt wieder auf der Startsicht.
  const sicht: StartSicht = gewaehlt.woche === woche ? gewaehlt.sicht : "start";
  const setSicht = (naechste: StartSicht) => setGewaehlt({ woche, sicht: naechste });
  // „Grenzen einstellen“ in der Assistentin (andere Seiten) öffnet gleich „Deine Woche“.
  useEffect(() => {
    if (!woche) return undefined;
    const zeige = () => {
      setGewaehlt({ woche, sicht: "woche" });
      // Die Grenzen gleich aufgeklappt zeigen; die Karte steht erst, wenn die Sicht geladen ist, darum mehrere Versuche.
      let versuche = 0;
      const takt = window.setInterval(() => {
        const grenzen = document.querySelector<HTMLDetailsElement>('details[data-testid="assistentin-grenzen"]');
        if (grenzen) grenzen.open = true;
        if (grenzen || ++versuche > 40) window.clearInterval(takt);
      }, 150);
    };
    if (holeStartSicht()) zeige();
    return hoereAufStartSicht(zeige);
  }, [woche]);

  const merker = teamId ? kartenMerkerVon(gameState, teamId) : null;
  const auswahl = useMemo(
    () => (kalender && teamId ? dreiKartenFuer({ gameState, teamId, items, merker }) : null),
    [kalender, gameState, teamId, items, merker],
  );

  const neuerMerker = auswahl?.merker ?? null;
  const merkerText = neuerMerker && (Object.keys(neuerMerker.vergeben).length > 0 || neuerMerker.gezeigt) ? JSON.stringify(neuerMerker) : null;
  useEffect(() => {
    if (!teamId || !merkerText || eingabe.schreibgeschuetzt || merkerText === JSON.stringify(merker)) return;
    speichereMerker(teamId, JSON.parse(merkerText));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur wenn sich die Auswahl aendert
  }, [merkerText, teamId]);

  const startseite = eingabe.startseite;
  const modell = useMemo(
    () =>
      kalender && teamId
        ? baueStartKalender({
            gameState,
            teamId,
            kalender,
            verlauf: eingabe.verlauf,
            teamFuer: (id) => {
              const team = gameState.teams.find((t) => t.teamId === id);
              if (!team) return { name: id, logoUrl: null, logoInitials: "?" };
              const logo = getTeamLogoModel(team);
              return { name: team.name, logoUrl: logo.src, logoInitials: logo.initials };
            },
          })
        : null,
    [kalender, gameState, teamId, eingabe.verlauf],
  );

  // Gegnervorschau (27.12.) zum nächsten Spiel.
  const naechstes = startseite?.naechster ?? null;
  const verlauf = eingabe.verlauf;
  const vorschau = useMemo(() => {
    if (!kalender || !teamId || !naechstes?.matchdayId) return null;
    const v = baueGegnerVorschau({ gameState, teamId, matchdayId: naechstes.matchdayId, karten: naechstes.karten });
    const form = (id: string) => formAusVerlauf(verlauf?.byTeamId[id], 3).map((f) => f.punkte);
    return v ? { ...v, zuletzt: form(v.gegnerTeamId), eigeneForm: form(teamId) } : null;
  }, [kalender, gameState, teamId, naechstes, verlauf]);
  // „Die Saison läuft“: seit dem letzten Besuch ist eine Woche vergangen. Nur im Browser gemerkt, reine Anzeige.
  const [lauf, setLauf] = useState<{ schluessel: string; von: number } | null>(null);
  const laufSchluessel = kalender && teamId ? `oly:saisonlauf:${eingabe.saveId}:${teamId}:${gameState.season.id}` : null;
  useEffect(() => {
    if (!laufSchluessel || !woche) return;
    let vorher = 0;
    try {
      vorher = Number(window.localStorage.getItem(laufSchluessel)) || 0;
      window.localStorage.setItem(laufSchluessel, String(woche));
    } catch {
      return;
    }
    if (vorher > 0 && vorher < woche && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setLauf({ schluessel: laufSchluessel, von: vorher }));
    }
  }, [laufSchluessel, woche]);
  const beendeLauf = useCallback(() => setLauf(null), []);

  if (!kalender || !teamId || !auswahl || !modell) return null;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;

  const spieltag = kalender.aktuell.spieltag;
  const belegt = new Set<string>();
  const karten = auswahl.karten
    .map((karte) => {
      const inhalt = baueKartenInhalt({ gameState, teamId, karte, items, belegt });
      if (inhalt?.bild.src) belegt.add(inhalt.bild.src);
      if (inhalt) inhalt.rot = inhalt.karte.itemIds.some((id) => items.find((item) => item.itemId === id)?.targetParams.rot === true);
      return inhalt;
    })
    .filter((k): k is KartenInhalt => k != null);
  const erledigtePlaetze = Object.keys(auswahl.merker.vergeben).length - karten.length;

  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const lage = assistentinLage(gameState, teamId, { spieler: spielerName, gebaeude: (id) => FACILITY_CATALOG_BY_ID[id as FacilityId]?.label ?? id });
  const logo = getTeamLogoModel(team);
  const gesperrt = eingabe.schreibgeschuetzt || beschaeftigt;

  /** „Für später aufheben“ und „Verstanden“: der Platz bleibt diese Woche leer, die Sache liegt im Postfach bzw. auf ihrer Seite. */
  const legeWeg = (inhalt: KartenInhalt) =>
    speichereMerker(teamId, { ...auswahl.merker, vergeben: { ...auswahl.merker.vergeben, [inhalt.karte.bereich]: "-" } });

  async function aktion(wahl: KartenAktion, inhalt: KartenInhalt) {
    setMeldung(null);
    if (wahl.art === "postfach") return eingabe.wege.onPostfach(wahl.item);
    if (wahl.art === "truhe") return eingabe.onAnsicht("ausruestung");
    if (wahl.art === "aufheben") return legeWeg(inhalt);
    if (gesperrt) return;
    if (wahl.art === "tisch") return oeffneAngebotsTisch({ angebotId: wahl.angebotId });
    setBeschaeftigt(true);
    try {
      if (wahl.art === "ereignis") {
        const ergebnis = await eingabe.wege.onEreignisAntwort(wahl.eintragId, wahl.optionId);
        if (!ergebnis.ok) setMeldung("Das hat nicht geklappt. Im Postfach steht der Brief noch.");
        return;
      }
      const gebucht = bucheAntwort(wahl.item, wahl.antwort, teamId!, eingabe.wege);
      const ergebnis = await gebucht?.buchung;
      if (ergebnis && !ergebnis.ok) setMeldung("Das hat nicht geklappt. Im Postfach steht die Meldung noch.");
      else if (ergebnis && gebucht?.marke) eingabe.wege.onGelesen(gebucht.marke.teamId, [gebucht.marke.id]);
    } finally {
      setBeschaeftigt(false);
    }
  }

  const matchdayId = kalender.aktuell.art === "spieltag" ? kalender.aktuell.matchdayId : null;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const herausforderung = matchdayId && teamId ? herausforderungKarte(gameState, teamId, matchdayId) : null;
  const ansage: AnsageAnzeige | null = matchdayId && ansageTeilAktiv(gameState, matchdayId) ? baueAnsage(matchdayId) : null;

  function baueAnsage(spieltagId: string): AnsageAnzeige {
    const meine = teamId!;
    const vorschlaege = ansageVorschlaege(gameState, meine, spieltagId, eingabe.saveId).map((v) => {
      const player = v.playerId ? gameState.players.find((p) => p.id === v.playerId) : null;
      return { ...v, bild: player ? (getPlayerPortraitMediaModel(player).src ?? null) : null };
    });
    const eintrag = ansageVon(gameState, meine, spieltagId);
    const gewaehlt = !eintrag || (eintrag.art === "nichts" && eintrag.zu) ? null : eintrag.art === "nichts" ? "nichts" : `${eintrag.art}:${eintrag.disciplineId ?? eintrag.playerId}`;
    return {
      vorschlaege,
      gewaehlt,
      offen: ansageOffen(gameState, meine, spieltagId) && !gesperrt,
      mitFans: arenaAktiv(gameState),
      gegner: gegnerZeile(spieltagId),
      letzte: letzteAnsage(spieltagId),
      onWahl: (schluessel) => void waehle(schluessel, vorschlaege),
    };
  }

  /** Nur KI-Ansagen des Spielgegners, eine Zeile. */
  function gegnerZeile(spieltagId: string): string | null {
    const paarung = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === spieltagId && (f.homeTeamId === teamId || f.awayTeamId === teamId));
    const gegnerId = paarung ? (paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId) : null;
    if (!gegnerId || !istReinerKiKlub(gameState, gegnerId)) return null;
    const e = ansageVon(gameState, gegnerId, spieltagId);
    if (!e || e.art === "nichts") return null;
    const was =
      e.art === "spieler"
        ? `„${spielerNameVon(e.playerId!)} ist heute unser Bester“`
        : `„Heute holen wir ${gameState.disciplines.find((d) => d.id === e.disciplineId)?.name ?? e.disciplineId}“`;
    return `${teamName(gegnerId)} sagen an: ${was}`;
  }

  function spielerNameVon(id: string) {
    return gameState.players.find((p) => p.id === id)?.name ?? id;
  }

  function letzteAnsage(spieltagId: string): AnsageAnzeige["letzte"] {
    const reihe = gameState.season.matchdayIds;
    const davor = reihe[reihe.indexOf(spieltagId) - 1];
    const e = davor ? ansageEintraege(gameState).find((x) => x.teamId === teamId && x.matchdayId === davor) : null;
    if (!e || e.art === "nichts" || !e.ergebnis || e.ergebnis === "ohne") return null;
    const was = e.art === "spieler" ? spielerNameVon(e.playerId!) : (gameState.disciplines.find((d) => d.id === e.disciplineId)?.name ?? e.disciplineId!);
    const zeile = ansageSchlagzeile({ art: e.art, geklappt: e.ergebnis === "geklappt", wer: teamName(teamId!), was, wurf: reihe.indexOf(davor) });
    return { spieltag: reihe.indexOf(davor) + 1, geklappt: e.ergebnis === "geklappt", ...zeile, fans: e.fans ?? 0, team: e.team ?? 0 };
  }

  async function waehle(schluessel: string, vorschlaege: AnsageAnzeige["vorschlaege"]) {
    setMeldung(null);
    const v = vorschlaege.find((x) => x.schluessel === schluessel);
    const wahl: AnsageWahl =
      v?.art === "disziplin"
        ? { art: "disziplin", disciplineId: v.disciplineId!, mut: v.mut }
        : v?.art === "spieler"
          ? { art: "spieler", playerId: v.playerId!, mut: v.mut }
          : { art: "nichts" };
    const fehler = await eingabe.speichereAnsage(teamId!, wahl);
    if (fehler) setMeldung(fehler);
  }

  // Minuskarten: stumm erst ab der Rückrunde, auffällig sobald heute eine liegen muss (nach der Saison wird liegen gebliebenes abgezogen).
  const blockJetzt = modell?.zellen.find((z) => z.nr === modell.aktuellNr)?.block;
  const minusHinweis = startseite?.neu.minusHinweis ?? null;
  const minusDringend = startseite?.neu.minusDringend ?? false;
  const minusWarnung =
    minusHinweis && (minusDringend || blockJetzt === "rueckrunde" || blockJetzt === "postseason")
      ? { satz: minusHinweis, dringend: minusDringend }
      : null;

  const spielerBild = (id: string) => {
    const player = gameState.players.find((p) => p.id === id);
    const bild = player ? getPlayerPortraitMediaModel(player) : null;
    return { src: bild?.src ?? null, kuerzel: bild?.initials ?? "?" };
  };
  const leiste = baueStartLeiste({
    karten,
    // Offene Post steht unten im Kasten „Post“; oben nur, wenn ein roter Brief dabei ist.
    wasAnsteht: eingabe.wasAnsteht.filter((e) => e.id !== "post" || e.rot),
    spielerBild,
    onKarte: () => setSicht("woche"),
    onZiel: eingabe.onZiel,
    onMehr: () => eingabe.onAnsicht("inboxV2"),
  });
  // Die neuesten offenen Briefe, ohne die, die schon oben in der Zeile stehen: Ungelesene zuerst.
  const obenIds = new Set([...karten.flatMap((k) => k.karte.itemIds), ...eingabe.wasAnsteht.filter((e) => e.id !== "post" || e.rot).flatMap((e) => e.itemIds ?? [])]);
  const gelesen = gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, teamId));
  const ungelesen = new Set(items.filter((i) => istMeldungUngelesen(i, gelesen)).map((i) => i.itemId));
  const briefe = items
    .filter((i) => i.status === "open" && (!i.teamId || i.teamId === teamId) && !obenIds.has(i.itemId))
    .sort((a, b) => Number(istRoterBrief(b)) - Number(istRoterBrief(a)) || Number(ungelesen.has(b.itemId)) - Number(ungelesen.has(a.itemId)) || b.createdAt.localeCompare(a.createdAt));

  const seite = (
    <StartKalender
      leiste={leiste}
      post={
        <PostZeitung
          briefe={briefe}
          ungelesen={ungelesen}
          saveId={eingabe.saveId}
          stand={`${gameState.season.id}|${gameState.matchdayState?.matchdayId ?? ""}|${gameState.matchdayState?.status ?? ""}`}
          onBrief={eingabe.wege.onPostfach}
          onPostfach={() => eingabe.onAnsicht("inboxV2")}
          onZeitung={() => eingabe.onAnsicht("zeitung")}
        />
      }
      deinTeam={<DeinTeam gameState={gameState} teamId={teamId} spielerBild={spielerBild} onSpieler={eingabe.onSpieler} onOeffnen={() => eingabe.onAnsicht("teams")} />}
      training={<TrainingKasten gameState={gameState} teamId={teamId} spielerBild={spielerBild} onSpieler={eingabe.onSpieler} onOeffnen={() => eingabe.onAnsicht("trainingCompact")} />}
      sicht={sicht}
      onSicht={setSicht}
      modell={modell}
      eigenesTeam={{ name: team.name, logoUrl: logo.src, logoInitials: logo.initials }}
      naechstes={naechstes}
      vorschau={vorschau}
      onAufstellen={(seite) => {
        eingabe.onAnsicht("lineup");
        // Die Einsatzliste liest ihre Seite aus dem Verlaufseintrag (`useSeitenStand`), der gerade angelegt wurde.
        window.history.replaceState({ ...(window.history.state ?? {}), [`${SEITEN_STAND_PRAEFIX}taktik:seite`]: seite }, "");
      }}
      letztes={startseite?.letzterSpieltag ? { ...startseite.letzterSpieltag, spieler: startseite.spielerDesTages } : null}
      aufstellung={startseite?.neu.aufstellung ?? {}}
      geld={startseite?.neu ?? null}
      onKasse={() => eingabe.onAnsicht("finances")}
      onSponsor={eingabe.onSponsor}
      ligaName={startseite?.ligaName ?? ""}
      tabelle={startseite?.zeilen ?? []}
      minusWarnung={minusWarnung}
      karten={karten}
      erledigtePlaetze={erledigtePlaetze}
      spielerBild={spielerBild}
      teamKuerzel={(id) => gameState.teams.find((t) => t.teamId === id)?.shortCode ?? id}
      assistentin={lage ? { ruhen: lage.ruhen } : null}
      assistentinKarte={
        lage ? (
          <AssistentinKarte
            key={teamId}
            gameState={gameState}
            team={team}
            saveId={eingabe.saveId}
            roomContext={eingabe.roomContext}
            gesperrt={eingabe.schreibgeschuetzt}
            onGespeichert={eingabe.onNeuLaden}
            onFehler={setMeldung}
            onMarkt={() => eingabe.onAnsicht("marketV2")}
            fuss={
              <ErzaehlMir
                key={teamId}
                gameState={gameState}
                teamId={team.teamId}
                saveId={eingabe.saveId}
                roomContext={eingabe.roomContext}
                onSpieler={eingabe.onSpieler}
                onTeam={eingabe.onTeam}
              />
            }
          />
        ) : null
      }
      ansage={ansage}
      herausforderung={
        herausforderung
          ? { karte: herausforderung, onAntwort: (antwort) => void eingabe.speichereHerausforderung(teamId!, antwort).then((m) => (m ? setMeldung(m) : undefined)) }
          : null
      }
      laufVon={lauf && lauf.schluessel === laufSchluessel ? lauf.von : null}
      onLaufEnde={beendeLauf}
      meldung={meldung}
      gesperrt={gesperrt}
      onAktion={(wahl, inhalt) => void aktion(wahl, inhalt)}
      onAnsicht={eingabe.onAnsicht}
      onSpieler={eingabe.onSpieler}
      onTeam={eingabe.onTeam}
    />
  );

  const wocheArt = kalender.aktuell.art;
  const wochenName = wocheArt === "spieltag" ? `Spieltag ${spieltag}` : `${WOCHEN_PHASE_NAME[wocheArt]}, Woche ${kalender.aktuell.imBlock}`;
  const saisonNr = Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1);
  const { weiter } = eingabe;
  return {
    seite,
    breadcrumb: sicht === "woche" ? { group: `Vor ${wochenName}`, view: "Deine Woche" } : { group: wocheArt === "spieltag" ? `Woche von ${wochenName}` : wochenName, view: "Start" },
    saisonKopf: {
      klein: `Saison ${saisonNr} · ${wochenName}`,
      gross: `Woche ${woche} / ${kalender.wochen.length}`,
      striche: kalender.wochen.map((w) => `${w.art !== "spieltag" ? "is-pause " : ""}${w.nr < woche ? "is-gespielt" : w.nr === woche ? "is-jetzt" : ""}`),
    },
    takt: weiter.pflicht
      ? null
      : sicht === "start" && karten.length > 0
        ? { label: karten.length === 1 ? "1 Karte" : `${karten.length} Karten`, title: "Springt zum nächsten Ereignis", statusClass: "is-ready", onClick: () => setSicht("woche"), zuKarten: true }
        : sicht === "start" && ansage && ansage.offen && !ansage.gewaehlt
          ? { label: "Ansage", title: "Freiwillig: sag an, was heute passiert", statusClass: "is-ready", onClick: () => setSicht("woche"), zuKarten: true }
          : {
            label: weiter.globalNextLabel,
            title: weiter.globalNextTitle,
            statusClass: weiter.globalNextStatusClass,
            onClick: weiter.ausloesen,
            gesperrt: weiter.globalNextDisabled,
          },
  };
}
