import { afterEach, describe, expect, it, vi } from "vitest";

import { mittelAttribute } from "@/lib/alter/attribut-streckung";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { attributSkalaAktivFuer } from "@/lib/resolve/attribut-skala";
import { mittelDerZwoelfAttribute, staerkeAnkerFuer, staerkeAufSkala, stempleStaerkeAnker } from "@/lib/resolve/staerke-anker";
import { gebaeudeArtenAktivFuer } from "@/lib/resolve/gebaeude-arten";
import { gebaeudeUeberschussAktivFuer } from "@/lib/resolve/gebaeude-ueberschuss";
import { kaufHaltbarAktivFuer } from "@/lib/resolve/kauf-haltbar";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";
import { auslandDirektkaufAktivFuer } from "@/lib/resolve/ausland-direktkauf";
import { sponsorOhneRangAktivFuer } from "@/lib/resolve/sponsor-ohne-rang";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { vorstandReglerAktivFuer } from "@/lib/resolve/vorstand-regler";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { vertragsendeOhneGeldAktivFuer } from "@/lib/resolve/vertragsende-ohne-geld";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { tvGeldSpieltagAktivFuer } from "@/lib/resolve/tv-geld-spieltag";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { handgeldAufschlagAktivFuer } from "@/lib/resolve/handgeld-aufschlag";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import { auslandsVerletzungenWirksam } from "@/lib/resolve/auslands-verletzungen";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";
import { transferGeldSofortAktivFuer } from "@/lib/resolve/transfer-geld-sofort";
import { verhandlungGeduldAktivFuer } from "@/lib/resolve/verhandlung-geduld";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { einsatzBoniAktivFuer } from "@/lib/resolve/einsatz-boni";
import { kiKaeuferAktivFuer } from "@/lib/resolve/ki-kaeufer";

import {
  buildNewGameStateFromBaseline,
  previewNewGameSetup,
} from "@/lib/game/new-game-setup-service";
import { resolveFoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { buildInitialLeagueAssignment, isLeagueSplitActive, type LeagueTier } from "@/lib/season/league-split";
import { isFatigueActiveRecoveryEnabled } from "@/lib/fatigue/fatigue-injury-service";
import { formatGameFlowBlocker } from "@/lib/foundation/game-flow-blocker-labels";

// Prüft u. a. die DB-Attribute im neuen Spiel: ohne die gleichmäßige Verteilung (die hat tests/attribut-verteilung.test.ts).
process.env.OLY_ATTRIBUT_VERTEILUNG = "alt";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("new-game-setup-service", () => {
  it("creates a Solo 1 preview with one Chris team and AI rest", () => {
    const preview = previewNewGameSetup({ presetId: "solo_1", now: "2026-06-13T10:00:00.000Z" });

    expect(preview.blockers).toEqual([]);
    expect(preview.counts.chris).toBe(1);
    expect(preview.counts.franky).toBe(0);
    expect(preview.counts.ai).toBe(31);
    expect(preview.chrisTeamIds).toEqual(["M-M"]);
    expect(preview.room.enabled).toBe(false);
  }, 120_000);

  it("creates a Solo 4 preview with four local human teams", () => {
    const { gameState, preview } = buildNewGameStateFromBaseline({ presetId: "solo_4", now: "2026-06-13T10:00:00.000Z" });

    expect(preview.counts.chris).toBe(4);
    expect(preview.chrisTeamIds).toEqual(["P-S", "D-P", "M-M", "V-W"]);
    expect(preview.frankyTeamIds).toEqual([]);
    expect(gameState.scenarioMeta?.saveMode).toBe("solo_4");
    expect(gameState.scenarioMeta?.humanControlledTeamCount).toBe(4);
    expect(resolveFoundationSaveMode({ gameState })).toBe("solo_4");
  }, 120_000);

  it("creates Online 4v4 with Chris, Franky and AI ownership metadata", () => {
    const { gameState, preview } = buildNewGameStateFromBaseline({
      presetId: "online_4v4",
      now: "2026-06-13T10:00:00.000Z",
      saveId: "save-new-game-test",
    });

    expect(preview.counts).toMatchObject({ chris: 4, franky: 4, ai: 24, passive: 0, total: 32 });
    expect(preview.chrisTeamIds).toEqual(["P-S", "D-P", "M-M", "V-W"]);
    expect(preview.frankyTeamIds).toEqual(["M-S", "P-C", "C-S", "G-G"]);
    expect(gameState.scenarioMeta?.roomCode).toMatch(/^NEW-/);
    expect(gameState.scenarioMeta?.saveMode).toBe("online_4v4");
    expect(gameState.scenarioMeta?.roomParticipants?.map((participant) => participant.displayName)).toEqual(["Chris", "Franky"]);
    expect(gameState.scenarioMeta?.teamOwnership?.filter((entry) => entry.controllerType === "human")).toHaveLength(8);
    expect(gameState.seasonState.teamControlSettings?.["M-M"]?.ownerId).toBe("user_local");
    expect(gameState.seasonState.teamControlSettings?.["M-S"]?.ownerId).toBe("franky_remote_placeholder");
    expect(gameState.seasonState.teamControlSettings?.["A-A"]?.controlMode).toBe("ai");
    expect(resolveFoundationSaveMode({ gameState })).toBe("online_4v4");
  }, 120_000);

  it("uses immutable baseline state and clears mutable season history for a new game", () => {
    const { gameState, preview } = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(preview.baseline.baselineCount).toBe(preview.baseline.playerCount);
    expect(preview.baseline.resetPlayers).toBe(preview.baseline.playerCount);
    expect(gameState.players.every((player) => (player.currentXP ?? 0) === 0)).toBe(true);
    expect(gameState.players.every((player) => (player.spentXP ?? 0) === 0)).toBe(true);
    expect(gameState.players.every((player) => player.lifetimeXP == null)).toBe(true);
    expect(gameState.players.every((player) => (player.fatigue ?? 0) === 0)).toBe(true);
    const proofPlayer = gameState.players.find((player) => player.attributeSheetStats?.power != null)!;
    const proofBaseline = gameState.playerBaselines?.find((baseline) => baseline.playerId === proofPlayer.id)!;
    // ATTRIBUT-SKALA (22.12.): ein neues Spiel behaelt die echten Attribute (kein Anker, Stempel `alt`).
    expect(attributSkalaAktivFuer(gameState)).toBe(false);
    expect(gameState.seasonState.attributSkalaAnker).toBeFalsy();
    // NEUES SPIEL stempelt kauf-haltbar und abgabe-aufloesung (sonst bleiben beide Regeln im neuen Spiel auf `alt`, 21.12.).
    expect(kaufHaltbarAktivFuer(gameState)).toBe(true);
    expect(gameState.seasonState.kaderTraining?.ursprung).toBe("neu");
    expect(gameState.seasonState.handgeldNurFrei?.ursprung).toBe("neu");
    expect(gameState.seasonState.verhandlungInteressen?.ursprung).toBe("neu");
    expect(kiAngeboteAktivFuer(gameState)).toBe(true);
    expect(auslandDirektkaufAktivFuer(gameState)).toBe(true);
    // VERHANDLUNG (21.12.): auch Raten, Geduld, Spielraum, Spieler-Gespraech, Klauseln und KI-Kaeufer gelten im echten neuen Spiel (vorher stempelte nur die Anzeige).
    expect(abloeseRatenAktivFuer(gameState)).toBe(true);
    expect(transferGeldSofortAktivFuer(gameState)).toBe(true);
    expect(verhandlungGeduldAktivFuer(gameState)).toBe(true);
    expect(verhandlungSpielraumAktivFuer(gameState)).toBe(true);
    expect(verhandlungSpielerAktivFuer(gameState)).toBe(true);
    expect(verhandlungKlauselnAktivFuer(gameState)).toBe(true);
    expect(einsatzBoniAktivFuer(gameState)).toBe(true);
    expect(kiKaeuferAktivFuer(gameState)).toBe(true);
    expect(gebaeudeUeberschussAktivFuer(gameState)).toBe(true);
    expect(gebaeudeArtenAktivFuer(gameState)).toBe(true);
    expect(abgabeAufloesungAktivFuer(gameState)).toBe(true);
    expect(vkWegAktivFuer(gameState)).toBe(true);
    expect(sponsorOhneRangAktivFuer(gameState)).toBe(true);
    expect(vorstandReglerAktivFuer(gameState)).toBe(true);
    expect(vertragsendeOhneGeldAktivFuer(gameState)).toBe(true);
    expect(vorvertragAktivFuer(gameState)).toBe(true);
    expect(tvGeldSpieltagAktivFuer(gameState)).toBe(true);
    expect(kaderSicherungAktivFuer(gameState)).toBe(true);
    expect(abgangsRegelnAktivFuer(gameState)).toBe(true);
    expect(ereignisseAktivFuer(gameState)).toBe(true);
    expect(handgeldAufschlagAktivFuer(gameState)).toBe(true);
    expect(verletzungsQuoteWirksam(gameState)).toBe("neu");
    expect(auslandsVerletzungenWirksam(gameState)).toBe("neu");
    expect(mittelDerZwoelfAttribute(proofPlayer)).toBeCloseTo(mittelAttribute(proofBaseline.attributes as never) as number, 6);
    // Werte aus der Datenbank: bester Schnitt 75, Tyrael 72,2. Nur die ANGEZEIGTE Staerke ist auf 1 bis 100 gestreckt (Bester 98).
    const schnitte = gameState.players.map((player) => mittelDerZwoelfAttribute(player)).filter((wert): wert is number => wert != null);
    const bester = Math.max(...schnitte);
    expect(bester).toBeCloseTo(75, 1);
    const tyrael = gameState.players.find((player) => player.name === "Tyrael")!;
    expect(mittelDerZwoelfAttribute(tyrael)).toBeCloseTo(72.17, 1);
    const anzeige = staerkeAnkerFuer(stempleStaerkeAnker(gameState))!;
    expect(anzeige.knoten).toBeDefined();
    expect(staerkeAufSkala(bester, anzeige)).toBeCloseTo(98, 6);
    expect(staerkeAufSkala(mittelDerZwoelfAttribute(tyrael)!, anzeige)).toBeGreaterThan(94);
    expect(proofPlayer.marketValue).toBe(proofBaseline.marketValue);
    expect(proofPlayer.salaryDemand).toBe(proofBaseline.salary);
    expect(gameState.transferHistory).toEqual([]);
    expect(gameState.rosters).toEqual([]);
    expect(gameState.contracts).toEqual([]);
    expect(gameState.playerProgressionEvents).toEqual([]);
    expect(gameState.seasonState.formCards).toEqual([]);
    expect(gameState.seasonState.lineupDrafts).toEqual([]);
    expect(gameState.seasonState.matchdayResults).toEqual([]);
    expect(gameState.seasonState.seasonSnapshots).toEqual([]);
  }, 120_000);

  it("sets Season 1 setup and GLOBAL start ranks for a Manager Mode game (default, no gameMode)", () => {
    const { gameState, preview } = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      now: "2026-06-13T10:00:00.000Z",
    });

    // Neue Spiele starten im offenen Spieltag 1 (Saisonstart-Setup): Kaufen/Training/
    // Sponsor bleiben über die Early-Setup-Gates erlaubt, aber Einsatzliste + Arena
    // sind freigeschaltet. `preseason_management` würde S1/MD1 in eine Sackgasse sperren
    // (phase_blocked:set_lineup), da es aus dieser Phase für ein neues Spiel keinen Ausweg gibt.
    expect(gameState.gamePhase).toBe("season_active");
    expect(gameState.season.id).toBe("season-1");
    expect(gameState.season.currentMatchday).toBe(1);
    expect(gameState.matchdayState.status).toBe("planning");
    expect(gameState.scenarioMeta?.gameMode).toBe("manager");
    // BUGFIX (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 0 Fund 1-2, Abschnitt 4 PR 1):
    // Liga-Split war nie als Standard fuer ALLE neuen Spiele gedacht, sondern nur ein optionales
    // Battle-Mode-Feature. Ohne `gameMode: "battle"` bleibt ein neues Spiel exakt im
    // Legacy-32er-Zustand: kein Liga-Split, globaler Budget-Startrang 1..32. M-M ist Budget-Rang 1,
    // R-R ist Budget-Rang 32 -- GLOBAL, nicht liga-lokal.
    expect(isLeagueSplitActive(gameState)).toBe(false);
    expect(gameState.seasonState.leagueByTeamId?.["M-M"]).toBeUndefined();
    expect(gameState.seasonState.leagueByTeamId?.["R-R"]).toBeUndefined();
    expect(Object.keys(gameState.seasonState.leagueByTeamId ?? {})).toHaveLength(0);
    expect(gameState.seasonState.standings["M-M"]?.startplatz).toBe(1);
    expect(gameState.seasonState.standings["M-M"]?.rank).toBe(1);
    expect(gameState.seasonState.standings["R-R"]?.startplatz).toBe(32);
    expect(gameState.seasonState.standings["R-R"]?.rank).toBe(32);
    expect(preview.teams.find((team) => team.teamId === "M-M")?.budget).toBe(325);
    expect(preview.teams.find((team) => team.teamId === "R-R")?.budget).toBe(170);
    // Kein liga-gesplitteter Spielplan fuer Manager Mode: der ererbte Baseline-Spielplan bleibt
    // unangetastet (der alte, saveunabhaengige Dummy-Platzhalter aus dem Seed), nicht die
    // 160-Fixture-Liga-Split-Paarung.
    expect(gameState.seasonState.schedule).not.toHaveLength(160);
    // W2 bleibt Battle-only: Manager Mode behält 10 Spieltage, jede Disziplin einmal, und KEINE
    // aktive Erholung (Chris' laufender Manager-Save darf davon nicht berührt werden).
    expect(gameState.season.matchdayIds).toHaveLength(10);
    expect(gameState.seasonState.disciplineSchedule).toHaveLength(10);
    expect(
      (gameState.seasonState.disciplineSchedule ?? []).every(
        (entry) => entry.discipline1?.occurrenceInSeason === undefined && entry.discipline2?.occurrenceInSeason === undefined,
      ),
    ).toBe(true);
    expect(isFatigueActiveRecoveryEnabled(gameState)).toBe(false);
    expect(preview.seasonSetup.matchdayCount).toBe(10);
  }, 120_000);

  it("Battle-Spiel mit Ligageld: Startbudget je Liga skaliert (Liga 1 etwa 320, Liga 2 etwa 170), Ranks wie vorher, Faktoren im Stempel", () => {
    vi.stubEnv("OLY_LIGAGELD", "neu");
    const { gameState } = buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", now: "2026-06-13T10:00:00.000Z" });
    // Chris 22.12.: ein neues Spiel hat die KI-Marktliste ab Saison 1.
    expect(gameState.seasonState.kiMarktListe?.ursprung).toBe("neu");
    const faktoren = gameState.seasonState.startbudgetStaffel?.ligageldStart;
    expect(faktoren).toBeTruthy();
    expect(faktoren!.liga1).toBeGreaterThan(1);
    expect(faktoren!.liga2).toBeLessThan(1);
    const liga = gameState.seasonState.leagueByTeamId ?? {};
    const schnitt = (tier: string) => {
      const t = gameState.teams.filter((x) => liga[x.teamId] === tier);
      return t.reduce((a, x) => a + x.budget, 0) / t.length;
    };
    expect(schnitt("liga2") / schnitt("liga1")).toBeCloseTo(170 / 320, 1);
    expect(gameState.seasonState.standings["M-M"]?.startplatz).toBe(1);
    expect(gameState.seasonState.standings["R-R"]?.startplatz).toBe(16);
    for (const team of gameState.teams) expect(team.cash).toBe(team.budget + (gameState.seasonState.startbudgetStaffel?.aufschlag[team.teamId] ?? 0));
  });

  it("sets Season 1 setup and LEAGUE-LOCAL start ranks for a Battle Mode game (gameMode: \"battle\")", () => {
    // Dieser Test prueft Rang und Budgets des alten Spiels; das Startbudget je Liga (Ligageld, Schritt 7) hat `startbudget-ligageld.test.ts` und der naechste Test.
    vi.stubEnv("OLY_LIGAGELD", "alt");
    const { gameState, preview } = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      gameMode: "battle",
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(gameState.gamePhase).toBe("season_active");
    expect(gameState.scenarioMeta?.gameMode).toBe("battle");
    // Liga-Split-Aktivierung (docs/design/liga-split-plan.md, Abschnitt 9, PR 6), jetzt hinter
    // `gameMode: "battle"` gegated (battle-mode-spielmodus-plan.md, Abschnitt 4 PR 3): die
    // Startplaetze werden liga-lokal (1..16) statt global (1..32) vergeben. M-M ist Budget-Rang 1
    // (global wie liga-lokal identisch: 1). R-R ist Budget-Rang 32 global, aber Liga-2-Rang 16
    // (32 - LEAGUE_SIZE).
    expect(isLeagueSplitActive(gameState)).toBe(true);
    expect(gameState.seasonState.leagueByTeamId?.["M-M"]).toBe("liga1");
    expect(gameState.seasonState.leagueByTeamId?.["R-R"]).toBe("liga2");
    expect(Object.keys(gameState.seasonState.leagueByTeamId ?? {})).toHaveLength(32);
    expect(gameState.seasonState.standings["M-M"]?.startplatz).toBe(1);
    expect(gameState.seasonState.standings["M-M"]?.rank).toBe(1);
    expect(gameState.seasonState.standings["R-R"]?.startplatz).toBe(16);
    expect(gameState.seasonState.standings["R-R"]?.rank).toBe(16);
    expect(preview.teams.find((team) => team.teamId === "M-M")?.budget).toBe(325);
    expect(preview.teams.find((team) => team.teamId === "R-R")?.budget).toBe(170);
    // W2 (16.10.): ein Battle-Save hat 20 Spieltage, jede Disziplin genau zweimal — einmal je
    // Saisonhälfte, die zweite Kadergröße nie gleich der ersten (Chris 06.09.).
    expect(gameState.season.matchdayIds).toHaveLength(20);
    expect(gameState.season.matchdayIds[19]).toBe("matchday-20");
    expect(gameState.seasonState.disciplineSchedule).toHaveLength(20);
    const vorkommen = new Map<string, Array<{ index: number; size: number | null | undefined; occ?: number }>>();
    for (const entry of gameState.seasonState.disciplineSchedule ?? []) {
      for (const slot of [entry.discipline1, entry.discipline2]) {
        if (!slot?.disciplineId) continue;
        vorkommen.set(slot.disciplineId, [
          ...(vorkommen.get(slot.disciplineId) ?? []),
          { index: entry.matchdayIndex, size: slot.playerCount, occ: slot.occurrenceInSeason },
        ]);
      }
    }
    expect(vorkommen.size).toBe(20);
    for (const [disciplineId, eintraege] of vorkommen) {
      expect(eintraege, disciplineId).toHaveLength(2);
      const [erstes, zweites] = [...eintraege].sort((a, b) => a.index - b.index);
      expect(erstes!.index).toBeLessThanOrEqual(10);
      expect(zweites!.index).toBeGreaterThanOrEqual(11);
      expect(erstes!.occ).toBe(1);
      expect(zweites!.occ).toBe(2);
      if (disciplineId !== "mini-dm") {
        expect(zweites!.size, disciplineId).not.toBe(erstes!.size);
      }
    }
    // ... und die aktive Erholung greift in genau dieser Saison (Fatigue-Plan Teil C).
    expect(isFatigueActiveRecoveryEnabled(gameState)).toBe(true);
    expect(preview.seasonSetup.matchdayCount).toBe(20);
    // Echter Spielplan der ersten Saison statt der Dummy-Paarung (Plan-Abschnitt 5): 2 Ligen *
    // 20 Spieltage * 8 Paarungen = 320 Fixtures (Doppel-Rundenplan), jedes Team genau 1 Fixture
    // pro Spieltag, alle Paarungen liga-intern.
    expect(gameState.seasonState.schedule).toHaveLength(320);
    const md1Fixtures = gameState.seasonState.schedule.filter(
      (fixture) => fixture.matchdayId === gameState.season.matchdayIds[0],
    );
    expect(md1Fixtures).toHaveLength(16);
    const teamsOnMd1 = md1Fixtures.flatMap((fixture) => [fixture.homeTeamId, fixture.awayTeamId]);
    expect(new Set(teamsOnMd1).size).toBe(32);
    for (const fixture of gameState.seasonState.schedule) {
      expect(gameState.seasonState.leagueByTeamId?.[fixture.homeTeamId]).toBe(
        gameState.seasonState.leagueByTeamId?.[fixture.awayTeamId],
      );
    }
  }, 120_000);

  it("seeds sponsor offers for the human team so the choose_sponsor step has real cards to show", () => {
    const { gameState } = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      now: "2026-06-13T10:00:00.000Z",
    });

    const chooseSponsorStep = gameState.seasonState.newGameFlow?.steps?.find(
      (step) => step.stepId === "choose_sponsor",
    );
    expect(chooseSponsorStep?.status).toBe("open");
    expect(getTeamSponsorContract(gameState, "M-M")).toBeNull();

    const offers = getTeamSponsorOffers(gameState, "M-M");
    // DREI Karten seit dem Gebäude-Schalter (Chris: „nur 3 Sponsoren statt 5"). Die Zahl fuenf kam
    // aus der Gebäude-Bauvorlage; ohne Gebäude unterscheiden sich die Karten nur noch in Achse,
    // Rarity, Kurvenform und Laufzeit, und drei davon sind eine Auswahl statt Fuellmaterial.
    expect(offers).toHaveLength(3);
    // Der eigentliche Befund dieses Falls ist unveraendert: es entsteht ueberhaupt ein VOLLER Slate.
    // Die Angebote entstehen hier, wo `rosters` noch
    // leer ist (der Liga-Draft läuft erst im Flow-Schritt `fill_roster`). Die Achse
    // `kaderpflege` fragte „hat dieses Team einen Kader?" und fiel deshalb für JEDES Team aus
    // dem Angebot; mit dem Saison-1-Ausschluss von `wachstum` blieben drei Achsen übrig und der
    // Deckel `min(5, 1 + Achsen)` lieferte 4 Karten. Schlimmer als die fehlende Karte war, dass
    // `chooseSponsorOfferForAiTeams` direkt danach läuft: Alle 31 KI-Teams unterschrieben aus
    // dem verkürzten Slate, und unterschriebene Angebote werden nie neu gebaut.
    //
    // Archetypen: In Saison 1 sind genau ZWEI erreichbar, nicht drei. Der Archetyp folgt der
    // Achse (`SPONSOR_AXIS_ARCHETYPE`), und `performance` hängt allein an `wachstum` — der
    // Marktwert-Achse, die in Saison 1 bewusst ausgeschlossen ist, weil ihr die Vorsaison als
    // Messbasis fehlt. Die vier verbleibenden Achsen verteilen sich auf `identity` (ausbau,
    // entwicklung) und `security` (soliditaet, kaderpflege). Die frühere Erwartung von drei
    // Archetypen war also nie erfüllbar, seit `wachstum` in Saison 1 entfällt — sie hat den
    // Kartenmangel mit verdeckt, statt ihn zu zeigen.
    const archetypen = new Set(offers.map((offer) => offer.archetype));
    expect(archetypen).toEqual(new Set(["identity", "security"]));
    expect(offers.every((offer) => offer.seasonId === gameState.season.id)).toBe(true);

    // Deterministic: rebuilding from the same baseline input yields identical offer ids, not a
    // reshuffled set — this is what makes it safe to (re)generate on load without persisting.
    const second = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      now: "2026-06-13T10:00:00.000Z",
    });
    const offersAgain = getTeamSponsorOffers(second.gameState, "M-M");
    expect(offersAgain.map((offer) => offer.offerId)).toEqual(offers.map((offer) => offer.offerId));
  }, 120_000);

  it("auto-signs AI teams' sponsors already in Season 1 while leaving the human team to choose", () => {
    const { gameState } = buildNewGameStateFromBaseline({
      presetId: "solo_1",
      now: "2026-06-13T10:00:00.000Z",
    });

    // Das menschliche Team (M-M, controlMode manual) hat weiterhin KEINEN Vertrag — es wählt selbst.
    expect(getTeamSponsorContract(gameState, "M-M")).toBeNull();

    // ALLE AI-Teams haben in S1 bereits einen unterschriebenen Sponsorvertrag (sichtbare Einnahmen +
    // Namen im Finanz-/Sponsor-Tab). Vorher waren sie alle vertragslos bis zum S1→S2-Übergang.
    const aiTeamIds = gameState.teams.map((team) => team.teamId).filter((teamId) => teamId !== "M-M");
    for (const teamId of aiTeamIds) {
      const contract = getTeamSponsorContract(gameState, teamId);
      expect(contract, `expected AI team ${teamId} to have a signed sponsor contract in S1`).not.toBeNull();
      expect(contract?.seasonId).toBe(gameState.season.id);
    }
  }, 120_000);

  /**
   * 19.11. (Chris: „bitte im battle mode auch liga 2 auswählbar machen für spieler!"): die alte
   * TASK-#155-Sperre ist aufgehoben. Ein Liga-2-Team (R-R, Budget-Rang 32) bleibt als Chris-Team
   * erhalten, wird menschlich gesteuert und bleibt in Liga 2 -- ohne Warnung, ohne Blocker.
   */
  it("laesst ein Liga-2-Team im Battle Mode als Chris-Team zu (keine Sperre mehr)", () => {
    const { gameState, preview } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["R-R"],
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(gameState.seasonState.leagueByTeamId?.["R-R"]).toBe("liga2");
    expect(preview.chrisTeamIds).toEqual(["R-R"]);
    expect(preview.blockers).toEqual([]);
    expect(preview.warnings).not.toContain("battle_mode_liga2_team_not_selectable:R-R");
    expect(preview.aiTeamIds).not.toContain("R-R");
    expect(gameState.teams.find((team) => team.teamId === "R-R")?.humanControlled).toBe(true);
  }, 120_000);

  it("behaelt Liga-1- und Liga-2-Team gemeinsam als chrisTeamIds", () => {
    const { preview } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["M-M", "R-R"],
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(preview.chrisTeamIds).toEqual(["M-M", "R-R"]);
    expect(preview.blockers).toEqual([]);
    expect(preview.warnings).not.toContain("battle_mode_liga2_team_not_selectable:R-R");
  }, 120_000);

  it("lässt Liga-2-Teams im Manager Mode unangetastet wählbar (keine Liga-2-Sperre ohne Battle Mode)", () => {
    const { preview } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "manager",
      chrisTeamIds: ["R-R"],
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(preview.chrisTeamIds).toEqual(["R-R"]);
    expect(preview.blockers).toEqual([]);
    expect(preview.warnings).not.toContain("battle_mode_liga2_team_not_selectable:R-R");
  }, 120_000);

  /**
   * ERWEITERUNG 31.10. (Chris: "alle teams in der 2. liga muss man bei erstellung auch wählen
   * können"): der Wizard darf die automatische Budget-Zuteilung jetzt mit einer eigenen
   * `leagueByTeamId` ueberschreiben. R-R ist automatisch Liga 2 (s. Test oben) -- wird es in der
   * uebergebenen Zuordnung stattdessen als Liga-1-Team eingetragen (bei zugleich einem anderen
   * Team, das dafuer nach Liga 2 wandert, damit 16/16 erhalten bleibt), ist es als chrisTeamIds
   * waehlbar: keine `battle_mode_liga2_team_not_selectable`-Warnung mehr, kein Blocker.
   */
  it("laesst ein eigentlich Liga-2-Team ueber eine gueltige eigene leagueByTeamId doch als Chris-Team zu", () => {
    const { gameState: automatic } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      now: "2026-06-13T10:00:00.000Z",
    });
    const customAssignment: Record<string, LeagueTier> = {
      ...automatic.seasonState.leagueByTeamId,
      "R-R": "liga1",
      "M-M": "liga2",
    };

    const { preview, gameState } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["R-R"],
      leagueByTeamId: customAssignment,
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(gameState.seasonState.leagueByTeamId?.["R-R"]).toBe("liga1");
    expect(gameState.seasonState.leagueByTeamId?.["M-M"]).toBe("liga2");
    expect(preview.chrisTeamIds).toEqual(["R-R"]);
    expect(preview.warnings).not.toContain("battle_mode_liga2_team_not_selectable:R-R");
    expect(preview.blockers).toEqual([]);
  }, 120_000);

  it("ignoriert eine ungueltige leagueByTeamId (falsche Groesse) und faellt zurueck auf die automatische Zuteilung", () => {
    const { preview, gameState } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["R-R"],
      leagueByTeamId: { "R-R": "liga1" },
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(gameState.seasonState.leagueByTeamId?.["R-R"]).toBe("liga2");
    expect(preview.warnings).toContain("battle_mode_invalid_league_assignment_ignored");
    // Seit 19.11. bleibt R-R trotzdem Chris' Team (Liga 2 ist waehlbar).
    expect(preview.chrisTeamIds).toEqual(["R-R"]);
  }, 120_000);

  it("ignoriert eine leagueByTeamId im Manager Mode vollstaendig (kein Liga-Split ausserhalb Battle Mode)", () => {
    const customAssignment = buildInitialLeagueAssignment(
      buildNewGameStateFromBaseline({ presetId: "custom", gameMode: "battle" }).gameState.teams,
    );
    const { preview, gameState } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "manager",
      chrisTeamIds: ["R-R"],
      leagueByTeamId: customAssignment,
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(Object.keys(gameState.seasonState.leagueByTeamId ?? {})).toHaveLength(0);
    expect(preview.chrisTeamIds).toEqual(["R-R"]);
    expect(preview.warnings).not.toContain("battle_mode_invalid_league_assignment_ignored");
  }, 120_000);

  /**
   * 19.11.: Frankys Teams in Liga 2 bleiben Frankys Teams (frueher: Sperre mit Warnung, TASK #155).
   */
  it("Franky darf Liga-2-Teams nehmen; sie bleiben bei ihm, ohne Warnung", () => {
    const probe = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["M-M"],
      now: "2026-06-13T10:00:00.000Z",
    });
    const liga2TeamIds = Object.entries(probe.gameState.seasonState.leagueByTeamId ?? {})
      .filter(([, tier]) => tier === "liga2")
      .map(([teamId]) => teamId);
    expect(liga2TeamIds.length).toBeGreaterThanOrEqual(2);
    const frankyLiga2Pick = liga2TeamIds.slice(0, 2);

    const { preview } = buildNewGameStateFromBaseline({
      presetId: "custom",
      gameMode: "battle",
      chrisTeamIds: ["M-M"],
      frankyTeamIds: frankyLiga2Pick,
      now: "2026-06-13T10:00:00.000Z",
    });

    expect(preview.frankyTeamIds).toEqual(frankyLiga2Pick);
    expect(preview.blockers).toEqual([]);
    for (const teamId of frankyLiga2Pick) {
      expect(preview.warnings).not.toContain(`battle_mode_liga2_team_not_selectable:${teamId}`);
    }
  }, 120_000);
});
