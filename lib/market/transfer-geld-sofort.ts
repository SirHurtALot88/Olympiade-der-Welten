/**
 * TRANSFERGELD SOFORT (Chris 22.12., Stempel `transferGeldSofort`, nur neue Spiele; Doku `docs/regeln/transfer-geld-sofort.md`).
 *
 * „Die Spieler wechseln ja erst zum Transferfenster das Team. Aber sobald der Deal durch ist, fließt auf jeden Fall schon das erste Geld.“
 *
 * EIN Abgleich fuer alle Wege (`gleicheTransferGeldAb`), nach jedem Schreibweg aufgerufen und beliebig oft wiederholbar:
 *  1. Platzt ein Wechsel, fuer den schon Geld geflossen ist, geht es zurueck (auch bei ausgeschalteter Regel).
 *  2. Jeder endgueltige, noch unbezahlte Wechsel wird bezahlt: ohne Raten der ganze Preis, mit Raten der Sofortbetrag, ist der 0, die erste Rate.
 *  3. Wer schon bezahlt ist, ist vergeben: andere Gebote und Auslandsangebote fuer ihn enden.
 * Gebucht wird der Wechsel selbst wie bisher erst im Fenster; dort zieht `verrechneVorab` das Gezahlte ab.
 *
 * Vertragslose und Vorvertraege stehen nicht hier: es gibt keinen Verkaeufer, der Geld bekaeme (beim Vertragslosen ist es ohnehin reserviert).
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import type { AbloeseRatenPlan, AngebotVorgangRecord, GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { bucheVorab, bucheVorabZurueck, offeneVorabPlaene, SCHON_VERKAUFT_GRUND, spielerSchonBezahlt, vorabSchonGebucht, type VorabZahlung } from "@/lib/finance/transfer-geld-vorab";
import { angebotBestaetigungFehlt } from "@/lib/market/abschluss-bestaetigung";
import { angebotLebt } from "@/lib/market/angebot-lesen";
import { ratenFuerAngebot, sortiereAngebote, spielerGespraechOffen, verkaeuferMindestKader } from "@/lib/market/angebot-vorgang";
import { istAuslandKlubId, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { handschlagFuer, meldeGeplatzteEinigungen } from "@/lib/market/handschlag";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { kiDirektAuslandAktivFuer } from "@/lib/resolve/ki-direkt-ausland";
import { kiOhneTauschAktivFuer, OHNE_TAUSCH_MINDESTKADER } from "@/lib/resolve/ki-ohne-tausch";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { transferGeldSofortAktivFuer } from "@/lib/resolve/transfer-geld-sofort";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { pruefeKaeuferJetzt, verfalleAuslandsAngebote, verkaufSperrtKader } from "@/lib/schatten/auslands-angebote";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import { mittelFensterLiegtVoraus, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { pruefeKaufMitKreditSperre } from "@/lib/market/transfermarkt-local-service";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { mindestGehaltImWechsel } from "@/lib/market/wechsel-gehalt";
import type { PersistenceService } from "@/lib/persistence/types";

type Deal = VorabZahlung & { tauschAbgang: boolean; selbstVerkauft: boolean };

const imKader = (gameState: GameState, teamId: string, playerId: string) =>
  sichtFuerVerein(gameState, teamId).rosters.some((r) => r.teamId === teamId && r.playerId === playerId);

const kaderGroesse = (gameState: GameState, teamId: string) => sichtFuerVerein(gameState, teamId).rosters.filter((r) => r.teamId === teamId).length;

const vereinsName = (gameState: GameState, teamId: string) =>
  gameState.teams.find((t) => t.teamId === teamId)?.name ?? gameState.schattenWelt?.teams.find((t) => t.id === teamId)?.id ?? teamId;

/** Steht der Wechsel noch, fuer den schon gezahlt wurde? */
function wechselSteht(gameState: GameState, plan: AbloeseRatenPlan): boolean {
  const { art, dealId } = plan.vorab!;
  if (plan.kaufSeasonId !== gameState.season.id) return false;
  if (art === "angebot") {
    const a = (gameState.seasonState.angebote ?? []).find((x) => x.id === dealId);
    return Boolean(a && a.seasonId === gameState.season.id && a.status === "angenommen" && imKader(gameState, a.verkaeuferTeamId, a.playerId));
  }
  const a = (verfalleAuslandsAngebote(gameState).seasonState.auslandsAngebotListe ?? []).find((x) => x.id === dealId);
  return Boolean(a && a.seasonId === gameState.season.id && a.status === "angenommen" && gameState.rosters.some((r) => r.id === a.activePlayerId && r.teamId === a.teamId));
}

/** Der erste Betrag: der Sofortbetrag, ohne Sofortbetrag die erste Rate, ohne Raten der ganze Preis. */
function ersterBetrag(gameState: GameState, angebot: AngebotVorgangRecord): number {
  const rate = ratenFuerAngebot(gameState, angebot.betrag, angebot.raten, angebot.sofort);
  const z = ratenAnteilDerSaison(gameState, { betrag: angebot.betrag, raten: rate.raten, sofort: rate.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) }).zerlegung;
  if (z.raten.length === 0) return angebot.betrag;
  return z.sofort > 0 ? z.sofort : z.raten[0]!.betrag;
}

/** Endgueltig vereinbarte Wechsel (kein offenes Gespraech, keine offene Bestaetigung), bestes Gebot zuerst. */
function endgueltigeWechsel(gameState: GameState): Deal[] {
  const name = (playerId: string) => gameState.players.find((p) => p.id === playerId)?.name ?? null;
  const angebote = sortiereAngebote(
    (gameState.seasonState.angebote ?? []).filter(
      (a) => a.seasonId === gameState.season.id && a.status === "angenommen" && !spielerGespraechOffen(gameState, a) && angebotBestaetigungFehlt(gameState, a).length === 0,
    ),
  );
  const ausland = verfalleAuslandsAngebote(gameState).seasonState.auslandsAngebotListe ?? [];
  return [
    ...angebote.map((a): Deal => ({
      art: "angebot",
      dealId: a.id,
      playerId: a.playerId,
      playerName: name(a.playerId),
      kaeuferTeamId: a.kaeuferTeamId,
      verkaeuferTeamId: a.verkaeuferTeamId,
      betrag: ersterBetrag(gameState, a),
      gebuehr: a.vermittler && verkaufsWegeAktivFuer(gameState) ? vermittlerGebuehrAuf(a.betrag) : 0,
      tauschAbgang: Boolean(a.tauschAbgangPlayerId),
      selbstVerkauft: false,
    })),
    ...ausland
      .filter((a) => a.seasonId === gameState.season.id && a.status === "angenommen")
      .map((a): Deal => ({
        art: "ausland",
        dealId: a.id,
        playerId: a.playerId,
        playerName: name(a.playerId),
        kaeuferTeamId: a.kaeuferId,
        verkaeuferTeamId: a.teamId,
        betrag: Math.max(0, a.betrag - Math.max(0, a.restgehalt)),
        gebuehr: a.verkaufsweg?.art === "vermittler" && verkaufsWegeAktivFuer(gameState) ? vermittlerGebuehrAuf(a.betrag) : 0,
        tauschAbgang: false,
        selbstVerkauft: a.entscheidung === "mensch" && kiDirektAuslandAktivFuer(gameState),
      })),
  ];
}

/**
 * Kann der Wechsel nach heutigem Stand stattfinden? Spiegelt die Pruefungen der Ausfuehrung, damit kein Geld fuer ein Geschaeft fliesst,
 * das im Fenster sicher scheitert. `false` = jetzt nicht zahlen (beim naechsten Abgleich wieder gefragt).
 */
/**
 * Was der Kaeufer fuer diesen Wechsel haben muss, geprueft wie beim echten Kauf (Kasse, Vorstand samt Gehalt, Kaderplatz), samt dem, was danach bis
 * zum Wechsel festgehalten bleibt. `null` = er kann es heute nicht: dann fliesst noch nichts.
 */
function kaeuferBindung(gameState: GameState, deal: Deal): { gebunden: NonNullable<VorabZahlung["gebunden"]> } | null {
  const team = gameState.teams.find((t) => t.teamId === deal.kaeuferTeamId)!;
  const angebot = deal.art === "angebot" ? (gameState.seasonState.angebote ?? []).find((a) => a.id === deal.dealId) : null;
  const sicht = sichtFuerVerein(gameState, deal.verkaeuferTeamId);
  const roster = sicht.rosters.find((r) => r.teamId === deal.verkaeuferTeamId && r.playerId === deal.playerId);
  const player = gameState.players.find((p) => p.id === deal.playerId);
  if (!angebot || !roster || !player) return null;
  const einig = angebot.spieler?.phase === "einig" ? (angebot.spieler.einig ?? null) : null;
  const gehalt = einig?.gehalt ?? Math.max(mindestGehaltImWechsel(gameState, roster), (resolvePlayerEconomyContract({ player }).salary ?? 0) * gehaltskurveFaktorFuer(gameState, player));
  const laufzeit = einig?.laufzeit ?? 2;
  const handgeld = handgeldFuerKauf(gameState, player, { jahresgehalt: gehalt, laufzeit, mitAbloese: true })?.betrag ?? 0;
  const dieseSaison = ratenFuerAngebot(gameState, angebot.betrag, angebot.raten, angebot.sofort).dieseSaison;
  const zusagen = zusagenReserviert(gameState, deal.kaeuferTeamId, deal.playerId);
  if (team.cash - zusagen.kasse + 1e-9 < Math.max(deal.betrag, dieseSaison) + handgeld) return null;
  const kader = kaderGroesse(gameState, deal.kaeuferTeamId);
  // Auch ein Tausch braucht vor der Zahlung einen freien Platz: scheitert er im Fenster, kommt der Spieler trotzdem (bezahlt), und der Kader
  // waere ueber der Grenze (Generalprobe 23.12.: 19 Spieler). Ohne Platz fliesst das Geld erst im Fenster, mit dem Tausch in einem Zug.
  if (kader + zusagen.kader >= rosterMaxFuer(kaderPlusFuer(gameState))) return null;
  const vorstand = pruefeKaufMitKreditSperre(
    gameState,
    deal.kaeuferTeamId,
    { fee: dieseSaison + handgeld, salary: gehalt, rosterBefore: kader, playerMin: gameState.teamIdentities?.find((i) => i.teamId === deal.kaeuferTeamId)?.playerMin ?? null, laufzeit },
    deal.playerId,
  );
  if (!vorstand.ok) return null;
  return { gebunden: { abloese: Math.max(0, Math.round((dieseSaison - deal.betrag) * 100) / 100), handgeld, gehalt: Math.round(gehalt * 100) / 100, kader: 1 } };
}

/**
 * Kann der Spieler vor dem Wechsel noch von selbst wegfallen? Nur wenn der Wechsel erst zum Saisonwechsel laeuft: dann endet vorher sein Vertrag
 * oder seine Karriere. Auslandsklubs halten vereinbarte Spieler bis zum Fenster (`mitVorgemerktenGesichert`).
 */
function faelltVorherWeg(gameState: GameState, deal: Deal): boolean {
  if (mittelFensterLiegtVoraus(gameState) || istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState) || istAuslandKlubId(deal.verkaeuferTeamId)) return false;
  const roster = gameState.rosters.find((r) => r.teamId === deal.verkaeuferTeamId && r.playerId === deal.playerId);
  return (roster?.contractLength ?? 0) <= 1 || istLetzteSaison(gameState, deal.playerId);
}

/**
 * Kann der Wechsel nach heutigem Stand stattfinden? Was hier durchgeht, stoppt im Fenster nichts mehr (`vorabOffen` in der Ausfuehrung), deshalb wird
 * alles JETZT geprueft. `null` = jetzt nicht zahlen (beim naechsten Abgleich wieder gefragt).
 */
function zahlbar(gameState: GameState, deal: Deal): { gebunden?: VorabZahlung["gebunden"] } | null {
  if (spielerSchonBezahlt(gameState, deal.playerId) || vorabSchonGebucht(gameState, deal.art, deal.dealId)) return null;
  // HANDSCHLAG: hat der KI-Verkaeufer schon eine andere Einigung, wird hier nichts bezahlt.
  const vergeben = handschlagFuer(gameState, deal.playerId);
  if (vergeben && vergeben.id !== deal.dealId) return null;
  if (!imKader(gameState, deal.verkaeuferTeamId, deal.playerId) || istUnverkaeuflich(gameState, deal.playerId)) return null;
  if (vorvertragZugesagt(gameState, deal.playerId) != null || faelltVorherWeg(gameState, deal)) return null;
  const offen = offeneVorabPlaene(gameState);
  let bindung: { gebunden?: VorabZahlung["gebunden"] } = {};
  if (gameState.teams.some((t) => t.teamId === deal.kaeuferTeamId)) {
    const b = kaeuferBindung(gameState, deal);
    if (!b) return null;
    bindung = b;
  } else if (deal.art === "ausland") {
    const angebot = (gameState.seasonState.auslandsAngebotListe ?? []).find((a) => a.id === deal.dealId);
    if (!angebot || !pruefeKaeuferJetzt(gameState, angebot).ok) return null;
  }
  if (istAuslandKlubId(deal.verkaeuferTeamId)) return bindung;
  const geht = offen.filter((p) => p.verkaeuferTeamId === deal.verkaeuferTeamId).length;
  const kader = kaderGroesse(gameState, deal.verkaeuferTeamId) - geht;
  if (deal.art === "ausland") return deal.selbstVerkauft || !verkaufSperrtKader(gameState, deal.verkaeuferTeamId, kader) ? bindung : null;
  if (!istKiTeam(gameState, deal.verkaeuferTeamId)) return kader > 0 ? bindung : null;
  if (mehrWechselAktivFuer(gameState) && !deal.tauschAbgang && kader <= verkaeuferMindestKader(gameState)) return null;
  if (kiOhneTauschAktivFuer(gameState)) {
    if (kader <= OHNE_TAUSCH_MINDESTKADER) return null;
    // Zwei KI-Klubs kaufen nicht gegenseitig voneinander (Spieler gegen Spieler).
    if (istKiTeam(gameState, deal.kaeuferTeamId) && offen.some((p) => p.kaeuferTeamId === deal.verkaeuferTeamId && p.verkaeuferTeamId === deal.kaeuferTeamId)) return null;
  }
  return bindung;
}

/** Der Spieler ist vergeben: alle anderen lebenden Gebote und Auslandsangebote fuer ihn enden. Rein. */
function schliesseAndere(gameState: GameState, deal: Deal): GameState {
  const md = gameState.matchdayState?.matchdayId ?? null;
  const angebote = gameState.seasonState.angebote;
  const ausland = gameState.seasonState.auslandsAngebotListe;
  const trifft = (a: AngebotVorgangRecord) => a.playerId === deal.playerId && angebotLebt(a) && !(deal.art === "angebot" && a.id === deal.dealId);
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      ...(angebote?.some(trifft)
        ? { angebote: angebote.map((a) => (trifft(a) ? { ...a, status: "abgelehnt" as const, reserviert: 0, grund: SCHON_VERKAUFT_GRUND, aktualisiertAm: md } : a)) }
        : {}),
      ...(ausland
        ? {
            auslandsAngebotListe: ausland.map((a) =>
              a.playerId === deal.playerId && (a.status === "offen" || a.status === "angenommen") && !(deal.art === "ausland" && a.id === deal.dealId)
                ? { ...a, status: "entfallen" as const, grund: SCHON_VERKAUFT_GRUND }
                : a,
            ),
          }
        : {}),
    },
  };
}

const istMenschTeam = (gameState: GameState, teamId: string) => Boolean(gameState.teams.some((t) => t.teamId === teamId)) && !istReinerKiKlub(gameState, teamId);

const c = (betrag: number) => `${betrag.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;

/** Rein und idempotent; ohne Aenderung dieselbe Referenz. */
export function gleicheTransferGeldAb(gameState: GameState, jetzt: string = new Date().toISOString()): GameState {
  let stand = gameState;
  const zeilen: GameLogEntry[] = [];
  const zeile = (id: string, message: string) => zeilen.push({ id, type: "transfer", message, createdAt: jetzt });

  for (const plan of offeneVorabPlaene(stand)) {
    if (wechselSteht(stand, plan)) continue;
    stand = bucheVorabZurueck(stand, plan.id, jetzt);
    if (istMenschTeam(stand, plan.kaeuferTeamId) || istMenschTeam(stand, plan.verkaeuferTeamId)) {
      zeile(
        `${plan.id}:zurueck-log`,
        `Wechsel geplatzt: ${c(plan.gesamt)} für ${plan.playerName ?? "den Spieler"} gehen von ${vereinsName(stand, plan.verkaeuferTeamId)} zurück an ${vereinsName(stand, plan.kaeuferTeamId)}.`,
      );
    }
  }

  if (transferGeldSofortAktivFuer(stand, stand.matchdayState?.matchdayId ?? null)) {
    for (const deal of endgueltigeWechsel(stand)) {
      // Auf dem laufenden Stand gefragt: die Zahlung davor kann Kasse, Kaderplatz oder den Spieler vergeben haben.
      const geprueft = zahlbar(stand, deal);
      if (!geprueft) continue;
      stand = schliesseAndere(bucheVorab(stand, { ...deal, ...geprueft }, jetzt), deal);
      if (istMenschTeam(stand, deal.kaeuferTeamId) || istMenschTeam(stand, deal.verkaeuferTeamId)) {
        zeile(
          `vorab-log:${deal.art}:${stand.season.id}:${deal.dealId}`,
          `Transfergeld: ${vereinsName(stand, deal.kaeuferTeamId)} zahlt ${c(deal.betrag)} für ${deal.playerName ?? "den Spieler"} an ${vereinsName(stand, deal.verkaeuferTeamId)}${deal.gebuehr ? ` (${c(Math.min(deal.betrag, deal.gebuehr))} gehen davon an den Spielervermittler)` : ""}. Der Wechsel folgt im Fenster.`,
        );
      }
    }
  }

  const mitZeilen = zeilen.length > 0 ? { ...stand, logs: [...(stand.logs ?? []), ...zeilen] } : stand;
  return meldeGeplatzteEinigungen(gameState, mitZeilen, jetzt);
}

/** Der Haken hinter den Schreibwegen: laden, abgleichen, nur bei Aenderung speichern. Ein Fehler kippt den schon gespeicherten Schritt nicht. */
export function gleicheTransferGeldAbUndSpeichere(input: { saveId: string; persistence: PersistenceService }): void {
  try {
    const save = input.persistence.getSaveById(input.saveId);
    if (!save) return;
    const neu = gleicheTransferGeldAb(save.gameState);
    if (neu !== save.gameState) input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
  } catch (error) {
    console.error("transfer-geld-sofort: Abgleich fehlgeschlagen", error);
  }
}
