/**
 * ANTWORT AUF EINEN POSTFACH-BRIEF (Chris 23.12., Regel in docs/regeln/ereignisse.md): vor der Wahl zeigt der Brief nur, was man tut und
 * was das Geschaeft ist (Preis, Zins, Gehalt). Was daraus folgt, steht erst hier, nach der Wahl. Nur Anzeige: gebucht wird unveraendert
 * in den Routen; die Zahlen kommen aus denselben Datensaetzen und Funktionen. Ereignis-Briefe haben ihren eigenen Weg (EreignisBrief).
 *
 * Trainingswunsch und Angebote zwischen Teams speichern nicht, was man gewaehlt hat. Dafuer steht eine Marke in der Gelesen-Liste des
 * Managers (`antwort|<art>|<brief>`), derselbe raumsichere Schreibweg wie „gelesen“.
 */
import { vorabSchonGebucht } from "@/lib/finance/transfer-geld-vorab";
import { pronomen } from "@/lib/text/pronomen";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { KI_KREDIT_ANFRAGE_QUELLE, kiKreditZahl } from "@/lib/finance/ki-kredit-anfrage-lesen";
import { istTrainingsModus, trainingsWunschFolgen } from "@/lib/foundation/inbox-postfach";
import { ANGEBOT_QUELLE, ANGEBOT_STATUS_TEXT, angebotGrundText, gegenText } from "@/lib/market/angebot-lesen";
import { VERHANDLUNG } from "@/lib/market/angebot-verhandlung";
import { wunschMoralZuschlagFuer } from "@/lib/resolve/trainings-wunsch";
import { AUSLANDS_ANGEBOT_QUELLE, auslandsAngebotHoverDaten, auslandsZahl } from "@/lib/schatten/auslands-lesen";
import { verweigerungsFolge, wechsellustFaktor } from "@/lib/schatten/auslands-moral";
import { AUSLAND_VERWEIGERT_SPIELTAGE } from "@/lib/schatten/schatten-parameter";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

export type AntwortArt =
  | "wunsch-erfuellen"
  | "wunsch-ablehnen"
  | "kredit-annehmen"
  | "kredit-ablehnen"
  | "auslands-annehmen"
  | "auslands-ablehnen"
  | "auslands-fordern"
  | "angebot-annehmen"
  | "angebot-ablehnen"
  | "angebot-gegenfordern"
  | "angebot-gegen-annehmen"
  | "angebot-gegen-ablehnen";

export type Antwort = { art: AntwortArt; vorher?: PlayerTrainingMode };

export type WirkungsMarke = { text: string; ton: "p" | "m" | "n" };
export type AntwortErgebnis = { wer: "du" | "ki" | "frist"; wahl: string; wirkung: WirkungsMarke[]; saetze: string[] };

const MARKE = "antwort|";
const WUNSCH_QUELLE = "player_training_wish";

/** Woran ein Brief nach der Antwort wiedererkannt wird: die Meldungs-Kennung aendert sich bei Angeboten mit dem Stand. */
export function briefSchluessel(item: GameInboxItem): string | null {
  const p = item.targetParams;
  if (item.source === ANGEBOT_QUELLE && typeof p.angebotId === "string") return `angebot:${p.angebotId}:${String(p.rolle)}`;
  if (item.source === KI_KREDIT_ANFRAGE_QUELLE && typeof p.anfrageId === "string") return `kredit:${p.anfrageId}`;
  if (item.source === AUSLANDS_ANGEBOT_QUELLE && typeof p.angebotId === "string") return `ausland:${p.angebotId}`;
  if (item.source === WUNSCH_QUELLE) return item.itemId;
  return null;
}

/** Nur diese Briefarten brauchen die Marke; Kredit und Ausland stehen mit ihrer Antwort im Spielstand. */
export function antwortMarke(item: GameInboxItem, art: AntwortArt): string | null {
  const schluessel = briefSchluessel(item);
  if (!schluessel || !(item.source === ANGEBOT_QUELLE || item.source === WUNSCH_QUELLE)) return null;
  const vorher = istTrainingsModus(item.targetParams.aktuell) && item.source === WUNSCH_QUELLE ? `:${item.targetParams.aktuell}` : "";
  return `${MARKE}${art}${vorher}|${schluessel}`;
}

function antworten(marken: Iterable<string>): Map<string, Antwort> {
  const map = new Map<string, Antwort>();
  for (const marke of marken) {
    if (!marke.startsWith(MARKE)) continue;
    const [, kopf, ...rest] = marke.split("|");
    const [art, vorher] = (kopf ?? "").split(":");
    map.set(rest.join("|"), { art: art as AntwortArt, ...(istTrainingsModus(vorher) ? { vorher } : {}) });
  }
  return map;
}

export function antwortAusMarken(marken: Iterable<string>, item: GameInboxItem): Antwort | null {
  const schluessel = briefSchluessel(item);
  return schluessel ? antworten(marken).get(schluessel) ?? null : null;
}

/**
 * Erfuellte Trainingswuensche erzeugt die Meldungsliste nicht mehr. Damit man den beantworteten Brief wieder ansehen kann, baut ihn die
 * Anzeige aus der Marke nach (laufende Saison, eigenes Team).
 */
export function erfuellteWunschBriefe(gameState: GameState, teamId: string, marken: Iterable<string>, vorhandene: GameInboxItem[]): GameInboxItem[] {
  const da = new Set(vorhandene.map((item) => item.itemId));
  const briefe: GameInboxItem[] = [];
  for (const [itemId, antwort] of antworten(marken)) {
    if (antwort.art !== "wunsch-erfuellen" || !antwort.vorher || da.has(itemId)) continue;
    const [quelle, saveId, seasonId, team, playerId, wunsch] = itemId.split(":");
    if (quelle !== WUNSCH_QUELLE || team !== teamId || seasonId !== gameState.season.id || !playerId || !istTrainingsModus(wunsch)) continue;
    const spieler = gameState.players.find((p) => p.id === playerId);
    if (!spieler) continue;
    briefe.push({
      itemId,
      saveId: saveId ?? "",
      seasonId,
      matchday: gameState.matchdayState.matchdayId,
      teamId,
      playerId,
      category: "training",
      severity: "info",
      title: `Trainingswunsch: ${wunsch}`,
      description: `${spieler.name} wünschte sich Training „${wunsch}“ (vorher ${antwort.vorher}).`,
      ctaLabel: "Training steuern",
      targetView: "trainingCompact",
      targetParams: { team: teamId, player: playerId, wunsch, aktuell: antwort.vorher },
      status: "done",
      createdAt: "",
      source: WUNSCH_QUELLE,
    });
  }
  return briefe;
}

const plus = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(Number(x.toFixed(2))).toString().replace(".", ",")}`;
const c = (x: number) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",");
const zahl = (wert: unknown) => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);

function wunschErgebnis(gameState: GameState, item: GameInboxItem, antwort: Antwort | null): AntwortErgebnis | null {
  const wunsch = item.targetParams.wunsch;
  const vorher = antwort?.vorher ?? item.targetParams.aktuell;
  if (!antwort || !istTrainingsModus(wunsch) || !istTrainingsModus(vorher)) return null;
  const folgen = trainingsWunschFolgen(vorher, wunsch);
  if (antwort.art === "wunsch-erfuellen") {
    const f = folgen.erfuellen;
    const moral = f.moral + wunschMoralZuschlagFuer(gameState);
    return {
      wer: "du",
      wahl: `Auf ${wunsch} gestellt`,
      wirkung: [
        { text: `Training ${vorher} → ${wunsch}`, ton: "n" },
        { text: `Moral ${plus(moral)}`, ton: moral >= 0 ? "p" : "m" },
        ...(f.belastung !== 0 ? [{ text: `Belastung ${plus(f.belastung)}`, ton: f.belastung < 0 ? ("p" as const) : ("m" as const) }] : []),
        ...(f.entwicklung !== 0 ? [{ text: `Entwicklung ${plus(f.entwicklung)} XP/ST`, ton: f.entwicklung > 0 ? ("p" as const) : ("m" as const) }] : []),
      ],
      saetze: ["Die Moral zählt den erfüllten Wunsch, solange das Training so bleibt."],
    };
  }
  return {
    wer: "du",
    wahl: `Bei ${vorher} geblieben`,
    wirkung: [{ text: `Moral bis zu ${plus(folgen.ablehnen.moral)}`, ton: "m" }],
    saetze: ["Sofort gebucht wird nichts. Der Wunsch bleibt bestehen und drückt die Moral, je länger er offen ist."],
  };
}

function kreditErgebnis(gameState: GameState, item: GameInboxItem): AntwortErgebnis | null {
  const anfrage = gameState.seasonState.kiKreditAnfragen?.find((a) => a.anfrageId === item.targetParams.anfrageId);
  if (!anfrage || (anfrage.status !== "angenommen" && anfrage.status !== "abgelehnt")) return null;
  const wer = gameState.teams.find((t) => t.teamId === anfrage.borrowerTeamId)?.name ?? anfrage.borrowerTeamId;
  if (anfrage.status === "angenommen") {
    return {
      wer: "du",
      wahl: `${kiKreditZahl(anfrage.principal)} C an ${wer} verliehen`,
      wirkung: [
        { text: `Kasse −${kiKreditZahl(anfrage.principal)} C`, ton: "m" },
        { text: `Zinsen +${kiKreditZahl(anfrage.gesamtZinsen)} C`, ton: "p" },
      ],
      saetze: [
        anfrage.rateJeSpieltag != null
          ? `${wer} zahlt je Spieltag ${kiKreditZahl(anfrage.rateJeSpieltag)} C zurück, Zinsen eingerechnet.`
          : `${wer} zahlt das Geld über ${anfrage.termSeasons} ${anfrage.termSeasons === 1 ? "Saison" : "Saisons"} mit Zinsen zurück.`,
      ],
    };
  }
  const danach =
    anfrage.ergebnis === "anderswo"
      ? `${wer} hat sich das Geld bei ${anfrage.anderswoVon ?? "einem anderen Geber"} geliehen.`
      : anfrage.ergebnis === "bedarf_entfallen"
        ? `${wer} braucht den Kredit nicht mehr.`
        : `${wer} hat keinen Kredit bekommen.`;
  return { wer: "du", wahl: "Abgelehnt", wirkung: [], saetze: [danach, "Bei dir ist nichts gebucht."] };
}

function auslandsErgebnis(gameState: GameState, item: GameInboxItem): AntwortErgebnis | null {
  const liste = gameState.seasonState.auslandsAngebotListe ?? [];
  const a = liste.find((x) => x.id === item.targetParams.angebotId);
  if (!a || a.status === "offen" || a.status === "entfallen") return null;
  const spieler = gameState.players.find((p) => p.id === a.playerId) ?? null;
  const name = spieler?.name ?? "Der Spieler";
  const wer = a.status === "verfallen" ? "frist" : a.entscheidung === "ki" ? "ki" : "du";
  if (a.status === "angenommen" || a.status === "vollzogen") {
    const daten = auslandsAngebotHoverDaten(gameState, a);
    const erloes = a.erloes ?? a.betrag - a.restgehalt - (a.vermittlerGebuehr ?? 0);
    const vollzogen = a.status === "vollzogen";
    // TRANSFER_GELD_SOFORT: ist mit der Einigung schon gezahlt worden, steht das Geld bereits in der Kasse (Probelauf 30.12.).
    const bezahlt = vorabSchonGebucht(gameState, "ausland", a.id);
    return {
      wer,
      wahl: `An ${a.kaeuferName} verkaufen`,
      wirkung: [
        { text: `Kasse +${auslandsZahl(erloes)} C${vollzogen ? "" : bezahlt ? " mit der Einigung" : " im Fenster"}`, ton: "p" },
        { text: `${name} ${vollzogen ? "ist gewechselt" : "verlässt das Team"}`, ton: "n" },
      ],
      saetze: [
        ...(vollzogen ? [] : ["Der Wechsel läuft im Fenster zur Saisonmitte."]),
        ...(daten.lockung > 0 ? ["Die Unruhe durch das Angebot ist damit vorbei."] : []),
      ],
    };
  }
  if (a.nachgelegt) {
    const neu = liste.find((x) => x.seasonId === a.seasonId && x.playerId === a.playerId && x.kaeuferId === a.kaeuferId && (x.nachgebote ?? 0) === (a.nachgebote ?? 0) + 1);
    return {
      wer,
      wahl: "Abgelehnt",
      wirkung: [],
      saetze: [
        `${a.kaeuferName} legt nach${neu ? `: ${auslandsZahl(neu.betrag)} C` : ""}. Das neue Angebot liegt im Postfach.`,
        "An der Moral ändert sich dadurch noch nichts.",
      ],
    };
  }
  // Dieselbe Reihenfolge wie die Buchung (`auslandsMoralZeilen`): die n-te Verweigerung der Saison zaehlt staerker.
  const verweigert = liste
    .filter((x) => x.seasonId === a.seasonId && x.playerId === a.playerId && x.teamId === a.teamId)
    .filter((x) => (x.status === "abgelehnt" || x.status === "verfallen") && x.entschiedenSpieltag != null && !x.nachgelegt)
    .sort((x, y) => (x.entschiedenSpieltag ?? 0) - (y.entschiedenSpieltag ?? 0));
  const moral = spieler ? verweigerungsFolge(a, wechsellustFaktor(spieler), Math.max(0, verweigert.findIndex((x) => x.id === a.id))) : 0;
  return {
    wer,
    wahl: "Ablehnen",
    wirkung: moral > 0 ? [{ text: `Moral ${name} −${auslandsZahl(moral)}`, ton: "m" }] : [],
    saetze:
      moral > 0
        ? [`${name} wäre gern gegangen (${auslandsZahl(a.gehaltDort)} C statt ${auslandsZahl(a.gehaltJetzt)} C Gehalt). Der Abzug baut sich über ${AUSLAND_VERWEIGERT_SPIELTAGE} Spieltage ab.`]
        : [`${name} bleibt. ${pronomen(spieler).Er} wollte nicht unbedingt weg, das kostet keine Moral.`],
  };
}

function angebotErgebnis(gameState: GameState, item: GameInboxItem, antwort: Antwort | null): AntwortErgebnis | null {
  const a = gameState.seasonState.angebote?.find((x) => x.id === item.targetParams.angebotId);
  if (!antwort || !a) return null;
  const p = item.targetParams;
  const text = (wert: unknown) => (typeof wert === "string" ? wert : "");
  const spieler = text(p.spieler);
  const kaeufer = text(p.kaeufer);
  const verkaeufer = text(p.verkaeufer);
  const spaeter = a.status === "ausgefuehrt" ? ["Der Wechsel ist vollzogen."] : (a.status === "gescheitert" || a.status === "verfallen") && a.grund ? [`${angebotGrundText(a.grund)}.`] : [];
  const fertig = (wahl: string, wirkung: WirkungsMarke[], saetze: string[]): AntwortErgebnis => ({ wer: "du", wahl, wirkung, saetze: [...saetze, ...spaeter] });
  // Saetze ueber das, was noch kommt, verschwinden, sobald der Vorgang abgeschlossen ist.
  const offen = spaeter.length === 0 && a.status !== "ausgefuehrt";
  switch (antwort.art) {
    case "angebot-annehmen": {
      const kasse = zahl(p.kassePlus) ?? a.betrag;
      return fertig(
        `An ${kaeufer} verkaufen`,
        [
          { text: `Kasse +${c(kasse)} C ${p.geldSofort ? "mit der Einigung" : text(p.wann) || "im Fenster"}`, ton: "p" },
          { text: `${spieler} verlässt das Team`, ton: "n" },
        ],
        offen ? [`Der Wechsel läuft ${text(p.wann) || "im nächsten Transferfenster"}.`] : [],
      );
    }
    case "angebot-ablehnen":
      return fertig("Ablehnen", [], [`${spieler} bleibt.`, p.vermittler ? `Der Vermittler sucht weiter, aber nicht mehr bei ${kaeufer}.` : `${kaeufer} bekommt sein Geld wieder frei.`]);
    case "angebot-gegenfordern": {
      const forderung = gegenText(a, c) ?? (zahl(p.gegenVorschlag) != null ? `${c(zahl(p.gegenVorschlag)!)} C` : "");
      const stand = a.status === "gegenforderung" ? `Bis ${kaeufer} antwortet, ist nichts gebucht.` : `Stand heute: ${ANGEBOT_STATUS_TEXT[a.status]}.`;
      return fertig(`Gegenforderung ${forderung}`.trim(), [], offen ? [stand] : []);
    }
    case "angebot-gegen-annehmen":
      return fertig(
        "Gegenforderung zahlen",
        [{ text: `Reserviert −${c(zahl(p.gegenBetrag) ?? a.betrag)} C`, ton: "m" }],
        offen ? [p.abschlussRegel ? "Den Wechsel bestätigst du am Ende noch einmal." : `Der Wechsel läuft ${text(p.wann) || "im nächsten Fenster"}.`] : [],
      );
    case "angebot-gegen-ablehnen": {
      const gesperrt = a.grund === "letztes_abgelehnt";
      return fertig(
        "Ablehnen",
        [
          { text: "Dein Geld wird frei", ton: "p" },
          ...(gesperrt ? [{ text: `${VERHANDLUNG.sperreSpieltageAbgelehnt} Spieltag keine neue Anfrage bei ${verkaeufer}`, ton: "m" as const }] : []),
        ],
        [`${spieler} bleibt bei ${verkaeufer}.`, ...(gesperrt ? ["Das war das letzte Angebot."] : [])],
      );
    }
    default:
      return null;
  }
}

/** Was nach der Wahl im Brief steht; `null`, wenn niemand etwas gewaehlt hat (oder die Buchung noch laeuft). */
export function antwortErgebnis(gameState: GameState, item: GameInboxItem, antwort: Antwort | null): AntwortErgebnis | null {
  if (item.source === WUNSCH_QUELLE) return wunschErgebnis(gameState, item, antwort);
  if (item.source === KI_KREDIT_ANFRAGE_QUELLE) return kreditErgebnis(gameState, item);
  if (item.source === AUSLANDS_ANGEBOT_QUELLE) return auslandsErgebnis(gameState, item);
  if (item.source === ANGEBOT_QUELLE) return angebotErgebnis(gameState, item, antwort);
  return null;
}
