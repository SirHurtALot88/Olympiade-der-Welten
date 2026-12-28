/**
 * MARKTRUNDEN, „SEIT DER LETZTEN RUNDE“ UND „DEINE EIGENEN GEBOTE“ (`docs/regeln/ki-marktrunden.md`). Rein, nur aus dem, was ohnehin
 * öffentlich ist: gebuchte Wechsel der Runden, Gebote an mich und von mir, offene Gebote unter KI-Klubs und Ausstiege. Nie gezeigt werden
 * Obergrenzen und Zahlungsbereitschaft der KI, Werte fremder Spieler und Gebote anderer Menschen. Die Reihenfolge rechnet nur mit
 * gebuchten bzw. gebotenen Beträgen, nie mit dem (verdeckten) Marktwert.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { gespraechOffen, angebotBestaetigungFehlt } from "@/lib/market/abschluss-bestaetigung";
import { auslandKlubName } from "@/lib/market/ausland-direktkauf";
import { angebotGrundText, angebotLebt, angeboteDerSaison, angeboteVonKaeufer, gebotText, gegenText } from "@/lib/market/angebot-lesen";
import { derbyGegner } from "@/lib/rivalries/derby";
import { auslandsAngeboteFuerTeam } from "@/lib/schatten/auslands-lesen";
import { getLeagueOf } from "@/lib/season/league-split";
import { pronomen } from "@/lib/text/pronomen";

/** Höchstens so viele Zeilen „Seit der letzten Runde“. */
export const MARKT_FEED_ZEILEN = 5;

const VON_AUSSEN = "Ein Klub von außen";

export type MarktSatzTeil = { text: string; fett?: boolean };

export type MarktBewegung = {
  id: string;
  art: "geplatzt" | "wechsel" | "kampf" | "nachgelegt" | "gebot" | "ausgestiegen";
  playerId: string;
  /** Klub, dessen Wappen die Zeile trägt. */
  klubId: string;
  satz: MarktSatzTeil[];
  /** Derselbe Satz am Stück. */
  text: string;
  /** Was das für mich heißt. */
  folge: string;
  /** Betrifft mein Team oder eines meiner Gebote. */
  mein: boolean;
};

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const c = (wert: number) => `${ZAHL.format(wert)} C`;

const fett = (text: string): MarktSatzTeil => ({ text, fett: true });
const normal = (text: string): MarktSatzTeil => ({ text });

/** Ein Klub, hinter dem ein Mensch sitzt (auch mit abgegebenen Transfers). */
function istMensch(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  return (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) !== "ai";
}

const klubName = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.name ?? auslandKlubName(teamId) ?? VON_AUSSEN;

const spielerVon = (gameState: GameState, playerId: string) => gameState.players.find((p) => p.id === playerId) ?? null;

/** „A“, „A und B“, „A, B und ein weiterer Klub“, jeweils fett. */
function klubListe(namen: string[]): MarktSatzTeil[] {
  if (namen.length === 1) return [fett(namen[0]!)];
  if (namen.length === 2) return [fett(namen[0]!), normal(" und "), fett(namen[1]!)];
  const rest = namen.length - 2;
  return [fett(namen[0]!), normal(", "), fett(namen[1]!), normal(rest === 1 ? " und ein weiterer Klub" : ` und ${rest} weitere Klubs`)];
}

/** Runde, in der ein Nachfass-Eintrag festgehalten wurde (`saisonAbschnitt` hängt in der Marktwoche „:rN“ an). */
const rundeVon = (abschnitt: string | undefined) => Number(/:r(\d+)$/.exec(abschnitt ?? "")?.[1] ?? 1);

/**
 * Was seit der letzten Runde in der Liga los war, das Folgenreichste zuerst, je Spieler eine Zeile. `runde`: die laufende Runde (1 bis 3).
 */
export function marktBewegungen(gameState: GameState, teamId: string, runde: number): MarktBewegung[] {
  const saison = gameState.season.id;
  const rivalen = new Set(gameState.teamIdentities ? derbyGegner(gameState, teamId) : []);
  const liga = getLeagueOf(gameState, teamId);
  const inMeinerLiga = (id: string) => liga != null && getLeagueOf(gameState, id) === liga;
  const fremderMensch = (id: string) => id !== teamId && istMensch(gameState, id);
  const angebote = angeboteDerSaison(gameState);
  const meineGebote = new Set(angebote.filter((a) => a.kaeuferTeamId === teamId && a.status !== "zurueckgenommen").map((a) => a.playerId));

  type Gewichtet = MarktBewegung & { gewicht: number };
  const zeilen: Gewichtet[] = [];

  /** Wie sehr mich das angeht (100 eigener Kader bis 10 irgendwo), dazu die Höhe des öffentlichen Betrags (bis 25). */
  const gewicht = (eingabe: { playerId: string; klubIds: readonly string[]; betrag: number; dazu?: number; meinSpieler?: boolean }) => {
    const klubs = eingabe.klubIds;
    const nah = eingabe.meinSpieler
      ? 80
      : klubs.includes(teamId)
        ? 100
        : meineGebote.has(eingabe.playerId)
          ? 90
          : klubs.some((id) => rivalen.has(id))
            ? 60
            : klubs.some(inMeinerLiga)
              ? 30
              : 10;
    const geld = eingabe.betrag > 0 ? (25 * eingabe.betrag) / (eingabe.betrag + 20) : 0;
    return { gewicht: nah + geld + (eingabe.dazu ?? 0), mein: nah >= 80 };
  };

  const zeile = (z: Omit<MarktBewegung, "text" | "mein">, g: { gewicht: number; mein: boolean }) => {
    zeilen.push({ ...z, text: z.satz.map((t) => t.text).join(""), ...g });
  };

  // 1. Gebuchte Wechsel der letzten Runde (in der ersten Runde alles, was schon passiert ist).
  const stand = gameState.seasonState.kiMarktRunden;
  const schritte = runde <= 1 ? ["abend", "abschiede", "auftakt"] : [`runde${runde - 1}`];
  const wechsel = stand?.seasonId === saison ? schritte.flatMap((s) => stand.wechsel[s] ?? []) : [];
  for (const w of wechsel) {
    const spieler = spielerVon(gameState, w.playerId);
    const pr = pronomen(spieler?.gender ?? "m");
    const name = spieler?.name ?? "einen Spieler";
    // Ohne Geschlecht („es“) liest sich der Name besser als das Fürwort.
    const er = pr.Er === "Es" ? name : pr.Er;
    const kaeufer = klubName(gameState, w.zuTeamId);
    const verkaeufer = klubName(gameState, w.vonTeamId);
    // Wer ihn auch wollte: erledigte Gebote anderer Klubs (andere Menschen bleiben geheim).
    const leer = [...new Set(
      angebote
        .filter((a) => a.playerId === w.playerId && a.kaeuferTeamId !== w.zuTeamId && a.kaeuferTeamId !== teamId && !angebotLebt(a) && a.status !== "zurueckgenommen" && !istMensch(gameState, a.kaeuferTeamId))
        .map((a) => a.kaeuferTeamId),
    )];
    const folge =
      w.vonTeamId === teamId
        ? rivalen.has(w.zuTeamId)
          ? "Dein Verkauf ist durch, ausgerechnet an den Rivalen."
          : "Dein Verkauf ist durch."
        : w.zuTeamId === teamId
          ? `${er} gehört jetzt dir.`
          : meineGebote.has(w.playerId)
            ? "Dein Gebot ist damit erledigt."
            : rivalen.has(w.zuTeamId)
              ? "Dein Rivale wird stärker."
              : rivalen.has(w.vonTeamId)
                ? `Dein Rivale verliert ${pr.ihn}.`
                : leer.length
                  ? `Auch ${klubName(gameState, leer[0]!)} war dran.`
                  : inMeinerLiga(w.zuTeamId)
                    ? inMeinerLiga(w.vonTeamId)
                      ? `${er} bleibt in deiner Liga, nur im anderen Trikot.`
                      : `${er} spielt jetzt in deiner Liga.`
                    : inMeinerLiga(w.vonTeamId)
                      ? `${er} verlässt deine Liga.`
                      : `${verkaeufer} macht damit Kasse.`;
    zeile(
      {
        id: `wechsel-${w.playerId}-${w.zuTeamId}`,
        art: "wechsel",
        playerId: w.playerId,
        klubId: w.zuTeamId,
        satz: [fett(kaeufer), normal(" holt "), fett(name), normal(` von ${verkaeufer} für ${c(w.betrag)}`)],
        folge,
      },
      gewicht({ playerId: w.playerId, klubIds: [w.vonTeamId, w.zuTeamId], betrag: w.betrag, dazu: 5 }),
    );
  }

  // Ein geplatztes eigenes Geschäft steht ganz oben, mit dem Grund.
  const geplatzt = new Set(stand?.seasonId === saison ? schritte.flatMap((s) => stand.geplatzt?.[s] ?? []) : []);
  for (const a of angebote) {
    if (!geplatzt.has(a.id) || (a.kaeuferTeamId !== teamId && a.verkaeuferTeamId !== teamId)) continue;
    const name = spielerVon(gameState, a.playerId)?.name ?? "einen Spieler";
    const verkauf = a.verkaeuferTeamId === teamId;
    const andere = klubName(gameState, verkauf ? a.kaeuferTeamId : a.verkaeuferTeamId);
    const grund = a.grund === "kader_voll" ? "Beim Käufer ist kein Kaderplatz frei" : angebotGrundText(a.grund) || "Der Wechsel ging nicht";
    zeile(
      {
        id: `geplatzt-${a.id}`,
        art: "geplatzt",
        playerId: a.playerId,
        klubId: verkauf ? a.kaeuferTeamId : a.verkaeuferTeamId,
        satz: verkauf
          ? [normal("Dein Verkauf von "), fett(name), normal(" an "), fett(andere), normal(" ist geplatzt")]
          : [normal("Dein Kauf von "), fett(name), normal(" bei "), fett(andere), normal(" ist geplatzt")],
        folge: `${grund}.`,
      },
      { gewicht: 200, mein: true },
    );
  }

  // 2. Wer um wen kämpft: mehrere lebende Gebote für denselben Spieler, noch nichts entschieden.
  const jeSpieler = new Map<string, AngebotVorgangRecord[]>();
  for (const a of angebote) {
    if (!angebotLebt(a) || fremderMensch(a.kaeuferTeamId) || fremderMensch(a.verkaeuferTeamId)) continue;
    jeSpieler.set(a.playerId, [...(jeSpieler.get(a.playerId) ?? []), a]);
  }
  for (const [playerId, liste] of jeSpieler) {
    const kaeufer = [...new Set(liste.map((a) => a.kaeuferTeamId))];
    if (kaeufer.length < 2 || liste.some((a) => a.status === "angenommen")) continue;
    const name = spielerVon(gameState, playerId)?.name ?? "einen Spieler";
    const verkaeuferId = liste[0]!.verkaeuferTeamId;
    const meins = verkaeuferId === teamId;
    const andere = kaeufer.filter((id) => id !== teamId);
    const ich = andere.length < kaeufer.length;
    const namen = andere.map((id) => klubName(gameState, id));
    const hoechstes = meins ? Math.max(...liste.filter((a) => a.status === "offen").map((a) => a.betrag), 0) : 0;
    const satz: MarktSatzTeil[] = meins
      ? [...klubListe(namen), normal(" wollen "), fett(name)]
      : ich
        ? [...klubListe(namen), normal(namen.length === 1 ? " ist auch an " : " sind auch an "), fett(name), normal(" dran")]
        : [...klubListe(namen), normal(" kämpfen um "), fett(name)];
    const folge = meins
      ? hoechstes > 0
        ? `Bis zu ${c(hoechstes)}. Du entscheidest.`
        : "Die Entscheidung liegt bei dir."
      : ich
        ? "Du hast Konkurrenz."
        : andere.some((id) => rivalen.has(id))
          ? "Dein Rivale ist im Rennen."
          : inMeinerLiga(verkaeuferId)
            ? "Es geht um jemanden aus deiner Liga."
            : "Noch ist nichts entschieden.";
    zeile(
      { id: `kampf-${playerId}`, art: "kampf", playerId, klubId: andere[0]!, satz, folge },
      gewicht({ playerId, klubIds: [...andere, verkaeuferId], betrag: hoechstes, dazu: 8, meinSpieler: meins }),
    );
  }

  // 3. Gebote an mich. Das höchste steht schon groß daneben und zählt hier nur nachrangig.
  const vomAusland = auslandsAngeboteFuerTeam(gameState, teamId)
    .filter((a) => a.status === "offen")
    .map((a) => ({ id: a.id, playerId: a.playerId, kaeuferTeamId: a.kaeuferId, betrag: a.betrag }));
  const anMich = [...angebote.filter((a) => a.verkaeuferTeamId === teamId && a.status === "offen"), ...vomAusland].sort((a, b) => b.betrag - a.betrag);
  const offenNachId = new Map(angebote.filter((a) => a.status === "offen" || a.status === "gegenforderung").map((a) => [a.id, a]));
  const nachgelegt = new Set<string>();
  const nachfassen = (gameState.seasonState.kiNachfassen ?? []).filter(
    (e) => e.seasonId === saison && !fremderMensch(e.verkaeuferTeamId) && rundeVon(e.abschnitt) >= runde - 1,
  );
  for (const e of nachfassen) {
    if (e.verkaeuferTeamId !== teamId) continue;
    const neues = e.neuesAngebotId ? offenNachId.get(e.neuesAngebotId) : null;
    if (!neues) continue;
    nachgelegt.add(neues.id);
    const name = spielerVon(gameState, e.playerId)?.name ?? "einen Spieler";
    const g = gewicht({ playerId: e.playerId, klubIds: [e.kaeuferTeamId], betrag: neues.betrag, dazu: 4, meinSpieler: true });
    zeile(
      {
        id: `nach-${e.id}`,
        art: "nachgelegt",
        playerId: e.playerId,
        klubId: e.kaeuferTeamId,
        satz: [fett(klubName(gameState, e.kaeuferTeamId)), normal(" legt bei "), fett(name), normal(` nach: ${c(neues.betrag)}`)],
        folge: e.reaktion?.satz ?? (e.gebot != null ? `Vorher waren es ${c(e.gebot)}.` : "Sie meinen es ernst."),
      },
      anMich[0]?.id === neues.id ? { gewicht: 35, mein: true } : g,
    );
  }
  for (const a of anMich.slice(1)) {
    if (nachgelegt.has(a.id)) continue;
    const name = spielerVon(gameState, a.playerId)?.name ?? "einen Spieler";
    zeile(
      {
        id: `gebot-${a.id}`,
        art: "gebot",
        playerId: a.playerId,
        klubId: a.kaeuferTeamId,
        satz: [fett(klubName(gameState, a.kaeuferTeamId)), normal(` bietet ${c(a.betrag)} für `), fett(name)],
        folge: "Dieses Angebot wartet auch noch auf dich.",
      },
      gewicht({ playerId: a.playerId, klubIds: [a.kaeuferTeamId], betrag: a.betrag, dazu: 3, meinSpieler: true }),
    );
  }

  // 4. Wer ausgestiegen ist.
  for (const e of nachfassen) {
    if (e.art !== "aufgegeben") continue;
    const spieler = spielerVon(gameState, e.playerId);
    const pr = pronomen(spieler?.gender ?? "m");
    const meins = e.verkaeuferTeamId === teamId;
    const klub = klubName(gameState, e.kaeuferTeamId);
    zeile(
      {
        id: `raus-${e.id}`,
        art: "ausgestiegen",
        playerId: e.playerId,
        klubId: e.kaeuferTeamId,
        satz: [fett(klub), normal(" ist bei "), fett(spieler?.name ?? "einem Spieler"), normal(" raus")],
        folge: meins ? `Für ${pr.ihn} kommt von dort nichts mehr.` : meineGebote.has(e.playerId) ? "Ein Mitbieter weniger bei deinem Gebot." : "Dort sucht man jetzt anderswo.",
      },
      gewicht({ playerId: e.playerId, klubIds: [e.kaeuferTeamId, e.verkaeuferTeamId], betrag: 0, meinSpieler: meins }),
    );
  }

  const gesehen = new Set<string>();
  return zeilen
    .sort((a, b) => b.gewicht - a.gewicht || a.id.localeCompare(b.id))
    .filter((z) => !gesehen.has(z.playerId) && Boolean(gesehen.add(z.playerId)))
    .slice(0, MARKT_FEED_ZEILEN)
    .map(({ id, art, playerId, klubId, satz, text, folge, mein }) => ({ id, art, playerId, klubId, satz, text, folge, mein }));
}

export type EigenesGebotStand = "gegenforderung" | "bestaetigen" | "gespraech" | "offen" | "zugesagt" | "gewonnen" | "abgesagt" | "verloren";

export type EigenesGebot = {
  angebotId: string;
  playerId: string;
  name: string;
  stand: EigenesGebotStand;
  satz: string;
  /** Nur bei `gegenforderung`: was der Klub verlangt. */
  gegenBetrag: number | null;
};

const STAND_RANG: Record<EigenesGebotStand, number> = { gegenforderung: 0, bestaetigen: 1, gespraech: 2, offen: 3, zugesagt: 4, gewonnen: 5, abgesagt: 6, verloren: 6 };

/** Meine Gebote dieser Saison mit ihrem Stand, je Spieler das laufende bzw. jüngste; was auf mich wartet, steht oben. */
export function marktEigeneGebote(gameState: GameState, teamId: string): EigenesGebot[] {
  const jeSpieler = new Map<string, AngebotVorgangRecord>();
  // Lebende zuerst, dann die jüngsten erledigten: das erste je Spieler zählt.
  for (const a of angeboteVonKaeufer(gameState, teamId)) if (!jeSpieler.has(a.playerId)) jeSpieler.set(a.playerId, a);

  const zeilen: EigenesGebot[] = [];
  for (const a of jeSpieler.values()) {
    if (a.status === "zurueckgenommen") continue;
    const spieler = spielerVon(gameState, a.playerId);
    const pr = pronomen(spieler?.gender ?? "m");
    const klub = klubName(gameState, a.verkaeuferTeamId);
    const gebot = gebotText(a, (w) => ZAHL.format(w));
    const zeile = (stand: EigenesGebotStand, satz: string) =>
      zeilen.push({ angebotId: a.id, playerId: a.playerId, name: spieler?.name ?? "Ein Spieler", stand, satz, gegenBetrag: stand === "gegenforderung" ? (a.gegenBetrag ?? null) : null });

    if (a.status === "gegenforderung") {
      zeile("gegenforderung", `${klub} will ${gegenText(a, (w) => ZAHL.format(w)) ?? "mehr"} statt ${gebot}.${a.letztes ? " Letztes Angebot." : ""}`);
    } else if (a.status === "offen") {
      const andere = a.verhandlungMitbieter ?? 0;
      zeile("offen", `Dein Gebot über ${gebot} liegt bei ${klub}.${andere > 0 ? ` ${andere === 1 ? "Ein weiterer Klub fragt" : `${andere} weitere Klubs fragen`} nach ${pr.ihm}.` : ""}`);
    } else if (a.status === "angenommen") {
      if (gespraechOffen(gameState, a)) zeile("gespraech", `${klub} ist einverstanden. Jetzt redest du mit ${pr.ihm}.`);
      else if (angebotBestaetigungFehlt(gameState, a).includes(teamId)) zeile("bestaetigen", `Einig mit ${klub} über ${c(a.betrag)}. Es fehlt deine Bestätigung.`);
      else zeile("zugesagt", `Zugesagt für ${c(a.betrag)}. ${pr.Er} wechselt am Ende der Runde.`);
    } else if (a.status === "ausgefuehrt") {
      zeile("gewonnen", `${pr.Er} ist da, für ${c(a.preis ?? a.betrag)}.`);
    } else {
      const jetzt = gameState.rosters.find((r) => r.playerId === a.playerId)?.teamId;
      const fest = angeboteDerSaison(gameState).find((x) => x.playerId === a.playerId && x.status === "angenommen" && x.kaeuferTeamId !== teamId && !istMensch(gameState, x.kaeuferTeamId));
      if (jetzt === teamId) continue;
      if (jetzt && jetzt !== a.verkaeuferTeamId) zeile("verloren", `Verloren: ${pr.er} ging an ${klubName(gameState, jetzt)}.`);
      else if (fest) zeile("verloren", `Verloren: ${pr.er} geht an ${klubName(gameState, fest.kaeuferTeamId)}.`);
      else zeile("abgesagt", `${klub} sagt ab. ${angebotGrundText(a.grund) || "Nichts geworden"}.`);
    }
  }
  return zeilen.sort((a, b) => STAND_RANG[a.stand] - STAND_RANG[b.stand]);
}
