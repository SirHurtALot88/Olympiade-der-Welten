/**
 * POSTFACH-MELDUNGEN „Angebote zwischen Teams“ (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`).
 *
 * Quelle ist `seasonState.angebote` (`lib/market/angebot-lesen.ts`); die Meldung ist aus dem Vorgang abgeleitet und braucht keinen eigenen Zustand.
 *   - ALS VERKAEUFER: ein offenes Angebot an dieses Team ist eine Handeln-Meldung (Annehmen, Gegenforderung, Ablehnen); ein Team, dessen Transfers die KI
 *     erledigt, bekommt sie nicht offen (die KI antwortet im Abschluss). Erledigte Vorgaenge stehen unter „Erledigt“.
 *   - ALS KAEUFER: eine Gegenforderung ist eine Handeln-Meldung (Annehmen, Ablehnen); Antworten, Ausfuehrung und Scheitern stehen als Info unter „Erledigt“.
 * Alles ist reine Info-Schwere und haelt nie einen Spieltag auf. Rein, schwere Rechnungen (Richtpreis) gibt es hier nicht: der Vorschlag fuer eine
 * Gegenforderung kommt aus Gebot und Marktwert. Kein React.
 */
import { klubWerte, kurzmeldung } from "@/lib/text/kurzmeldung";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { umworbenSatz } from "@/lib/foundation/saison-woche/markt-runden";
import { transferGeldSofortAktivFuer } from "@/lib/resolve/transfer-geld-sofort";
import { verkaufsWarnung } from "@/lib/market/ki-direkt-ausland";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import type { AngebotVorgangRecord, GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { angebotsTischMoeglich } from "@/lib/foundation/angebots-tisch-ruf";
import { ANGEBOT_QUELLE, ANGEBOT_STATUS_TEXT, angebotGrundText, angeboteAnVerkaeufer, angeboteVonKaeufer, gebotText, gegenText } from "@/lib/market/angebot-lesen";
import { resolveOpenBuyoutCostForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { vermittlerWechselTermin } from "@/lib/market/vermittler-stand";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { konkurrenzAngebot, konkurrenzSatz, type Konkurrenz } from "@/lib/market/konkurrenz";
import { abschlussAktiv, angebotBestaetigungFehlt } from "@/lib/market/abschluss-bestaetigung";
import { ANGEBOT_FRIST_ABSCHLUESSE, angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { pronomen } from "@/lib/text/pronomen";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

/** So viele erledigte Vorgaenge je Rolle zeigt das Postfach (die juengsten). */
const ERLEDIGT_MAX = 4;

function zahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

function teamName(gameState: GameState, teamId: string): string {
  return vereinsName(gameState, teamId);
}

function basis(input: Eingabe) {
  return {
    saveId: input.saveId,
    seasonId: input.gameState.season.id,
    matchday: input.gameState.matchdayState.matchdayId,
    teamId: input.team.teamId,
    createdAt: input.createdAt,
  };
}

/** Wann der Wechsel nach einer Zusage an einen Klub unserer Ligen laeuft, in Worten. */
function wechselTermin(gameState: GameState): string {
  const fenster = vermittlerWechselTermin(gameState, false);
  return fenster == null ? "sofort" : `im Fenster ${fenster}`;
}

/** Was beim Verkauf noch vom Betrag abgeht (nur wo das Gehalt nicht je Spieltag gebucht wird, sonst 0). */
function restgehalt(gameState: GameState, angebot: AngebotVorgangRecord): number {
  const platz = gameState.rosters.find((r) => r.id === angebot.activePlayerId);
  return platz ? Math.round(resolveOpenBuyoutCostForRoster({ rosterEntry: platz, gameState }) * 10) / 10 : 0;
}

/** VERKAUFSWEGE: Gebuehr, die beim Vermittler-Angebot vom Betrag abgeht (ohne die Regel 0). */
function vermittlerGebuehr(gameState: GameState, angebot: AngebotVorgangRecord): number {
  return verkaufsWegeAktivFuer(gameState) ? vermittlerGebuehrAuf(angebot.betrag) : 0;
}

/** „Gekauft für 12,0 C: 3,3 C Gewinn.“ — was in die Kasse kommt, gegen den Kaufpreis dieses Kaderplatzes; leer ohne Kaufpreis. */
function gewinnSatz(gameState: GameState, angebot: AngebotVorgangRecord): string {
  const kauf = gameState.rosters.find((r) => r.id === angebot.activePlayerId)?.purchasePrice;
  if (kauf == null || !(kauf > 0)) return "";
  const ab = restgehalt(gameState, angebot);
  const gebuehr = vermittlerGebuehr(gameState, angebot);
  const vorweg = (ab > 0 ? `Davon gehen ${zahl(ab)} C Restgehalt ab. ` : "") + (gebuehr > 0 ? `Der Vermittler bekommt ${zahl(gebuehr)} C. ` : "");
  const diff = Math.round((angebot.betrag - ab - gebuehr - kauf) * 10) / 10;
  if (diff === 0) return `${vorweg}Gekauft für ${zahl(kauf)} C: du bekommst genau das zurück.`;
  return `${vorweg}Gekauft für ${zahl(kauf)} C: ${zahl(Math.abs(diff))} C ${diff > 0 ? "Gewinn" : "Verlust"}.`;
}

/** Mein Angebot liegt noch beim Klub, aber ein anderer ist auch dran: das ist eine Aufgabe (Handeln), nicht nur Info. */
function konkurrenzUm(gameState: GameState, teamId: string, angebot: AngebotVorgangRecord): Konkurrenz | null {
  return angebot.status === "offen" ? konkurrenzAngebot(gameState, teamId, angebot.playerId, angebot.verkaeuferTeamId) : null;
}

function eintrag(input: Eingabe, angebot: AngebotVorgangRecord, rolle: "verkaeufer" | "kaeufer", konkurrenz: Konkurrenz | null = null): GameInboxItem {
  const spieler = input.gameState.players.find((p) => p.id === angebot.playerId);
  const name = spieler?.name ?? "Spieler";
  const kaeufer = teamName(input.gameState, angebot.kaeuferTeamId);
  const verkaeufer = teamName(input.gameState, angebot.verkaeuferTeamId);
  // Dieselbe Quelle wie die Seiten und die Assistentin (`marketValue` am Spieler ist nur die Abschrift).
  const marktwert = getPlayerDisplayMarketValue(spieler) ?? 0;
  const offen = rolle === "verkaeufer" ? angebot.status === "offen" : angebot.status === "gegenforderung" || konkurrenz != null;
  // ABLOESE-RATEN: mit Raten steht die Zahlweise im Text („30 C sofort + 40 C in 3 Raten“), ohne bleibt es beim Betrag.
  const gebot = gebotText(angebot, zahl);
  const gegenZeile = gegenText(angebot, zahl);
  const gegen = gegenZeile ?? gebot;
  const warnung = rolle === "verkaeufer" && offen ? verkaufsWarnung(input.gameState, angebot.verkaeuferTeamId, angebot.playerId) : null;
  const warnSatz = warnung ? ` Achtung: ${warnung}` : "";
  // VERKAEUFER_WICHTIGKEIT: der Kaeufer erfaehrt, warum der Klub so viel verlangt.
  const warum = angebot.verkaeuferWichtigkeitSatz ? ` ${angebot.verkaeuferWichtigkeitSatz}` : "";
  // ABSCHLUSS-BESTAETIGUNG: angenommen ist noch nicht fest, solange die andere Seite ihr „Akzeptieren“ schuldet.
  const statusText = angebotBestaetigungFehlt(input.gameState, angebot).length > 0 ? "angenommen, wartet auf Bestätigung" : ANGEBOT_STATUS_TEXT[angebot.status];
  let titel: string;
  let text: string;
  const vermittler = rolle === "verkaeufer" && angebot.vermittler === true;
  const gewinn = vermittler && offen ? gewinnSatz(input.gameState, angebot) : "";
  // EINE Regel für den Zeitpunkt (dieselbe wie die Buchung): Text, Karte und Antwortzeile nennen dasselbe.
  const wann = wechselTermin(input.gameState);
  if (vermittler && offen) {
    titel = `Vermittler: ${kaeufer} bietet ${gebot} für ${name}`;
    text = `Dein Vermittler hat ${kaeufer} gefunden: ${gebot} für ${name} (Marktwert ${zahl(marktwert)} C). ${gewinn} Nimmst du an, wechselt ${pronomen(spieler).er} ${wann} zu diesem Betrag. Lehnst du ab, sucht der Vermittler weiter.${warnSatz}`;
  } else if (rolle === "verkaeufer" && offen && angebot.nachfass) {
    // KI_BEOBACHTER (K3): derselbe Klub meldet sich nach einer Absage wieder; das muss man auf den ersten Blick sehen.
    const tausch = angebot.tauschAbgangPlayerId ? input.gameState.players.find((p) => p.id === angebot.tauschAbgangPlayerId)?.name : null;
    const paket = tausch && angebot.tisch?.tauschWert != null ? ` Darin steckt ${tausch} als Tauschspieler im Wert von ${zahl(angebot.tisch.tauschWert)} C.` : "";
    titel = `${kaeufer} legt nach: ${gebot} für ${name}`;
    text = `${kaeufer} hat beim letzten Mal ${zahl(angebot.nachfass.vorher)} C geboten und lässt nicht locker: jetzt sind es ${gebot} für ${name} (Marktwert ${zahl(marktwert)} C).${paket}${umworbenSatz(input.gameState, angebot.id) ? ` ${umworbenSatz(input.gameState, angebot.id)}` : ""} Ohne Antwort verfällt das Angebot.${warnSatz}`;
  } else if (rolle === "verkaeufer") {
    titel = offen ? `${kaeufer} bietet ${gebot} für ${name}` : `Angebot von ${kaeufer} für ${name}: ${statusText}`;
    text = offen
      ? `${kaeufer} will ${name} kaufen und bietet ${gebot} (Marktwert ${zahl(marktwert)} C). Nimmst du an, geht ${pronomen(spieler).er} ${wann} zu diesem Preis, abzüglich Restgehalt. Ohne Antwort verfällt das Angebot.${warnSatz}`
      : `${name}, ${kaeufer}, ${zahl(angebot.preis ?? angebot.betrag)} C: ${statusText}${angebot.grund ? `. ${angebotGrundText(angebot.grund)}` : ""}.`;
  } else if (konkurrenz) {
    titel = `Konkurrenz um ${name}`;
    text = `${konkurrenzSatz(konkurrenz, pronomen(spieler))}${konkurrenz.tendenz ? ` ${konkurrenz.tendenz}` : ""} Dein Angebot von ${gebot} liegt bei ${verkaeufer}.`;
  } else if (offen) {
    titel = `${verkaeufer} verlangt ${gegen} für ${name}`;
    text = `Auf dein Angebot von ${gebot} für ${name} antwortet ${verkaeufer} mit einer Gegenforderung von ${gegen}. Nimmst du an, ist das Geld reserviert${abschlussAktiv(input.gameState) ? " und du bestätigst den Wechsel am Ende noch einmal" : ` und der Wechsel läuft ${wann}`}. Ohne Antwort verfällt es.${warum}`;
  } else {
    titel = `Dein Angebot für ${name}: ${statusText}`;
    text = `${name} bei ${verkaeufer}, ${zahl(angebot.preis ?? angebot.betrag)} C: ${statusText}${angebot.grund ? `. ${angebotGrundText(angebot.grund)}` : ""}.${warum}`;
  }
  return {
    ...basis(input),
    status: offen ? ("open" as const) : ("done" as const),
    // Kommt ein weiterer Interessent dazu, ist die Meldung wieder ungelesen.
    itemId: `${ANGEBOT_QUELLE}:${input.saveId}:${angebot.id}:${rolle}:${angebot.status}${konkurrenz ? `:k${konkurrenz.namen.join("+")}+${konkurrenz.weitere}` : ""}`,
    category: "transfer" as const,
    severity: "info" as const,
    playerId: angebot.playerId,
    title: titel,
    description: text,
    ctaLabel: "Zum Spieler",
    targetView: "playerProfile",
    targetParams: {
      team: input.team.teamId,
      player: angebot.playerId,
      playerId: angebot.playerId,
      angebotId: angebot.id,
      angebotStatus: angebot.status,
      // Rote Briefe (`inbox-rot.ts`): mit dem naechsten Abschluss verfaellt der Vorgang.
      ...(offen && (angebot.fristAbschluesse ?? ANGEBOT_FRIST_ABSCHLUESSE) <= 1 ? { fristJetzt: true } : {}),
      rolle,
      betrag: angebot.betrag,
      gegenBetrag: angebot.gegenBetrag ?? null,
      gebotText: gebot,
      gegenText: gegenZeile,
      gegenVorschlag: Math.round((vermittler ? angebot.betrag * 1.06 : Math.max(marktwert, angebot.betrag * 1.1)) * 10) / 10,
      marktwert,
      wann,
      kaderWarnung: warnung,
      abschlussRegel: abschlussAktiv(input.gameState),
      geldSofort: transferGeldSofortAktivFuer(input.gameState, input.gameState.matchdayState?.matchdayId ?? null),
      ...(vermittler ? { vermittler: true, gewinnText: gewinn, kassePlus: Math.round((angebot.betrag - restgehalt(input.gameState, angebot) - vermittlerGebuehr(input.gameState, angebot)) * 10) / 10, verhandelbar: angebot.kiZahlung != null && verkaufsWegeAktivFuer(input.gameState) } : {}),
      kaeufer,
      verkaeufer,
      spieler: name,
      // VERHANDLUNGSTISCH (26.12.): nur mit der Regel gesetzt, laufende Spiele sehen keinen neuen Wert.
      ...(offen && angebotsTischMoeglich(input.gameState, { angebotId: angebot.id }) ? { amTisch: true } : {}),
    },
    source: ANGEBOT_QUELLE,
  };
}

/** KI_BEOBACHTER (K3): wer nicht gleich nachlegt, sagt sichtbar, ob er wiederkommt oder sich zurückzieht (und wen er stattdessen geholt hat). */
function nachfassMeldungen(input: Eingabe): GameInboxItem[] {
  const gs = input.gameState;
  const teamId = input.team.teamId;
  return (gs.seasonState.kiNachfassen ?? [])
    .filter((e) => e.seasonId === gs.season.id && e.verkaeuferTeamId === teamId && !e.erledigt && (e.art === "spaeter" || e.art === "aufgegeben"))
    .slice(-ERLEDIGT_MAX)
    .map((e) => {
      const name = gs.players.find((p) => p.id === e.playerId)?.name ?? "Spieler";
      const kaeufer = teamName(gs, e.kaeuferTeamId);
      const ersatz =
        e.art === "aufgegeben" && e.historie != null
          ? (gs.transferHistory ?? []).slice(e.historie).find((t) => t.transferType === "buy" && t.toTeamId === e.kaeuferTeamId && t.playerId !== e.playerId)
          : undefined;
      const ersatzName = ersatz ? (gs.players.find((p) => p.id === ersatz.playerId)?.name ?? ersatz.playerName ?? null) : null;
      return {
        ...basis(input),
        status: "done" as const,
        itemId: `${ANGEBOT_QUELLE}:${input.saveId}:${e.id}:nachfass:${e.art}${ersatzName ? ":ersatz" : ""}`,
        category: "transfer" as const,
        severity: "info" as const,
        playerId: e.playerId,
        title: e.art === "spaeter" ? `${kaeufer} gibt bei ${name} nicht auf` : `${kaeufer} zieht sich bei ${name} zurück`,
        description:
          e.art === "spaeter"
            ? kurzmeldung("angebot_spaeter", `angebot:${e.id}`, { ...klubWerte(e.kaeuferTeamId, kaeufer), name })
            : `${kurzmeldung("angebot_aufgegeben", `angebot:${e.id}`, { ...klubWerte(e.kaeuferTeamId, kaeufer), name })}${ersatzName ? ` Stattdessen ${klubWerte(e.kaeuferTeamId, kaeufer).mehrzahl ? "haben" : "hat"} ${klubWerte(e.kaeuferTeamId, kaeufer).klub} jetzt ${ersatzName} geholt.` : ""}`,
        ctaLabel: "Zum Spieler",
        targetView: "playerProfile",
        targetParams: { team: teamId, player: e.playerId, playerId: e.playerId },
        source: ANGEBOT_QUELLE,
      };
    });
}

export function buildAngebotMeldungen(input: Eingabe): GameInboxItem[] {
  const gs = input.gameState;
  if (angebotVorgangFuer(gs, gs.matchdayState?.matchdayId ?? null) !== "neu") return [];
  const teamId = input.team.teamId;
  const delegiert = isBereichDelegiert(getTeamControlSettings(gs, teamId), "transfers");
  const alsVerkaeufer = angeboteAnVerkaeufer(gs, teamId).filter((a) => !(delegiert && a.status === "offen") && !angebotBestaetigungFehlt(gs, a).includes(teamId));
  // Was auf das eigene „Akzeptieren“ wartet, steht als „X hat zugestimmt“ da (`inbox-abschluss.ts`), nicht noch einmal als erledigt.
  const alsKaeufer = angeboteVonKaeufer(gs, teamId).filter((a) => !angebotBestaetigungFehlt(gs, a).includes(teamId));
  const offeneV = alsVerkaeufer.filter((a) => a.status === "offen");
  const offeneK = alsKaeufer.filter((a) => a.status === "gegenforderung");
  const umkaempft = new Map<AngebotVorgangRecord, Konkurrenz>();
  for (const a of delegiert ? [] : alsKaeufer) {
    const k = konkurrenzUm(gs, teamId, a);
    if (k) umkaempft.set(a, k);
  }
  const erledigtV = alsVerkaeufer.filter((a) => a.status !== "offen").slice(0, ERLEDIGT_MAX);
  const erledigtK = alsKaeufer.filter((a) => a.status !== "gegenforderung" && a.status !== "zurueckgenommen" && !umkaempft.has(a)).slice(0, ERLEDIGT_MAX);
  return [
    ...offeneV.map((a) => eintrag(input, a, "verkaeufer")),
    ...offeneK.map((a) => eintrag(input, a, "kaeufer")),
    ...[...umkaempft].map(([a, k]) => eintrag(input, a, "kaeufer", k)),
    ...erledigtV.map((a) => eintrag(input, a, "verkaeufer")),
    ...erledigtK.map((a) => eintrag(input, a, "kaeufer")),
    ...nachfassMeldungen(input),
  ];
}
