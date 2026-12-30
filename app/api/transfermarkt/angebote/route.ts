export const dynamic = "force-dynamic";

import { rueckkaufKarten, zieheRueckkauf } from "@/lib/market/rueckkauf-vertrag";
import { leseVertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import type { AngebotKlauseln } from "@/lib/data/olyDataTypes";
import { angeboteAnVerkaeufer, angeboteVonKaeufer, angebotReserviert } from "@/lib/market/angebot-lesen";
import { angebotFuerBrowser } from "@/lib/market/angebote-sicht";
import {
  angebotVorgangAktiv,
  antworteAlsVerkaeufer,
  antworteAufGegenforderung,
  bessereAngebotNach,
  fuehreAngeboteAus,
  legeAngebotAn,
  nimmAngebotZurueck,
  angebotPaketFuer,
  verhandlungsWunschFuer,
  type AngebotAenderungErgebnis,
} from "@/lib/market/angebot-vorgang";
import { erneuereVermittlerAngebote } from "@/lib/market/spielervermittler-markt";
import { legeVorvertragAn, vorvertragWunsch, zieheVorvertragZurueck } from "@/lib/market/vorvertrag";
import { verschleiereWunsch } from "@/lib/market/richtpreis-nebel";
import { tischAnsicht, tischLage, tischZug, wechselWilleFuer, type TischZugEingabe } from "@/lib/market/angebots-tisch-zug";
import { spielerGespraechLesen, spielerGespraechRunde, type SpielerAktion } from "@/lib/market/spieler-gespraech";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { spielstandSchutzStufe } from "@/lib/persistence/spielstand-schutz";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

/**
 * ANGEBOTE ZWISCHEN TEAMS (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`).
 *   lesen             meine Angebote (als Kaeufer) und die Angebote an mich (als Verkaeufer)
 *   anbieten          Kaeufer: Angebot fuer einen Spieler eines anderen Teams (playerId, betrag), der Betrag wird im Budget reserviert
 *   zuruecknehmen     Kaeufer: eigenes Angebot zurueck (angebotId)
 *   gegen_annehmen    Kaeufer: Gegenforderung des Verkaeufers annehmen (angebotId); gegen_ablehnen: ablehnen
 *   wunsch            (nur lesen) VERHANDLUNG-GEDULD: der Wunschvorschlag des Verkaeufers fuer einen Spieler (playerId), samt Kassenlage, Geduld und Sperre
 *   nachbessern       VERHANDLUNG-GEDULD, Kaeufer: auf eine Gegenforderung ein neues Gebot (angebotId, betrag, raten, sofort, klauseln); neue Runde, die Verkaeufer-KI antwortet gleich
 *   (S7) `anbieten` und `nachbessern` nehmen `klauseln` (Weiterverkaufsanteil, Einsatz-Bonus); `wunsch` nimmt `klauseln` und `betrag` und nennt in `klauselWorte` WORTE, wie viel sie dem Verkaeufer wert sind.
 *   spieler_lesen     (nur lesen) VERHANDLUNG-SPIELER (S5): das Gespraech mit dem Spieler nach der Klub-Einigung (angebotId): sein Wunsch, die Kaderrollen, die letzte Antwort
 *   spieler_bieten    Kaeufer: Gehalt, Laufzeit, Kaderrolle und Zahlungsplan bieten (angebotId, gehalt, laufzeit, rolle, form); er antwortet (Zusage, Gegenforderung, Lowball, Nein)
 *   (S8) `spieler_bieten` nimmt `klausel` (true = seine Forderung gewaehren: Ausstiegsklausel bzw. Einsatzpraemie); die Forderung steht in `gespraech.forderung`.
 *   spieler_gegen_annehmen / spieler_standard   seine Gegenforderung annehmen bzw. ohne Gespraech seine Standard-Konditionen nehmen
 *   vorvertrag_lesen  (nur lesen) VORVERTRAG (22.12.): Wunsch eines Spielers mit auslaufendem Vertrag (playerId)
 *   vorvertrag_bieten Gehalt und Laufzeit direkt an den Spieler (playerId, gehalt, laufzeit), ohne Abloese; vorvertrag_zurueck nimmt das Angebot zurueck (angebotId)
 *   annehmen          Verkaeufer (Mensch): Angebot zum gebotenen Betrag annehmen; ablehnen; gegenfordern (betrag ueber dem Gebot)
 *   tisch_ansicht / tisch_zug   VERHANDLUNGSTISCH (Stempel `angebotsTisch`, angebotId oder playerId): Ansicht lesen bzw. einen Zug machen (`zug`); der Server rechnet Werte und Antworten neu
 *   rueckkauf_lesen (nur lesen) / rueckkauf_ziehen (angebotId = Vertrags-Id)   RUECKKAUFRECHT (Stempel `klauselRueckkauf`) in Postseason Woche 2
 * Betrag und Konditionen kommen beim Antworten NIE vom Client, sondern aus dem Vorgang im Spielstand. Ist ein Kauffenster schon offen, laufen
 * Antwort der Verkaeufer-KI und der Wechsel gleich danach (`fuehreAngeboteAus`), sonst im naechsten Spieltagsabschluss bzw. Fenster.
 */
type Aktion = "vorvertrag_lesen" | "vorvertrag_bieten" | "vorvertrag_zurueck" | "lesen" | "wunsch" | "spieler_lesen" | "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard" | "nachbessern" | "anbieten" | "zuruecknehmen" | "gegen_annehmen" | "gegen_ablehnen" | "annehmen" | "ablehnen" | "gegenfordern" | "tisch_ansicht" | "tisch_zug" | "rueckkauf_lesen" | "rueckkauf_ziehen";

type Body = {
  saveId?: string;
  teamId?: string;
  aktion?: Aktion;
  playerId?: string;
  betrag?: number;
  /** ABLOESE-RATEN (21.12.): Anzahl der jaehrlichen Raten (0 bis 5) und Sofortbetrag in C (auch 0); `betrag` ist der Gesamtpreis. Nur beim Anbieten. */
  raten?: number;
  sofort?: number;
  /** VERHANDLUNG-KLAUSELN (S7): Weiterverkaufsanteil (Prozent, 5er-Schritte) und Einsatz-Bonus (nach `einsaetze` Einsaetzen `betrag` C); der Server bringt sie in die erlaubte Form. */
  klauseln?: AngebotKlauseln | null;
  /** VERHANDLUNG-SPIELER: Gehalt je Saison, Laufzeit in Saisons und Kaderrolle des Gebots an den Spieler. */
  gehalt?: number;
  laufzeit?: number;
  /** Vorvertrag: freiwilliges Extra-Handgeld in C (nur mit Stempel `handgeldAufschlag`). */
  handgeldAufschlag?: number;
  rolle?: string;
  /** Zahlungsplan im Spielergespraech (balanced, front_loaded, back_loaded). */
  form?: string;
  klauselVielfaches?: number;
  /** Von sich aus angeboten: Ausstiegsklausel (Vielfaches) und Einsatzpraemie. */
  freiwillig?: unknown;
  /** VERHANDLUNG-KLAUSELN (S8): gewaehrt der Kaeufer die Forderung des Spielers (Ausstiegsklausel bzw. Einsatzpraemie)? */
  klausel?: boolean;
  angebotId?: string;
  /** VERHANDLUNGSTISCH: der Zug am Tisch. */
  zug?: TischZugEingabe;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

/** Bei `OLY_SPIELSTAND_SCHUTZ=scharf` landen Vorgang, Ausfuehrung und Geld eines Klicks in EINEM Schreibvorgang; bei `aus` und `beobachten` wird geschrieben wie bisher. */
function inEinemZug<T>(saveId: string, ablauf: () => T): T {
  return spielstandSchutzStufe() === "scharf" ? gesammeltSpeichern(saveId, ablauf) : ablauf();
}

const AKTIONEN = new Set<Aktion>(["rueckkauf_lesen", "rueckkauf_ziehen", "vorvertrag_lesen", "vorvertrag_bieten", "vorvertrag_zurueck", "lesen", "wunsch", "spieler_lesen", "spieler_bieten", "spieler_gegen_annehmen", "spieler_standard", "nachbessern", "anbieten", "zuruecknehmen", "gegen_annehmen", "gegen_ablehnen", "annehmen", "ablehnen", "gegenfordern", "tisch_ansicht", "tisch_zug"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || !AKTIONEN.has(aktion)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und eine bekannte aktion sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const antwortLesen = (stand: typeof gameState) => {
      const kasse = stand.teams.find((team) => team.teamId === teamId)?.cash ?? null;
      const reserviert = angebotReserviert(stand, teamId);
      return {
        regelAktiv: angebotVorgangAktiv(stand),
        meine: angeboteVonKaeufer(stand, teamId).map(angebotFuerBrowser),
        anMich: angeboteAnVerkaeufer(stand, teamId).map(angebotFuerBrowser),
        kasse,
        reserviert,
      };
    };

    // VERHANDLUNGSTISCH: ob er als Verkaeufer oder Kaeufer sitzt, sagt das Geschaeft selbst (danach richtet sich die Besitzpruefung).
    const tischZiel = { angebotId: body.angebotId?.trim() || null, playerId: body.playerId?.trim() || null };
    const tischSitz = aktion === "tisch_ansicht" || aktion === "tisch_zug" ? tischLage(gameState, teamId, tischZiel) : null;
    const alsVerkaeufer = aktion === "annehmen" || aktion === "ablehnen" || aktion === "gegenfordern" || Boolean(tischSitz?.ok && tischSitz.lage.richtung === "verkauf");
    const nurLesen = aktion === "lesen" || aktion === "wunsch" || aktion === "spieler_lesen" || aktion === "vorvertrag_lesen" || aktion === "tisch_ansicht" || aktion === "rueckkauf_lesen";
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: alsVerkaeufer ? "sell" : "buy",
      source: "sqlite",
      // Lesen prueft denselben Besitz wie Schreiben: sonst sieht man mit fremder teamId Angebote und Kasse eines anderen Menschen.
      dryRun: nurLesen,
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    // Erst nach der Besitzpruefung: die Vorschau (Gehalt, Handgeld) gehoert dem Team, das fragt.
    if (aktion === "vorvertrag_lesen") {
      return NextResponse.json({ success: true, ansicht: { wunsch: vorvertragWunsch(gameState, saveId, teamId, body.playerId?.trim() ?? "") } });
    }

    if (aktion === "lesen") return NextResponse.json({ success: true, ...antwortLesen(gameState) });
    if (aktion === "wunsch") {
      const playerId = body.playerId?.trim() ?? "";
      if (!playerId) return NextResponse.json({ success: false, error: "playerId ist noetig." }, { status: 400 });
      const wunsch = verschleiereWunsch(
        gameState,
        teamId,
        playerId,
        verhandlungsWunschFuer(gameState, teamId, playerId, saveId, body.klauseln ? { klauseln: body.klauseln, betrag: body.betrag ?? null } : null),
      );
      // S1: der Spieler im Kasten (Gehalt, Laufzeit, Handgeld, Rahmen des Vorstands) aus derselben Vorschau wie der echte Kauf.
      const paket = wunsch.ok ? angebotPaketFuer(gameState, saveId, teamId, playerId, wunsch.richtpreis) : null;
      return NextResponse.json({ success: true, wunsch: wunsch.ok ? { ...wunsch, paket } : wunsch });
    }

    if (aktion === "spieler_lesen") {
      const gesprochen = spielerGespraechLesen(gameState, saveId, teamId, body.angebotId?.trim() ?? "");
      return NextResponse.json(gesprochen.ok ? { success: true, gespraech: gesprochen.gespraech, angebot: angebotFuerBrowser(gesprochen.angebot) } : { success: false, error: gesprochen.grund });
    }

    if (aktion === "tisch_ansicht") {
      const sicht = tischAnsicht(gameState, teamId, tischZiel, wechselWilleFuer(gameState, saveId));
      return NextResponse.json(sicht.ok ? { success: true, ansicht: sicht.ansicht } : { success: false, error: sicht.grund });
    }
    if (aktion === "tisch_zug") {
      if (!body.zug?.art) return NextResponse.json({ success: false, error: "zug ist noetig." }, { status: 400 });
      const gezogen = tischZug(gameState, teamId, tischZiel, body.zug, wechselWilleFuer(gameState, saveId));
      if (!gezogen.ok) return NextResponse.json({ success: false, error: gezogen.grund }, { status: 409 });
      inEinemZug(saveId, () => {
        persistence.saveSingleplayerState(saveId, gezogen.gameState, { status: save.status });
        // Handschlag im offenen Fenster: der Wechsel laeuft gleich, sonst im Fenster bzw. im naechsten Abschluss.
        // WINTERPAUSE: die übrigen Klubs antworten erst beim Wochenende, ein Zug an diesem Tisch löst sie nicht aus.
        try {
          fuehreAngeboteAus({ saveId, persistence, abschluss: false, nurAusfuehren: kalenderFuer(gezogen.gameState)?.aktuell.art === "winterpause" });
        } catch {
          // Die Einigung steht; die Ausfuehrung holt der naechste Abschluss nach.
        }
        gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
      });
      notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: alsVerkaeufer ? "transfermarkt_sell" : "transfermarkt_buy", eventType: "transfer_completed", affectedViews: ["team", "market", "inbox"], dryRun: false, success: true });
      const neu = persistence.getSaveById(saveId)?.gameState ?? gezogen.gameState;
      const sicht = tischAnsicht(neu, teamId, { angebotId: gezogen.angebotId, playerId: tischZiel.playerId }, wechselWilleFuer(neu, saveId));
      return NextResponse.json({ success: true, angebotId: gezogen.angebotId, ansicht: sicht.ok ? sicht.ansicht : null });
    }

    if (aktion === "rueckkauf_lesen") return NextResponse.json({ success: true, rechte: rueckkaufKarten(gameState, saveId, teamId) });
    const angebotId = body.angebotId?.trim() ?? "";
    if (aktion === "vorvertrag_bieten" || aktion === "vorvertrag_zurueck") {
      let naechster: typeof gameState;
      if (aktion === "vorvertrag_bieten") {
        const angelegt = legeVorvertragAn(gameState, { saveId, zielTeamId: teamId, playerId: body.playerId?.trim() ?? "", gehalt: Number(body.gehalt), laufzeit: Number(body.laufzeit), handgeldAufschlag: Number(body.handgeldAufschlag) || 0 });
        if (!angelegt.ok) return NextResponse.json({ success: false, error: angelegt.grund, erwartet: angelegt.erwartet ?? null }, { status: 409 });
        naechster = angelegt.gameState;
      } else {
        const zurueck = zieheVorvertragZurueck(gameState, teamId, angebotId);
        if (!zurueck) return NextResponse.json({ success: false, error: "nicht_mehr_offen" }, { status: 409 });
        naechster = zurueck;
      }
      persistence.saveSingleplayerState(saveId, naechster, { status: save.status });
      notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "transfermarkt_buy", eventType: "transfer_completed", affectedViews: ["team", "market", "inbox"], dryRun: false, success: true });
      return NextResponse.json({ success: true });
    }
    if (aktion === "spieler_bieten" || aktion === "spieler_gegen_annehmen" || aktion === "spieler_standard") {
      const spielerAktion: SpielerAktion =
        aktion === "spieler_bieten"
          ? { art: "bieten", gehalt: Number(body.gehalt), laufzeit: Number(body.laufzeit), rolle: body.rolle as never, form: body.form as never, klausel: body.klausel === true, klauselVielfaches: body.klauselVielfaches as never, freiwillig: leseVertragsPunkteWahl(body.freiwillig) }
          : aktion === "spieler_gegen_annehmen"
            ? { art: "gegen_annehmen" }
            : { art: "standard" };
      let ausfuehrungen: Awaited<ReturnType<typeof fuehreAngeboteAus>> = [];
      const runde = inEinemZug(saveId, () => {
        const gesprochen = spielerGespraechRunde({ saveId, persistence, kaeuferTeamId: teamId, angebotId }, spielerAktion);
        if (!gesprochen.ok) return gesprochen;
        // Stehen die Bedingungen und ist das Fenster offen, bucht der Wechsel gleich (sonst im Fenster bzw. im naechsten Abschluss).
        try {
          ausfuehrungen = fuehreAngeboteAus({ saveId, persistence, abschluss: false });
        } catch {
          // Die Einigung steht; die Ausfuehrung holt der naechste Abschluss nach.
        }
        gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
        return gesprochen;
      });
      if (!runde.ok) return NextResponse.json({ success: false, error: runde.grund, ...antwortLesen(gameState) }, { status: 409 });
      const neu = persistence.getSaveById(saveId)?.gameState ?? runde.gameState;
      notifyRoomGameplayWrite(writeAuth, { saveId, teamId, action: "transfermarkt_buy", eventType: "transfer_completed", affectedViews: ["team", "market", "inbox"], dryRun: false, success: true });
      return NextResponse.json({ success: true, gespraech: runde.gespraech, angebot: angebotFuerBrowser((neu.seasonState.angebote ?? []).find((eintrag) => eintrag.id === angebotId) ?? runde.angebot), ausfuehrungen, ...antwortLesen(neu) });
    }
    let ergebnis: AngebotAenderungErgebnis | { ok: true; gameState: typeof gameState } | { ok: false; grund: string };
    if (aktion === "rueckkauf_ziehen") {
      ergebnis = zieheRueckkauf(gameState, saveId, teamId, angebotId);
    } else if (aktion === "anbieten") {
      const playerId = body.playerId?.trim() ?? "";
      if (!playerId) return NextResponse.json({ success: false, error: "playerId ist noetig." }, { status: 400 });
      ergebnis = legeAngebotAn(gameState, { kaeuferTeamId: teamId, playerId, betrag: Number(body.betrag), anbieterart: "mensch", raten: body.raten ?? null, sofort: body.sofort ?? null, klauseln: body.klauseln ?? null });
    } else if (!angebotId) {
      return NextResponse.json({ success: false, error: "angebotId ist noetig." }, { status: 400 });
    } else if (aktion === "nachbessern") {
      ergebnis = bessereAngebotNach(gameState, teamId, angebotId, { betrag: Number(body.betrag), raten: body.raten ?? null, sofort: body.sofort ?? null, ...(body.klauseln !== undefined ? { klauseln: body.klauseln } : {}) });
    } else if (aktion === "zuruecknehmen") {
      ergebnis = nimmAngebotZurueck(gameState, teamId, angebotId);
    } else if (aktion === "gegen_annehmen" || aktion === "gegen_ablehnen") {
      ergebnis = antworteAufGegenforderung(gameState, teamId, angebotId, aktion === "gegen_annehmen" ? "annehmen" : "ablehnen");
    } else {
      ergebnis = antworteAlsVerkaeufer(
        gameState,
        teamId,
        angebotId,
        aktion === "annehmen" ? { art: "annehmen" } : aktion === "ablehnen" ? { art: "ablehnen" } : { art: "gegenfordern", betrag: Number(body.betrag) },
      );
    }
    if (!ergebnis.ok) {
      // VERMITTLER (30.12.): kann der Käufer nicht mehr, verfällt das Angebot und der nächste rückt nach, statt stumm liegen zu bleiben.
      const erneuert = erneuereVermittlerAngebote(gameState, saveId);
      if (erneuert !== gameState) persistence.saveSingleplayerState(saveId, erneuert, { status: save.status });
      return NextResponse.json({ success: false, error: ergebnis.grund, ...antwortLesen(erneuert) }, { status: 409 });
    }

    const gebucht = ergebnis.gameState;
    let ausfuehrungen: Awaited<ReturnType<typeof fuehreAngeboteAus>> = [];
    inEinemZug(saveId, () => {
      persistence.saveSingleplayerState(saveId, gebucht, { status: save.status });
      // Ist ein Kauffenster schon offen, antwortet die Verkaeufer-KI gleich und ein angenommenes Angebot laeuft sofort (sonst tut der Aufruf nichts).
      try {
        // WINTERPAUSE (P5): die Klubs antworten erst beim Wochenende (ein Durchgang je Woche); Einigungen laufen trotzdem sofort.
        ausfuehrungen = fuehreAngeboteAus({ saveId, persistence, abschluss: false, nurAusfuehren: kalenderFuer(gebucht)?.aktuell.art === "winterpause" });
      } catch {
        // Der Vorgang steht; die Ausfuehrung holt der naechste Spieltagsabschluss nach.
      }
      // TRANSFER_GELD_SOFORT: ist der Wechsel jetzt endgueltig, fliesst das Geld, auch ohne offenes Fenster.
      gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
    });
    const neu = persistence.getSaveById(saveId)?.gameState ?? ergebnis.gameState;
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: alsVerkaeufer ? "transfermarkt_sell" : "transfermarkt_buy",
      eventType: "transfer_completed",
      affectedViews: ["team", "market", "inbox"],
      dryRun: false,
      success: true,
    });
    return NextResponse.json({ success: true, ausfuehrungen, ...antwortLesen(neu) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Angebot fehlgeschlagen." }, { status: 500 });
  }
}
