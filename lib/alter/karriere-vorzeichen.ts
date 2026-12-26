/**
 * KARRIERE-VORZEICHEN (26.12., Spur Menschen M11b, Bauplan Gesamtkonzept; Doku docs/regeln/menschen.md). Zu Saisonbeginn sagen aeltere Spieler,
 * dass sie uebers Karriereende nachdenken; der Klub antwortet (grosse Saison versprechen, Ersatz suchen, abwarten). Zur Saisonmitte bekommt
 * der eigene Klub die Entscheidungen gemeldet.
 *
 * DAS ZEICHEN VERRAET NICHTS: wer es bekommt, haengt NUR am sichtbaren Alter, nie am verdeckten Karriereende-Alter; auch der Text haengt nicht
 * daran. Zur Saisonmitte heisst es bei "haengt ein Jahr dran" und bei "ist noch gar nicht so weit" wortgleich "macht weiter", und wer ohne
 * Vorzeichen weitermacht, wird gar nicht erwaehnt. Diese Datei liest `karriereEnde` und `chance` deshalb nie.
 *
 * Brief und Meldung laufen ueber das Ereignisbuch (vorhandenes Postfach). `nachtrag`: sie belegen keinen Platz im Brief-Takt.
 */
import { lebenslaufFuerSpieler, lebenslaufAlter } from "@/lib/alter/lebenslauf";
import { KARRIERE_TEIL, VORZEICHEN_NR, istVorzeichenWahl, vorzeichenDerSaison, type VorzeichenWahl } from "@/lib/alter/karriere-vorzeichen-lesen";
import type { GameState, KarriereVorzeichen, Player, Team } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { NUTZEN, WICHTIGKEIT_WORT, haltungVon, wichtigkeitVon, type Wichtigkeit } from "@/lib/ereignisse/charakter";
import { kader, saat } from "@/lib/ereignisse/helfer";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { karriereEndeAktivFuer } from "@/lib/resolve/karriere-ende";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { MenschenKontext } from "@/lib/season/menschen/kontext";

/** Regler. Werte sind Vorschlaege und ungemessen (die Wirkung aufs Zusatzjahr steht in `KARRIERE_ZAHLEN.grosseSaison`). */
export const VORZEICHEN_ZAHLEN = {
  /** Ab diesem (sichtbaren) Alter kommt das Zeichen. */
  abAlter: 33,
  /** Zugesagte Einsaetze als Anteil der Spieltage bis zur Saisonmitte. */
  einsatzAnteil: 0.6,
  moralZusage: 3,
  moralGehalten: 3,
  moralErsatz: { ergaenzung: -2, stamm: -3, star: -5 } as Record<Wichtigkeit, number>,
  /** Ein KI-Klub sucht Ersatz erst ab dieser Kasse. */
  kiErsatzAbKasse: 15,
} as const;

const SAETZE: ReadonlyArray<(name: string) => string> = [
  (name) => `Beim Auslaufen nach dem Training sagt ${name}: „Ich frage mich in letzter Zeit, wie lange ich das noch will.“`,
  (name) => `${name} hat dich zur Seite genommen: „Die Knochen melden sich. Ich denke übers Karriereende nach.“`,
  (name) => `„Entschieden ist nichts“, sagt ${name}. „Aber ich überlege, wie lange das noch gehen soll.“`,
  (name) => `${name} sitzt nach dem Spiel lange allein in der Kabine. Auf deine Frage kommt: „Ich denke übers Karriereende nach.“`,
];

/** Ein Satz aus den Wesenszuegen: wie der Spieler zum Warten steht. */
function charakterSatz(player: Player, name: string): string | null {
  const { haltung } = haltungVon(player, "vertroesten");
  if (haltung === "stoert") return `Nur zuschauen will ${name} dabei ganz sicher nicht.`;
  if (haltung === "mag") return `${name} wirkt dabei ganz bei sich.`;
  return null;
}

function optionen(input: { player: Player; name: string; wichtigkeit: Wichtigkeit; spieltage: number }): EreignisOption[] {
  const { player, name, wichtigkeit, spieltage } = input;
  const einsaetze = Math.max(1, Math.round(spieltage * VORZEICHEN_ZAHLEN.einsatzAnteil));
  return [
    {
      id: "letzte_saison",
      label: "Eine große Saison versprechen",
      detail: `Du sagst ${name}, dass diese Saison auf dem Feld stattfindet.`,
      folgen: [
        { art: "zusage", spielerId: player.id, wer: name, einsaetze, spieltage, gehalten: VORZEICHEN_ZAHLEN.moralGehalten, gebrochen: NUTZEN.zusageGebrochen[wichtigkeit] },
        { art: "moral", spielerIds: [player.id], punkte: VORZEICHEN_ZAHLEN.moralZusage, wer: name, grund: "du setzt auf diese Saison" },
      ],
    },
    {
      id: "ersatz",
      label: "Ersatz suchen",
      detail: "Du siehst dich schon nach Nachfolgern um. In der Kabine bleibt das nicht lange geheim.",
      folgen: [
        { art: "suchauftrag", spielerId: player.id, wer: name, className: player.className },
        { art: "moral", spielerIds: [player.id], punkte: VORZEICHEN_ZAHLEN.moralErsatz[wichtigkeit], wer: name, grund: "merkt, dass du schon weiterplanst" },
      ],
    },
    { id: "abwarten", label: "Abwarten", detail: "Du lässt die Sache reifen.", folgen: [] },
  ];
}

/** KI-Klubs: Stars bekommen die grosse Saison (die spielen ohnehin), sonst Ersatz, wenn Geld da ist. Delegierte Menschen: die KI verspricht nie. */
function kiWahl(recht: "delegiert" | "ki", wichtigkeit: Wichtigkeit, team: Team): VorzeichenWahl {
  if (recht === "delegiert") return "abwarten";
  if (wichtigkeit === "star") return "letzte_saison";
  return (team.cash ?? 0) >= VORZEICHEN_ZAHLEN.kiErsatzAbKasse ? "ersatz" : "abwarten";
}

function regelnAktiv(gameState: GameState, matchdayId?: string): boolean {
  return (
    menschenTeilAktiv(gameState, KARRIERE_TEIL, matchdayId) &&
    ereignisseAktivFuer(gameState) &&
    karriereEndeAktivFuer(gameState as never) &&
    alterRegelFuer(gameState as never) === "neu"
  );
}

function verteileVorzeichen(gameState: GameState, kontext: MenschenKontext): GameState {
  const mitte = mittelSpieltagNummer(gameState);
  const naechster = kontext.naechster;
  // Einmal je Saison, und nur solange bis zur Saisonmitte noch Spiele liegen.
  if (mitte == null || naechster == null || naechster > mitte - 2 || vorzeichenDerSaison(gameState).length > 0) return gameState;
  const saisonNummer = getCurrentSeasonNumber(gameState);
  if (saisonNummer == null) return gameState;
  const seasonId = aktuelleSaisonId(gameState);
  const matchdayId = gameState.season.matchdayIds?.[naechster - 1] ?? "";
  const spieltage = mitte - naechster;

  let stand = gameState;
  const neu: KarriereVorzeichen[] = [];
  for (const team of [...gameState.teams].sort((a, b) => a.teamId.localeCompare(b.teamId))) {
    const recht = antwortRechtVon(gameState, team);
    for (const { id, name, player } of kader(gameState, team.teamId).sort((a, b) => a.id.localeCompare(b.id))) {
      const lauf = lebenslaufFuerSpieler(gameState, id);
      if (!lauf) continue;
      const alter = lebenslaufAlter(lauf, saisonNummer);
      if (alter < VORZEICHEN_ZAHLEN.abAlter) continue;
      const wichtigkeit = wichtigkeitVon(gameState, team.teamId, id);
      const zusatz = charakterSatz(player, name);
      const eintrag: EreignisEintrag = {
        id: `${seasonId}:${naechster}:${team.teamId}:${VORZEICHEN_NR}:${id}`,
        katalogNr: VORZEICHEN_NR,
        ebene: "spieler",
        absender: "kabine",
        art: "brief",
        pflicht: false,
        nachtrag: true,
        platz: "nachtrag",
        teamId: team.teamId,
        spielerId: id,
        seasonId,
        spieltag: naechster,
        matchdayId,
        titel: `${name} denkt übers Karriereende nach`,
        text: [
          SAETZE[saat(`${kontext.saveId}|${seasonId}|${id}|vorzeichen`) % SAETZE.length]!(name),
          [`Entschieden ist noch nichts. Zur Saisonmitte erfährst du, wie es aussieht.`, zusatz].filter(Boolean).join(" "),
        ],
        kacheln: [
          { label: "Alter", wert: String(alter) },
          { label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeit] },
        ],
        optionen: optionen({ player, name, wichtigkeit, spieltage }),
        standardOptionId: "abwarten",
        fristSpieltage: 2,
      };
      stand = mitEreignisBuch(stand, [...ereignisEintraege(stand), eintrag]);
      let wahl: VorzeichenWahl | undefined;
      if (recht !== "mensch") {
        wahl = kiWahl(recht, wichtigkeit, team);
        stand = beantworteEreignis(stand, { eintragId: eintrag.id, optionId: wahl, von: "ki", saveId: kontext.saveId, spieltag: naechster }).gameState;
        // KI-Briefe bleiben klein (Spielstand-Groesse), wie im Brief-Takt.
        if (recht === "ki") {
          stand = mitEreignisBuch(
            stand,
            ereignisEintraege(stand).map((e) => {
              if (e.id !== eintrag.id) return e;
              const { text: _text, kacheln: _kacheln, optionen: _optionen, ...schlank } = e;
              return schlank;
            }),
          );
        }
      }
      neu.push({ seasonId, matchdayId, teamId: team.teamId, playerId: id, ...(wahl ? { wahl } : {}) });
    }
  }
  if (neu.length === 0) return gameState;
  // Nur die laufende Saison behalten.
  return { ...stand, seasonState: { ...stand.seasonState, karriereVorzeichen: neu } };
}

/** Antworten der Menschen (und Standardantworten nach Fristablauf) ans Vorzeichen schreiben, damit sie den Brief ueberleben. */
function merkeAntworten(gameState: GameState): GameState {
  const seasonId = aktuelleSaisonId(gameState);
  const briefe = ereignisEintraege(gameState).filter((e) => e.katalogNr === VORZEICHEN_NR && e.seasonId === seasonId);
  let geaendert = false;
  const liste = (gameState.seasonState.karriereVorzeichen ?? []).map((v) => {
    if (v.wahl || v.seasonId !== seasonId) return v;
    const option = briefe.find((e) => e.teamId === v.teamId && e.spielerId === v.playerId)?.antwort?.optionId;
    if (!istVorzeichenWahl(option)) return v;
    geaendert = true;
    return { ...v, wahl: option };
  });
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, karriereVorzeichen: liste } } : gameState;
}

/** Der Schritt nach dem Spieltag: rein, ohne Teil dieselbe Referenz. */
export function karriereVorzeichenNachSpieltag(gameState: GameState, kontext: MenschenKontext): GameState {
  if (!regelnAktiv(gameState, kontext.matchdayId)) return gameState;
  return verteileVorzeichen(merkeAntworten(gameState), kontext);
}

const aufzaehlung = (namen: string[]) => (namen.length < 2 ? namen.join("") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`);

/**
 * SAISONMITTE: eine Meldung je eigenem Klub (auch delegiert), direkt nachdem die Entscheidungen gefallen sind, also noch vor dem Fenster.
 * Genannt werden alle mit Karriereende und alle mit Vorzeichen. Idempotent.
 */
export function meldeKarriereEntscheidungen(gameState: GameState): GameState {
  const buch = gameState.seasonState.karriereBuch;
  if (!regelnAktiv(gameState) || !buch || buch.seasonId !== gameState.season.id) return gameState;
  const seasonId = aktuelleSaisonId(gameState);
  const spieltag = Math.min(buch.spieltag + 1, gameState.season.matchdayIds?.length || buch.spieltag + 1);
  const enden = new Set(buch.entscheidungen.filter((e) => e.ende).map((e) => e.playerId));
  let stand = gameState;
  for (const team of gameState.teams) {
    if (antwortRechtVon(gameState, team) === "ki") continue;
    const id = `${seasonId}:${team.teamId}:${VORZEICHEN_NR}:mitte`;
    if (ereignisEintraege(stand).some((e) => e.id === id)) continue;
    const spieler = kader(stand, team.teamId).sort((a, b) => a.name.localeCompare(b.name));
    const gemeldet = new Set(vorzeichenDerSaison(stand).map((v) => v.playerId));
    const gehen = spieler.filter((p) => enden.has(p.id));
    const bleiben = spieler.filter((p) => !enden.has(p.id) && gemeldet.has(p.id));
    if (gehen.length === 0 && bleiben.length === 0) continue;
    const namenGehen = aufzaehlung(gehen.map((p) => p.name));
    const namenBleiben = aufzaehlung(bleiben.map((p) => p.name));
    const text: string[] = [];
    if (gehen.length) text.push(`Am Ende dieser Saison ${gehen.length === 1 ? "steht" : "stehen"} ${namenGehen} vor dem Karriereende. Bis dahin ${gehen.length === 1 ? "bleibt" : "bleiben"} ${namenGehen} im Kader. Zeit, an die Nachfolge zu denken.`);
    if (bleiben.length) text.push(`${gehen.length ? "" : "Rückmeldung zur Saisonmitte: "}${namenBleiben} ${bleiben.length === 1 ? "macht" : "machen"} weiter.`);
    stand = mitEreignisBuch(stand, [
      ...ereignisEintraege(stand),
      {
        id,
        katalogNr: VORZEICHEN_NR,
        ebene: "spieler",
        absender: "kabine",
        art: "bericht",
        pflicht: false,
        nachtrag: true,
        platz: "nachtrag",
        teamId: team.teamId,
        spielerId: gehen.length + bleiben.length === 1 ? (gehen[0] ?? bleiben[0])!.id : null,
        seasonId,
        spieltag,
        matchdayId: stand.season.matchdayIds?.[spieltag - 1] ?? "",
        titel: gehen.length ? `Karriereende: ${namenGehen}` : `${namenBleiben} ${bleiben.length === 1 ? "macht" : "machen"} weiter`,
        text,
        standardOptionId: null,
        fristSpieltage: null,
      },
    ]);
  }
  return stand;
}
