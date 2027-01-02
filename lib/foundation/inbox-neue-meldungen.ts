/**
 * NEUE MELDUNGSARTEN DES POSTFACHS (Chris, 21.11., Entscheidung 4): Wieder einsetzbar, Moral gekippt, Vorstand-Freigabe.
 *
 * Alle drei sind aus Daten abgeleitet, die der Spielstand ohnehin führt, und brauchen keinen neuen Zustand:
 *  - Wieder einsetzbar: `getPlayerAvailabilityView` meldet „recovering", sobald die Ausfallzeit vorbei ist (der erste Spieltag
 *    zurück; das Erholungsfenster ist genau einen Spieltag lang).
 *  - Moral gekippt: `PlayerMoraleState.vorher` ist der Wert vor der Fortschreibung dieses Spieltags; fällt er dabei unter eine
 *    Stufe (80/60/40/20, `moralStufe`), entsteht die Meldung.
 *  - Vorstand-Freigabe: `resolveVorstandFreigabe`; die Prozentzahl steckt in der Kennung, ändert sich die Stufe, ist es eine
 *    neue (ungelesene) Meldung.
 *
 * Interesse an einem Spieler (KI-Merkliste, 21.11.): ein KI-Team hat einen Spieler dieses Teams auf seine Merkliste gesetzt
 *    (`seasonState.transferWishlist`-Eintraege mit `ki`, `lib/ai/ki-merkliste.ts`; bewertet mit derselben Kaufnutzen-Funktion wie die KI-Käufe). Die Stufe
 *    steckt in der Kennung: steigt sie, ist es eine neue (ungelesene) Meldung; bleibt sie, bleibt es dieselbe, nie je Spieltag
 *    eine neue. Reine Info (Im Blick behalten), hält nie einen Spieltag auf. Sie nennt nur das KI-Team, den Grund seines Bedarfs
 *    und die Stufe, keine verdeckten Werte fremder Spieler (die Meldung betrifft einen eigenen Spieler).
 *
 * Reine Funktionen, kein React. Aufgerufen von `buildTeamTasks` in `game-inbox-service.ts`.
 */
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { klubWerte, kurzmeldung } from "@/lib/text/kurzmeldung";
import { ZUSAGE_GEPLATZT_KENNUNG } from "@/lib/market/kauf-zusage";
import { kaderAmWechselAktiv, kaderBewegungenFuer, kaderWechselHinweis } from "@/lib/market/erwarteter-kader";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { kassenPrognose, saisonKreditFaellig, saisonKrediteDerSaison, saisonKreditVorschlag } from "@/lib/finance/saison-kredit";
import { verkaufsWarnung } from "@/lib/market/ki-direkt-ausland";
import { ereignisMoralSeitSpieltag } from "@/lib/ereignisse/buch";
import type { GameInboxItem, GameState, KiMerklisteEintrag, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { hatKiMerkliste, kiInteresseAnSpieler } from "@/lib/ai/ki-merkliste-lesen";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { vorstandStufenFuer, resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { kassensturzText } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import {
  KI_KREDIT_ANFRAGE_QUELLE,
  kiKreditAnfrageHoverDaten,
  kiKreditAnfrageTexte,
  kiKreditAnfragenFuerGeber,
} from "@/lib/finance/ki-kredit-anfrage-lesen";
import { klemmeMoral, moralStufe } from "@/lib/morale/moral-anzeige";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { AUSLANDS_ANGEBOT_QUELLE, auslandsAngebotHoverDaten, auslandsAngebotTexte, auslandsAngeboteFuerTeam } from "@/lib/schatten/auslands-lesen";
import { buildKiDraftClaudeDeckelMeldung } from "@/lib/foundation/inbox-ki-draft-claude";
import { buildAbstiegsKlauselMeldung } from "@/lib/foundation/inbox-abstiegsklausel";
import { buildAufstiegPlayoffMeldung } from "@/lib/foundation/inbox-aufstieg-playoff";
import { buildAngebotMeldungen } from "@/lib/foundation/inbox-angebote";
import { buildKlubGespraechMeldungen } from "@/lib/foundation/inbox-klubgespraech";
import { buildLeiheMeldungen } from "@/lib/foundation/inbox-leihe";
import { buildSelbstAngebotMeldungen } from "@/lib/foundation/inbox-selbstangebote";
import { buildVorvertragMeldungen } from "@/lib/foundation/inbox-vorvertraege";
import { buildKaderLageMeldungen } from "@/lib/foundation/inbox-kader-lage";
import { buildAbschlussMeldungen } from "@/lib/foundation/inbox-abschluss";
import { scoutAuftraegeAktivFuer, scoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import { scoutGeruchtText } from "@/lib/scouting/scout-geruechte-text";
import { zinsProzent } from "@/lib/finance/zinsen";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";

type NeueMeldungenInput = {
  saveId: string;
  gameState: GameState;
  team: Team;
  roster: RosterEntry[];
  playerById: Map<string, Player>;
  controlMode: string;
  createdAt: string;
};

function spieltagLabel(gameState: GameState, matchdayId: string | null | undefined) {
  if (!matchdayId) return null;
  const index = gameState.season.matchdayIds?.findIndex((entry) => entry === matchdayId) ?? -1;
  return index >= 0 ? `Spieltag ${index + 1}` : null;
}

function basis(input: NeueMeldungenInput) {
  return {
    saveId: input.saveId,
    seasonId: input.gameState.season.id,
    matchday: input.gameState.matchdayState.matchdayId,
    teamId: input.team.teamId,
    createdAt: input.createdAt,
    status: "open" as const,
  };
}

/** Spieler, die nach der Verletzung wieder aufstellbar sind. Nach der Regel vom 18.11.: erst jetzt wieder einsetzbar. */
export function buildWiederEinsetzbarMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  const matchdayId = input.gameState.matchdayState.matchdayId;
  const items: GameInboxItem[] = [];
  for (const entry of input.roster) {
    const spieler = input.playerById.get(entry.playerId);
    if (!spieler) continue;
    const sicht = getPlayerAvailabilityView(input.gameState, entry.playerId, input.team.teamId, matchdayId);
    if (sicht.injuryStatus !== "recovering" || sicht.isUnavailable) continue;
    const bis = spieltagLabel(input.gameState, sicht.injuryUntilMatchday);
    items.push({
      ...basis(input),
      itemId: `player_return:${input.saveId}:${input.gameState.season.id}:${input.team.teamId}:${entry.playerId}:${sicht.injuredAtMatchdayId ?? "x"}`,
      playerId: entry.playerId,
      category: "news",
      severity: "info",
      title: `Wieder einsetzbar: ${spieler.name}`,
      description: kurzmeldung("zurueck", `zurueck:${entry.playerId}:${sicht.injuredAtMatchdayId ?? "x"}`, { name: spieler.name, bis: bis ? ` (fehlte bis ${bis})` : "" }),
      ctaLabel: "Zur Taktik",
      targetView: "lineup",
      targetParams: { team: input.team.teamId, player: entry.playerId },
      source: "player_return",
    });
  }
  return items;
}

/** Moral ist unter eine Stufe gefallen (80/60/40/20). Anstiege und Bewegungen innerhalb einer Stufe bleiben still. */
export function buildMoralGekippt(input: NeueMeldungenInput): GameInboxItem[] {
  const items: GameInboxItem[] = [];
  const rosterIds = new Set(input.roster.map((entry) => entry.playerId));
  for (const moral of input.gameState.playerMoraleState ?? []) {
    if (moral.teamId !== input.team.teamId || !rosterIds.has(moral.playerId) || !moral.vorher) continue;
    const jetzt = moralStufe(moral.morale);
    const frueher = moralStufe(moral.vorher.morale);
    if (jetzt.index <= frueher.index) continue;
    const spieler = input.playerById.get(moral.playerId);
    if (!spieler) continue;
    const schlimmsterGrund = [...(moral.reasons ?? [])].sort((a, b) => a.valueDelta - b.valueDelta)[0];
    // Kommt mindestens die Haelfte des Abfalls aus frisch beantworteten Ereignis-Briefen, ist das der Grund.
    const ereignis = ereignisMoralSeitSpieltag(input.gameState, moral.playerId);
    const ausEreignis = ereignis.titel != null && -ereignis.punkte >= (moral.vorher.morale - moral.morale) / 2;
    const grund = ausEreignis
      ? ` Größter Abzug: ${ereignis.marketingAktion ? "die Marketing-Aktion" : "deine Antwort auf"} „${ereignis.titel}“.`
      : schlimmsterGrund && schlimmsterGrund.valueDelta < 0
        ? ` Größter Abzug: ${schlimmsterGrund.label}.`
        : "";
    items.push({
      ...basis(input),
      itemId: `moral_gekippt:${input.saveId}:${input.gameState.season.id}:${input.team.teamId}:${moral.playerId}:${moral.vorher.matchdayId}:${jetzt.id}`,
      playerId: moral.playerId,
      category: "warning",
      severity: jetzt.index >= 3 ? "warning" : "info",
      title: `Moral gekippt: ${spieler.name} ist ${jetzt.wort}`,
      description: `${kurzmeldung("moral", `moral:${moral.playerId}:${moral.vorher.matchdayId}:${jetzt.id}`, {
        name: spieler.name,
        jetzt: Math.round(klemmeMoral(moral.morale)),
        vorher: Math.round(klemmeMoral(moral.vorher.morale)),
        wortVorher: frueher.wort,
        wortJetzt: jetzt.wort,
      })}${grund}`,
      ctaLabel: "Spieler ansehen",
      targetView: "trainingCompact",
      targetParams: { team: input.team.teamId, player: moral.playerId },
      source: "moral_gekippt",
    });
  }
  return items;
}

/** Der Vorstand gibt nicht mehr alles frei: sagt, wie viel und was bis zur nächsten Stufe fehlt. */
export function buildVorstandFreigabeMeldung(input: NeueMeldungenInput): GameInboxItem[] {
  const freigabe = resolveVorstandFreigabe(input.gameState, input.team.teamId);
  if (freigabe.grund !== "vertrauen" || freigabe.vertrauen == null || freigabe.anteil >= 1) return [];
  const prozent = Math.round(freigabe.anteil * 100);
  const naechste = [...vorstandStufenFuer(input.gameState)].reverse().find((stufe) => stufe.abVertrauen > (freigabe.vertrauen ?? 0));
  const vertrauen = (Math.round(freigabe.vertrauen * 10) / 10).toString().replace(".", ",");
  const hinweis = naechste
    ? ` Ab ${String(naechste.abVertrauen).replace(".", ",")} wären es ${Math.round(naechste.anteil * 100)} %.`
    : "";
  return [
    {
      ...basis(input),
      itemId: `vorstand_freigabe:${input.saveId}:${input.gameState.season.id}:${input.team.teamId}:${prozent}`,
      category: "finance",
      severity: "info",
      title: `Vorstand: Freigabe ${prozent} %`,
      description: `Mit Vertrauen ${vertrauen} gibt der Vorstand ${prozent} % deines verfügbaren Budgets frei; das Geld bleibt auf dem Konto.${hinweis}`,
      ctaLabel: "Zu den Finanzen",
      targetView: "finances",
      targetParams: { team: input.team.teamId },
      source: "vorstand_freigabe",
    },
  ];
}

/** Kassensturz des Vorstands (13.12.): je Termin eine Meldung aus dem Zustand der Saison (`vorstandBudget[team].baufreigabe.termine`), Info, haelt nie einen Spieltag auf. */
export function buildKassensturzMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  const termine = input.gameState.seasonState.vorstandBudget?.[input.team.teamId]?.baufreigabe?.termine ?? [];
  if (input.gameState.seasonState.vorstandBudget?.[input.team.teamId]?.seasonId !== input.gameState.season.id) return [];
  return termine.map((eintrag) => {
    const { titel, text } = kassensturzText(eintrag);
    return {
      ...basis(input),
      itemId: `baufreigabe:${input.saveId}:${input.gameState.season.id}:${input.team.teamId}:${eintrag.matchdayId}`,
      category: "finance",
      severity: "info",
      title: titel,
      // Mit Freigabe steht der Betrag im Text; ohne Freigabe wechselt die Einleitung.
      description: eintrag.betrag > 0 ? text : kurzmeldung("kassensturz_ohne", `kassensturz:${input.gameState.season.id}:${eintrag.matchdayId}`, { spieltag: eintrag.nachSpieltag, grund: text }),
      ctaLabel: eintrag.betrag > 0 ? "Zu den Gebäuden" : "Zu den Finanzen",
      targetView: eintrag.betrag > 0 ? "facilities" : "finances",
      targetParams: { team: input.team.teamId },
      source: "baufreigabe",
    };
  });
}

/**
 * KI-Kreditanfragen (18.12.): ein KI-Team bittet dieses menschliche Team um einen Kredit (`seasonState.kiKreditAnfragen`, Regel
 * `lib/resolve/ki-kredit-anfrage.ts`). Offen = Handeln-Meldung mit Annehmen/Ablehnen, haelt nie einen Spieltag auf (Info-Schwere);
 * beantwortet oder verfallen liegt sie in „Erledigt“. Die Bedingungen stehen in `targetParams`, das Postfach zeigt sie als Kacheln.
 */
export function buildKiKreditAnfrageMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  return kiKreditAnfragenFuerGeber(input.gameState, input.team.teamId).map((anfrage) => {
    const { titel, text } = kiKreditAnfrageTexte(input.gameState, anfrage);
    const offen = anfrage.status === "offen";
    return {
      ...basis(input),
      status: offen ? ("open" as const) : ("done" as const),
      itemId: `${KI_KREDIT_ANFRAGE_QUELLE}:${input.saveId}:${anfrage.anfrageId}`,
      category: "finance" as const,
      severity: "info" as const,
      title: titel,
      description: text,
      ctaLabel: "Zu den Krediten",
      targetView: "finances",
      targetParams: {
        team: input.team.teamId,
        anfrageId: anfrage.anfrageId,
        kreditnehmerId: anfrage.borrowerTeamId,
        ...kiKreditAnfrageHoverDaten(input.gameState, anfrage),
        laufzeit: anfrage.termSeasons,
        rate: anfrage.rateJeSpieltag ?? null,
        anfrageStatus: anfrage.status,
      },
      source: KI_KREDIT_ANFRAGE_QUELLE,
    };
  });
}

const KI_INTERESSE_WIE = { 1: "zur Beobachtung", 2: "mit ernstem Interesse", 3: "als Wunschziel" } as const;

/** Warum das KI-Team schaut, als ganzer Satz (dieselben Angaben wie `kiMerklisteGrund`). */
function kiInteresseSatz(gameState: GameState, eintrag: KiMerklisteEintrag): string {
  const fach = eintrag.disziplinId ? gameState.disciplines?.find((d) => d.id === eintrag.disziplinId)?.name : null;
  if (!fach) return "Es passt dort zur Kaderplanung.";
  if (eintrag.abgedeckt <= 0) return `Für ${fach} fehlt dort noch jemand Solides.`;
  if (eintrag.abgedeckt === 1) return `Für ${fach} gibt es dort erst einen soliden Namen.`;
  return `Für ${fach} soll dort nachgelegt werden.`;
}

/** Höchstzahl Interesse-Meldungen je Team, damit ein begehrter Kader das Postfach nicht flutet. */
const KI_INTERESSE_MELDUNGEN_MAX = 5;

/** Ein KI-Team hat einen Spieler dieses Teams auf der Merkliste. Je Spieler und KI-Team eine Meldung. */
export function buildKiInteresseMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  if (!hatKiMerkliste(input.gameState)) return [];
  const gefunden: Array<{ item: GameInboxItem; stufe: number }> = [];
  for (const entry of input.roster) {
    const spieler = input.playerById.get(entry.playerId);
    if (!spieler) continue;
    for (const { teamId, eintrag } of kiInteresseAnSpieler(input.gameState, entry.playerId)) {
      if (teamId === input.team.teamId) continue;
      const kiTeam = input.gameState.teams.find((team) => team.teamId === teamId);
      if (!kiTeam) continue;
      const seit = spieltagLabel(input.gameState, eintrag.seit);
      gefunden.push({
        stufe: eintrag.stufe,
        item: {
          ...basis(input),
          itemId: `ki_interesse:${input.saveId}:${input.gameState.season.id}:${input.team.teamId}:${entry.playerId}:${teamId}:${eintrag.stufe}`,
          playerId: entry.playerId,
          category: "transfer",
          severity: "info",
          title: `Interesse an ${spieler.name}: ${kiTeam.name}`,
          description: kurzmeldung("interesse", `interesse:${entry.playerId}:${teamId}:${eintrag.stufe}`, {
            ...klubWerte(teamId, kiTeam.name),
            name: spieler.name,
            wie: KI_INTERESSE_WIE[eintrag.stufe],
            seit: seit ? ` seit ${seit}` : "",
            grund: kiInteresseSatz(input.gameState, eintrag),
          }),
          ctaLabel: "Spieler ansehen",
          targetView: "playerProfile",
          targetParams: { team: input.team.teamId, player: entry.playerId },
          source: "ki_interesse",
        },
      });
    }
  }
  return gefunden
    .sort((a, b) => b.stufe - a.stufe || (a.item.itemId < b.item.itemId ? -1 : 1))
    .slice(0, KI_INTERESSE_MELDUNGEN_MAX)
    .map((zeile) => zeile.item);
}

/** Wie viele Gerüchte die Liga-News gleichzeitig zeigen (die jüngsten). */
const SCOUT_GERUECHT_MELDUNGEN_MAX = 3;

/**
 * SCOUTING-AUFTRÄGE (13.12.): EINE Meldung je Spieltag mit allen neuen Funden der eigenen Aufträge, nie eine Meldung je Spieler. Aus dem Stand
 * abgeleitet (`seit` des Funds = letzter Spieltag des Auftrag-Stands), ohne eigenen Zustand. Nennt nur Namen und Bereich, keine verdeckten Werte.
 */
export function buildScoutFundeMeldung(input: NeueMeldungenInput): GameInboxItem[] {
  if (!scoutAuftraegeAktivFuer(input.gameState)) return [];
  const stand = scoutAuftragStand(input.gameState, input.team.teamId);
  const heute = stand.letzterSpieltag;
  if (!heute) return [];
  const neue = new Set<string>();
  for (const auftrag of stand.auftraege) {
    if (auftrag.letzterLauf?.ruhte) continue;
    for (const fund of auftrag.funde) if (fund.seit === heute) neue.add(fund.playerId);
  }
  if (neue.size === 0) return [];
  const namen = [...neue].map((id) => input.playerById.get(id)?.name ?? id);
  const autoWunsch = (input.gameState.seasonState.transferWishlist ?? []).filter((e) => e.teamId === input.team.teamId && e.autoScout?.seit === heute).length;
  const liste = namen.length <= 4 ? namen.join(", ") : `${namen.slice(0, 4).join(", ")} und ${namen.length - 4} weitere`;
  return [
    {
      ...basis(input),
      itemId: `scout_funde:${input.saveId}:${heute}:${input.team.teamId}`,
      category: "transfer",
      severity: "info",
      title: neue.size === 1 ? "Scouting: ein neuer Fund" : `Scouting: ${neue.size} neue Funde`,
      description: `Deine Scouts melden ${liste}.${autoWunsch > 0 ? ` ${autoWunsch === 1 ? "Der beste Fund steht" : `${autoWunsch} Funde stehen`} jetzt am Ende deiner Merkliste.` : ""} Die Fundlisten stehen bei den Aufträgen im Scouting.`,
      ctaLabel: "Scouting öffnen",
      targetView: "scoutingCenterV2",
      targetParams: { team: input.team.teamId },
      source: "scout_funde",
    },
  ];
}

/**
 * LIGA-NEWS (13.12.): Gerüchte über den Suchbereich anderer Teams (`seasonState.scoutGeruechte`). Für alle Teams gleich, nur der Bereich:
 * nie Filter, nie Funde. Das eigene Team bekommt kein Gerücht über sich selbst.
 */
export function buildScoutGeruechtMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  if (!scoutAuftraegeAktivFuer(input.gameState)) return [];
  const geruechte = (input.gameState.seasonState.scoutGeruechte ?? []).filter((g) => g.seasonId === input.gameState.season.id && g.teamId !== input.team.teamId);
  const items: GameInboxItem[] = [];
  for (const gerucht of geruechte.slice(-SCOUT_GERUECHT_MELDUNGEN_MAX).reverse()) {
    const text = scoutGeruchtText(input.gameState, gerucht);
    if (!text) continue;
    items.push({
      ...basis(input),
      itemId: `scout_geruecht:${input.saveId}:${gerucht.id}:${input.team.teamId}`,
      category: "news",
      severity: "info",
      title: text.titel,
      description: text.text,
      ctaLabel: "Team ansehen",
      targetView: "teams",
      targetParams: { team: gerucht.teamId },
      source: "scout_geruecht",
    });
  }
  return items;
}

/**
 * Auslandsangebote (T5 bis T7, 19.12.): ein Klub aus dem Ausland will einen Spieler dieses Teams (`seasonState.auslandsAngebotListe`, Regel
 * `lib/resolve/auslands-angebote.ts`). Offen = Handeln-Meldung mit Annehmen/Ablehnen, haelt nie einen Spieltag auf (Info-Schwere); erledigt
 * oder von der KI beantwortet liegt sie in „Erledigt“. Die Zahlen stehen in `targetParams`, das Postfach zeigt sie als Kacheln.
 */
export function buildAuslandsAngebotMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  return auslandsAngeboteFuerTeam(input.gameState, input.team.teamId).map((angebot) => {
    const daten = auslandsAngebotHoverDaten(input.gameState, angebot);
    const warnung = angebot.status === "offen" ? verkaufsWarnung(input.gameState, input.team.teamId, angebot.playerId) : null;
    const { titel, text } = auslandsAngebotTexte(daten.spieler, angebot, warnung ? null : daten.kaderDanach);
    return {
      ...basis(input),
      status: angebot.status === "offen" ? ("open" as const) : ("done" as const),
      itemId: `${AUSLANDS_ANGEBOT_QUELLE}:${input.saveId}:${angebot.id}`,
      category: "transfer" as const,
      severity: "info" as const,
      playerId: angebot.playerId,
      title: titel,
      description: warnung ? `${text} Achtung: ${warnung}` : text,
      ctaLabel: "Zum Spieler",
      targetView: "playerProfile",
      targetParams: {
        team: input.team.teamId,
        player: angebot.playerId,
        playerId: angebot.playerId,
        angebotId: angebot.id,
        angebotStatus: angebot.status,
        // Rote Briefe (`inbox-rot.ts`): nach diesem Abschluss ist das Verkaufsfenster zu, das Angebot verfaellt.
        ...(angebot.status === "offen" && (mittelSpieltagNummer(input.gameState) ?? Infinity) <= gebuchteSpieltage(input.gameState) ? { fristJetzt: true } : {}),
        ...daten,
        kaderWarnung: warnung,
        // GEGENFORDERUNG (einmal je Angebot): das Postfach schlaegt 15 % mehr vor; danach steht hier, was verlangt wurde.
        ...(angebot.gefordert != null ? { gefordert: angebot.gefordert } : { gegenVorschlag: Math.round(angebot.betrag * 1.15 * 2) / 2 }),
        kontinent: angebot.kontinentName,
        vertragsEnde: angebot.vertragsEnde,
      },
      source: AUSLANDS_ANGEBOT_QUELLE,
    };
  });
}

/** FESTE VERKÄUFE (22.12.): eine geplatzte Einigung (z. B. weil der Verkauf, an dem sie hing, nicht kam) steht in dieser Saison im Postfach. */
export function buildZusageGeplatztMeldungen(input: NeueMeldungenInput): GameInboxItem[] {
  const anfang = `${ZUSAGE_GEPLATZT_KENNUNG}${input.gameState.season.id}--${input.team.teamId}--`;
  return (input.gameState.logs ?? [])
    .filter((log) => log.id.startsWith(anfang))
    .map((log) => ({
      ...basis(input),
      itemId: `${log.id}:${input.saveId}`,
      category: "transfer" as const,
      severity: "warning" as const,
      title: "Zugesagter Wechsel geplatzt",
      description: log.message,
      ctaLabel: "Zum Markt",
      targetView: "transfermarkt",
      targetParams: { team: input.team.teamId },
      source: "kauf_zusage",
    }));
}

/** Quelle der Meldung zur Kasse im Minus. */
export const KASSE_MINUS_QUELLE = "kasse_minus";

/**
 * Kasse im Minus (Stempel `abgangsRegeln`): einen Notkredit bekommt nur noch die KI von selbst, der Mensch bekommt diese Meldung mit dem Weg zum
 * Kredit. Sie steht, solange die Kasse im Minus ist, und haelt keinen Spieltag auf.
 */
export function buildKasseMinusMeldung(input: NeueMeldungenInput): GameInboxItem[] {
  const { gameState, team } = input;
  if (!abgangsRegelnAktivFuer(gameState)) return [];
  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === team.teamId)?.cash ?? 0;
  if (kasse >= -0.01) return [];
  const dispo = zinsSaetzeFuer(gameState)?.dispo ?? null;
  const kontrolle = getTeamControlSettings(gameState, team.teamId);
  if (kontrolle && isBereichDelegiert(kontrolle, "transfers")) return [];
  return [
    {
      ...basis(input),
      itemId: `${KASSE_MINUS_QUELLE}:${input.saveId}:${gameState.season.id}:${team.teamId}`,
      category: "finance",
      severity: "warning",
      title: "Deine Kasse ist im Minus",
      description: `Dir fehlen ${(-kasse).toFixed(1).replace(".", ",")} C. Du bekommst keinen Kredit von selbst: nimm unter Kredite einen auf oder verkaufe einen Spieler.${dispo != null ? ` Solange die Kasse im Minus ist, kostet das Strafzinsen (${zinsProzent(dispo)} je Saison, je Spieltag gebucht).` : ""}`,
      ctaLabel: "Kredit aufnehmen",
      targetView: "credits",
      targetParams: { team: team.teamId },
      source: KASSE_MINUS_QUELLE,
    },
  ];
}

/** Quelle der Meldung zum Kader am Wechseltag. */
export const KADER_WECHSEL_QUELLE = "kader_wechsel";

/**
 * KADER_AM_WECHSEL (22.12.): nach den zugesagten Wechseln haette das Team zu wenige Spieler. Die Meldung nennt die Frist zum Auffuellen, steht, bis
 * genug zugesagt oder vorgemerkt ist, und haelt keinen Spieltag auf. Wer die Transfers an die KI gegeben hat, bekommt sie nicht.
 */
export function buildKaderWechselMeldung(input: NeueMeldungenInput): GameInboxItem[] {
  const { gameState, team } = input;
  if (!kaderAmWechselAktiv(gameState) || gameState.seasonState.leagueSetupStatus === "in_progress") return [];
  const kontrolle = getTeamControlSettings(gameState, team.teamId);
  if (kontrolle && isBereichDelegiert(kontrolle, "transfers")) return [];
  const bewegung = kaderBewegungenFuer(gameState, team.teamId);
  // Nur wegen eines Wechsels, der noch bevorsteht: ein heute schon kleiner Kader hat eigene Meldungen.
  if (bewegung.abgaenge.length + bewegung.vielleicht.length === 0) return [];
  const hinweis = kaderWechselHinweis(gameState, team.teamId);
  if (!hinweis) return [];
  return [
    {
      ...basis(input),
      itemId: `${KADER_WECHSEL_QUELLE}:${input.saveId}:${gameState.season.id}:${team.teamId}`,
      category: "transfer",
      severity: "warning",
      title: "Nach dem Wechsel zu wenige Spieler",
      description: hinweis,
      ctaLabel: "Zum Transfermarkt",
      targetView: "marketV2",
      targetParams: { team: team.teamId },
      source: KADER_WECHSEL_QUELLE,
    },
  ];
}

/** SAISON_KREDIT (22.12.): die Vorschau zeigt bis Saisonende ins Minus. Einmal je Saison (und je weiterem Saison-Kredit), mit dem Vorschlag in ganzen C. */
export function buildSaisonKreditWarnung(input: NeueMeldungenInput): GameInboxItem[] {
  const { gameState, team } = input;
  if (!saisonKreditAktivFuer(gameState) || gameState.seasonState.leagueSetupStatus === "in_progress") return [];
  const prognose = kassenPrognose(gameState, team.teamId);
  if (!saisonKreditFaellig(gameState, team.teamId, prognose)) return [];
  const vorschlag = saisonKreditVorschlag(gameState, team.teamId, prognose);
  if (!vorschlag) return [];
  const c = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")} C`;
  const ende = prognose.ende == null ? "" : `, danach ${prognose.ende >= 0 ? "steigt sie auf" : "steht sie bei"} ${c(prognose.ende)}`;
  return [
    {
      ...basis(input),
      itemId: `saison_kredit:${input.saveId}:${gameState.season.id}:${team.teamId}:${saisonKrediteDerSaison(gameState, team.teamId).length}`,
      category: "finance",
      severity: "warning",
      title: "Deine Kasse rutscht vor Saisonende ins Minus",
      description: `Bis zur Schlussabrechnung rutscht die Kasse bis auf ${c(vorschlag.tief)}${ende}. Ein Kredit über ${vorschlag.betrag} C (${vorschlag.laufzeit} Saisons) deckt das auf einmal. Es wird nichts automatisch aufgenommen.`,
      ctaLabel: "Zu den Finanzen",
      targetView: "finances",
      targetParams: { team: team.teamId },
      source: "saison_kredit",
    },
  ];
}

export function buildNeueMeldungenFuerTeam(input: NeueMeldungenInput): GameInboxItem[] {
  if (input.controlMode !== "manual") return [];
  return [
    ...buildAbschlussMeldungen(input),
    ...buildKasseMinusMeldung(input),
    ...buildKaderWechselMeldung(input),
    ...buildKiDraftClaudeDeckelMeldung(input),
    ...buildAufstiegPlayoffMeldung(input),
    ...buildAbstiegsKlauselMeldung(input),
    ...buildWiederEinsetzbarMeldungen(input),
    ...buildMoralGekippt(input),
    ...buildVorstandFreigabeMeldung(input),
    ...buildSaisonKreditWarnung(input),
    ...buildKassensturzMeldungen(input),
    ...buildKiKreditAnfrageMeldungen(input),
    ...buildAuslandsAngebotMeldungen(input),
    ...buildZusageGeplatztMeldungen(input),
    ...buildAngebotMeldungen(input),
    ...buildKlubGespraechMeldungen(input),
    ...buildLeiheMeldungen(input),
    ...buildSelbstAngebotMeldungen(input),
    ...buildVorvertragMeldungen(input),
    ...buildKaderLageMeldungen(input),
    ...buildKiInteresseMeldungen(input),
    ...buildScoutFundeMeldung(input),
    ...buildScoutGeruechtMeldungen(input),
  ];
}
