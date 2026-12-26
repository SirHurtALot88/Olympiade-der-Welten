/**
 * TEAM-EREIGNISSE (22.12., Katalog docs/design/ereignis-katalog-21-12.md, Ebene Team T01 bis T31, nur Ampel „sicher“).
 * Gleiche Bauweise wie `katalog.ts`: jede Vorlage findet ihren Anlass im Spielstand oder liefert `null`. Kein Zufall ausser der festen Saat.
 *
 * Abweichungen vom Katalog:
 *   T01/T02  die Folgen fuer die beiden Spieler haengen an Charakter und Wichtigkeit (Chris 22.12.), der Katalogwert ist der Stammspieler.
 *   T02      „Beide zum Sondertraining“ heisst „Klare Ansage an beide“, weil es kein Sondertraining gibt.
 *   T10/T29  ein Kapitaenswechsel ist der echte Wechsel mit seinem Moralpreis (+6 Binde, Abgesetzter, Kader −3 fuer zwei Spieltage).
 *   T12      „Ziel senken lassen“ entfaellt: Vorstandsziele lassen sich nicht nachtraeglich aendern.
 *   T18      das Versprechen heisst „bis Spieltag X kommt ein Neuer“ (Transferfenster; Vertragslose gehen immer), ab Staerke des Verkauften minus 5.
 *   alle     ohne Antwort ist nie die beste Wahl (22.12.): T02, T10, T12, T19, T29 haben dafuer eine eigene Standardantwort, T05 und T06 ebenso.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand, ligaRaenge } from "@/lib/arena/arena-stand";
import { eintragVon, beziehungsWert, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { wichtigkeitVon, type Wichtigkeit } from "@/lib/ereignisse/charakter";
import { ereignisEintraege, halbserieVon } from "@/lib/ereignisse/buch";
import { aufgestelltAm, kader, kassenKachel, moralVon, saat, STADT, teamName, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { traitsVon } from "@/lib/market/kaderrolle";
import { staerkeVon } from "@/lib/marktwert/marktwert-spielstand";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { formToStufe } from "@/lib/morale/form-moral-modifikator";
import { gespeicherterKapitaen, kapitaensBindeFuer, anzahlGebuchterSpieltage } from "@/lib/morale/kapitaens-binde";
import { buildCaptainRecordForPlayer } from "@/lib/morale/team-captain-service";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import { buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";

const ZUSCHAUER = "an die Zuschauer";
const ZAHLWORT = ["Null", "Eine", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Elf", "Zwölf"];
const niederlagenSatz = (n: number) => `${ZAHLWORT[n] ?? n} Niederlagen in Folge`;


/* ---------- Charakter und Wichtigkeit (wie lib/ereignisse/charakter.ts, Anlaesse der Kabine) ---------- */

type TeamAnlass = "gestuetzt" | "zurueckgesetzt" | "aussprache" | "laufen" | "ansage" | "protest";
type Gruende = Partial<Record<string, string>>;

const ANLAESSE_TEAM: Record<TeamAnlass, { mag: Gruende; stoert: Gruende; neutral: string }> = {
  gestuetzt: {
    neutral: "freut sich über die Rückendeckung",
    mag: { ambitious: "will genau diese Rolle", diva: "fühlt sich endlich gesehen", egomaniac: "sieht sich bestätigt", loyal: "dankt es dir" },
    stoert: { timid: "will keine Extrawurst", paranoid: "fragt sich, was dahintersteckt" },
  },
  zurueckgesetzt: {
    neutral: "fühlt sich übergangen",
    mag: { relaxed: "bleibt ruhig, merkt es sich aber", loyal: "hält trotzdem zum Klub", disciplined: "ordnet sich ein", cool: "bleibt dabei ruhig" },
    stoert: {
      ambitious: "nimmt das persönlich",
      diva: "tobt",
      egomaniac: "tobt",
      vindictive: "trägt das lange nach",
      feisty: "geht sofort in den Streit",
      firedup: "kocht vor Wut",
    },
  },
  aussprache: {
    neutral: "setzt sich dazu",
    mag: { caring: "will den Frieden", fair: "hört auch die andere Seite", relaxed: "redet gern darüber", eloquent: "findet die richtigen Worte", altruistic: "will den Frieden", loyal: "will Ruhe im Klub" },
    stoert: { vindictive: "will nicht verzeihen", feisty: "wird dabei nur lauter", diva: "redet nicht auf Augenhöhe", egomaniac: "sieht keinen Fehler bei sich", renegade: "lässt sich nichts vorschreiben" },
  },
  laufen: {
    neutral: "bleibt mit dem Ärger allein",
    mag: { relaxed: "vergisst es schnell", cool: "lässt es abperlen", disciplined: "konzentriert sich aufs Training" },
    stoert: { vindictive: "frisst es in sich hinein", feisty: "legt täglich nach", timid: "traut sich kaum noch in die Kabine", paranoid: "vermutet eine Absprache" },
  },
  ansage: {
    neutral: "schluckt die Ansage",
    mag: { disciplined: "nimmt klare Ansagen an", diligent: "nimmt klare Ansagen an", fair: "sieht den Fehler ein", cool: "bleibt dabei ruhig" },
    stoert: { renegade: "lässt sich nichts sagen", diva: "verträgt keine Kritik", egomaniac: "verträgt keine Kritik", vindictive: "trägt das lange nach", feisty: "widerspricht sofort" },
  },
  protest: {
    neutral: "stellt sich den Fragen ungern",
    mag: { eloquent: "redet gern vor allen", fanfavorite: "hat einen guten Draht zur Kurve", ambitious: "übernimmt Verantwortung", egomaniac: "liebt die große Bühne" },
    stoert: { timid: "hasst solche Auftritte", fainthearted: "hat Angst, etwas Falsches zu sagen", paranoid: "fühlt sich angegriffen", lazy: "will einfach nach Hause" },
  },
};

type JeWichtigkeit = Record<Wichtigkeit, number>;
const w = (ergaenzung: number, stamm: number, star: number): JeWichtigkeit => ({ ergaenzung, stamm, star });

export const MORAL_TEAM: Record<TeamAnlass, Record<"mag" | "neutral" | "stoert", JeWichtigkeit>> = {
  gestuetzt: { mag: w(5, 7, 8), neutral: w(4, 6, 7), stoert: w(2, 3, 4) },
  zurueckgesetzt: { mag: w(-4, -5, -7), neutral: w(-6, -8, -10), stoert: w(-8, -10, -13) },
  aussprache: { mag: w(3, 4, 4), neutral: w(2, 3, 3), stoert: w(-1, -2, -3) },
  laufen: { mag: w(0, 0, -1), neutral: w(-1, -2, -3), stoert: w(-3, -4, -5) },
  ansage: { mag: w(-1, -2, -2), neutral: w(-2, -3, -4), stoert: w(-4, -6, -7) },
  protest: { mag: w(1, 1, 2), neutral: w(-2, -3, -4), stoert: w(-4, -5, -7) },
};

export function teamMoral(gameState: GameState, teamId: string, spieler: KaderSpieler, anlass: TeamAnlass): EreignisFolge {
  const a = ANLAESSE_TEAM[anlass];
  const zuege = traitsVon(spieler.player).sort();
  const pro = zuege.filter((z) => a.mag[z]);
  const contra = zuege.filter((z) => a.stoert[z]);
  const haltung = pro.length > contra.length ? "mag" : contra.length > pro.length ? "stoert" : "neutral";
  const grund = haltung === "mag" ? a.mag[pro[0]!]! : haltung === "stoert" ? a.stoert[contra[0]!]! : a.neutral;
  return { art: "moral", spielerIds: [spieler.id], punkte: MORAL_TEAM[anlass][haltung][wichtigkeitVon(gameState, teamId, spieler.id)], wer: spieler.name, grund };
}

/* ---------- Helfer ---------- */

export function beziehungFolge(a: KaderSpieler, b: KaderSpieler, punkte: number): EreignisFolge {
  return { art: "beziehung", paare: [{ a: a.id, b: b.id, punkte }], wer: `${a.name} und ${b.name}:` };
}

function klasseVon(p: Player): string {
  return p.className;
}

/** Kader nach Staerke, beste zuerst. */
export function nachStaerke(gameState: GameState, teamId: string): KaderSpieler[] {
  const vertrag = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, r]));
  return kader(gameState, teamId).sort((a, b) => getPlayerRosterStrength(b.player, vertrag.get(b.id)) - getPlayerRosterStrength(a.player, vertrag.get(a.id)) || a.id.localeCompare(b.id));
}

/** Der Kapitaen (ernannt oder, ohne Ernennung, der Vorschlag). */
export function kapitaenVon(gameState: GameState, teamId: string): KaderSpieler | null {
  const id = gespeicherterKapitaen(gameState, teamId)?.playerId ?? kapitaensBindeFuer(gameState, teamId)?.kapitaen.id ?? null;
  return kader(gameState, teamId).find((p) => p.id === id) ?? null;
}

/** Verlorener Spieltag wie beim „Aufrichten“ des Kapitaens: weniger als die Haelfte der moeglichen Punkte. */
export function verlorenAm(gameState: GameState, teamId: string, spieltag: number): boolean {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId) return false;
  const seasonId = gameState.seasonState.seasonId;
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId).map((r) => r.id));
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((d) => d.teamId === teamId && ids.has(d.matchdayResultId) && typeof d.teamPoints === "number");
  return zeilen.length > 0 && zeilen.reduce((s, d) => s + (d.teamPoints ?? 0), 0) < zeilen.length;
}

export function niederlagenInFolge(gameState: GameState, teamId: string, spieltag: number): number {
  let n = 0;
  for (let t = spieltag - 1; t >= 1 && verlorenAm(gameState, teamId, t); t -= 1) n += 1;
  return n;
}

/** Wie die Kabine zu einem Spieler steht: Schnitt der Beziehungswerte aller Mitspieler auf ihn. */
function rueckhaltInDerKabine(gameState: GameState, teamId: string, playerId: string): number {
  const stand = spielerBeziehungenRegelAktivFuer(gameState) ? spielerBeziehungenVon(gameState) : null;
  const andere = kader(gameState, teamId).filter((p) => p.id !== playerId);
  if (!andere.length) return 0;
  return andere.reduce((s, p) => s + beziehungsWert(eintragVon(stand, p.id, playerId)), 0) / andere.length;
}

/** Wen die Kabine waehlen wuerde: Rueckhalt, bei Gleichstand die Fuehrungsstaerke. */
function kabinenWahl(gameState: GameState, teamId: string, kandidaten: KaderSpieler[]): KaderSpieler | null {
  const wert = (p: KaderSpieler) => ({ r: rueckhaltInDerKabine(gameState, teamId, p.id), f: buildCaptainRecordForPlayer(gameState, teamId, p.player).leadershipScore });
  return (
    [...kandidaten]
      .map((p) => ({ p, ...wert(p) }))
      .sort((a, b) => b.r - a.r || b.f - a.f || a.p.id.localeCompare(b.p.id))[0]?.p ?? null
  );
}

/** Ein Kapitaenswechsel ist nur moeglich, solange er in dieser Saison noch nicht gebraucht wurde. */
function wechselMoeglich(gameState: GameState, teamId: string): boolean {
  return kapitaensProfilAktiv(gameState) && !gespeicherterKapitaen(gameState, teamId)?.wechsel;
}

/** Wechsel wie von Hand (lib/ereignisse/anwenden.ts → setTeamCaptain). */
function kapitaenFolge(neu: KaderSpieler): EreignisFolge {
  return { art: "kapitaen", spielerId: neu.id, wer: neu.name, rolle: "kapitaen" };
}

/** Der Preis eines Wechsels, genau wie ihn die Moral-Rechnung danach nimmt (lib/morale/player-morale-service.ts). */
function wechselPreis(gameState: GameState, neu: KaderSpieler, alt: KaderSpieler | null, verletzt = false): string {
  const teile = ["Wer neu übernimmt, bekommt Moral +6"];
  if (alt && alt.id !== neu.id) {
    const zuege = traitsVon(alt.player);
    const abzug = zuege.some((z) => z === "egomaniac" || z === "diva") ? 15 : zuege.some((z) => z === "ambitious" || z === "eloquent") ? 12 : 5;
    teile.push(verletzt ? `${alt.name} ist enttäuscht, die Binde zu verlieren: Moral −${abzug}` : `${alt.name} verliert durch die Absetzung ${abzug} Moral`);
  }
  if (anzahlGebuchterSpieltage(gameState) > 0) teile.push("der Kader hat zwei Spieltage lang Moral −3");
  return `${teile.join(", ")}.`;
}

/** Rangziel des Vorstands (die eine verbindliche Sportvorgabe „Top N“). */
export function rangZiel(gameState: GameState, teamId: string): number | null {
  for (const o of gameState.seasonState.teamSeasonObjectives ?? []) {
    if (o.teamId !== teamId || o.seasonId !== gameState.season.id || o.category !== "sport" || o.optional) continue;
    const treffer = /^Top (\d+)$/.exec(String(o.targetValue));
    if (treffer) return Number(treffer[1]);
  }
  return null;
}

/* ---------- T01 Platzhirsch ---------- */

const T01: EreignisVorlage = {
  nr: "T01",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId } = ctx;
    const kapitaen = kapitaenVon(gameState, teamId);
    if (!kapitaen) return null;
    const beste = nachStaerke(gameState, teamId).slice(0, 3);
    if (!beste.some((p) => p.id === kapitaen.id)) return null;
    const rivale = beste.find((p) => p.id !== kapitaen.id && klasseVon(p.player) === klasseVon(kapitaen.player));
    if (!rivale) return null;
    const stuetzen = (id: string, er: KaderSpieler, anderer: KaderSpieler): EreignisOption => ({
      id,
      label: `${er.name} stützen`,
      detail: `Du sagst offen, dass ${er.name} hier vorangeht.`,
      folgen: [teamMoral(gameState, teamId, er, "gestuetzt"), teamMoral(gameState, teamId, anderer, "zurueckgesetzt")],
    });
    return {
      spielerId: rivale.id,
      titel: `${kapitaen.name} und ${rivale.name} wollen beide vorangehen`,
      text: [
        `${kapitaen.name} trägt die Binde, ${rivale.name} spielt in derselben Klasse und will auch ganz vorn stehen. Beim Training reden die beiden nur noch das Nötigste miteinander.`,
        "Du kannst dich auf eine Seite stellen, beide an einen Tisch setzen oder abwarten.",
      ],
      kacheln: [
        { label: `Moral ${kapitaen.name}`, wert: String(Math.round(moralVon(gameState, kapitaen.id))) },
        { label: `Moral ${rivale.name}`, wert: String(Math.round(moralVon(gameState, rivale.id))) },
      ],
      optionen: [
        stuetzen("kapitaen", kapitaen, rivale),
        stuetzen("rivale", rivale, kapitaen),
        {
          id: "aussprache",
          label: "Aussprache",
          detail: "Alle drei an einen Tisch, bis alles gesagt ist.",
          folgen: [teamMoral(gameState, teamId, kapitaen, "aussprache"), teamMoral(gameState, teamId, rivale, "aussprache"), beziehungFolge(kapitaen, rivale, 5)],
        },
        {
          id: "laufen",
          label: "Laufen lassen",
          detail: "Das sollen die zwei unter sich regeln.",
          folgen: [teamMoral(gameState, teamId, kapitaen, "laufen"), teamMoral(gameState, teamId, rivale, "laufen"), beziehungFolge(kapitaen, rivale, -5)],
        },
      ],
      standardOptionId: "laufen",
    };
  },
};

/* ---------- T02 Streit ---------- */

const T02: EreignisVorlage = {
  nr: "T02",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (spieltag < 4) return null;
    const tage = [spieltag - 3, spieltag - 2, spieltag - 1].map((t) => aufgestelltAm(gameState, teamId, t));
    if (tage.some((t) => !t)) return null;
    // Hat es in dieser Halbserie schon in der Kabine geknallt (T32), kommt kein zweiter Streit dazu.
    const laenge = gameState.season.matchdayIds?.length || 20;
    if (ereignisEintraege(gameState).some((e) => e.katalogNr === "T32" && e.teamId === teamId && e.seasonId === ctx.seasonId && halbserieVon(e.spieltag, laenge) === ctx.halbserie)) return null;
    const k = kader(gameState, teamId);
    const stimmung = k.length ? k.reduce((s, p) => s + moralVon(gameState, p.id), 0) / k.length : 50;
    const einsaetze = (id: string) => tage.filter((t) => t!.has(id)).length;
    const paare = k
      .filter((p) => !istVerletzt(gameState, p.id, teamId) && einsaetze(p.id) === 0 && (stimmung < 45 || moralVon(gameState, p.id) < 40))
      .flatMap((bank) => k.filter((s) => s.id !== bank.id && klasseVon(s.player) === klasseVon(bank.player) && einsaetze(s.id) >= 2).map((stamm) => ({ bank, stamm })));
    if (!paare.length) return null;
    const { bank, stamm } = [...paare].sort((a, b) => moralVon(gameState, a.bank.id) - moralVon(gameState, b.bank.id) || einsaetze(b.stamm.id) - einsaetze(a.stamm.id) || a.stamm.id.localeCompare(b.stamm.id))[0]!;
    const kapitaen = kapitaenVon(gameState, teamId);
    const schlichter = kapitaen && kapitaen.id !== bank.id && kapitaen.id !== stamm.id ? kapitaen : null;
    const partei = (id: string, er: KaderSpieler, anderer: KaderSpieler): EreignisOption => ({
      id,
      label: `Für ${er.name}`,
      detail: `Du gibst ${er.name} recht, vor der ganzen Kabine.`,
      folgen: [teamMoral(gameState, teamId, er, "gestuetzt"), teamMoral(gameState, teamId, anderer, "zurueckgesetzt"), beziehungFolge(bank, stamm, -5)],
    });
    return {
      spielerId: bank.id,
      titel: `Krach zwischen ${bank.name} und ${stamm.name}`,
      text: [
        `${bank.name} stand in den letzten drei Spieltagen nicht in der Aufstellung, ${stamm.name} aus derselben Klasse schon. Heute ist es in der Kabine laut geworden.`,
        "Jetzt schauen alle, was du machst.",
      ],
      kacheln: [
        { label: `Moral ${bank.name}`, wert: String(Math.round(moralVon(gameState, bank.id))) },
        { label: "Stimmung im Schnitt", wert: String(Math.round(stimmung)) },
      ],
      optionen: [
        {
          id: "schlichten",
          label: schlichter ? `${schlichter.name} schlichten lassen` : "Gemeinsam an einen Tisch",
          detail: schlichter ? `${schlichter.name} trägt die Binde und setzt sich mit beiden hin. Am Ende gibt es einen Handschlag.` : "Beide reden sich aus, am Ende gibt es einen Handschlag.",
          folgen: [
            { art: "moral", spielerIds: [bank.id, stamm.id], punkte: -1, wer: "Beide", grund: "der Handschlag fällt schwer" },
            beziehungFolge(bank, stamm, 5),
          ],
        },
        partei("bank", bank, stamm),
        partei("stamm", stamm, bank),
        {
          id: "ansage",
          label: "Klare Ansage an beide",
          detail: "Schluss damit, und zwar heute.",
          folgen: [teamMoral(gameState, teamId, bank, "ansage"), teamMoral(gameState, teamId, stamm, "ansage"), { art: "vertrauen", punkte: 0.1 }],
        },
        {
          id: "laufen",
          label: "Laufen lassen",
          detail: "Der Streit schwelt weiter.",
          folgen: [teamMoral(gameState, teamId, bank, "laufen"), teamMoral(gameState, teamId, stamm, "laufen"), beziehungFolge(bank, stamm, -5)],
        },
      ],
      standardOptionId: "laufen",
    };
  },
};

/* ---------- T10 Kapitaen in der Kritik ---------- */

const T10: EreignisVorlage = {
  nr: "T10",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!kapitaensProfilAktiv(gameState) || niederlagenInFolge(gameState, teamId, spieltag) < 4) return null;
    const kapitaen = kapitaenVon(gameState, teamId);
    if (!kapitaen || istVerletzt(gameState, kapitaen.id, teamId)) return null;
    const form = gameState.playerFormState?.find((f) => f.playerId === kapitaen.id)?.form;
    if (form == null || formToStufe(form) > -1) return null;
    const k = kader(gameState, teamId);
    const vizeId = gespeicherterKapitaen(gameState, teamId)?.vizePlayerId ?? kapitaensBindeFuer(gameState, teamId)?.vize?.id ?? null;
    const vize = k.find((p) => p.id === vizeId && p.id !== kapitaen.id && !istVerletzt(gameState, p.id, teamId)) ?? null;
    const optionen: EreignisOption[] = [
      {
        id: "stuetzen",
        label: `${kapitaen.name} stützen`,
        detail: "Du stellst dich öffentlich hinter deinen Kapitän.",
        folgen: [
          teamMoral(gameState, teamId, kapitaen, "gestuetzt"),
          { art: "moral", spielerIds: k.filter((p) => p.id !== kapitaen.id).map((p) => p.id), punkte: -1, wer: "Rest des Kaders", grund: "hätte sich etwas geändert gewünscht" },
        ],
      },
    ];
    if (vize && wechselMoeglich(gameState, teamId)) {
      optionen.push({ id: "vize", label: `${vize.name} übernimmt`, detail: `Die Binde geht an den Vize. ${wechselPreis(gameState, vize, kapitaen)}`, folgen: [kapitaenFolge(vize)] });
    }
    if (wechselMoeglich(gameState, teamId)) {
      const gewinner = kabinenWahl(gameState, teamId, [kapitaen, ...(vize ? [vize] : []), ...nachStaerke(gameState, teamId).filter((p) => !istVerletzt(gameState, p.id, teamId) && p.id !== kapitaen.id && p.id !== vize?.id).slice(0, 2)]);
      if (gewinner) {
        optionen.push({
          id: "abstimmen",
          label: "Die Kabine abstimmen lassen",
          detail:
            gewinner.id === kapitaen.id
              ? `So wie die Kabine heute steht, stimmt sie für ${kapitaen.name}.`
              : `So wie die Kabine heute steht, stimmt sie für ${gewinner.name}. ${wechselPreis(gameState, gewinner, kapitaen)}`,
          folgen: gewinner.id === kapitaen.id ? [teamMoral(gameState, teamId, kapitaen, "gestuetzt")] : [kapitaenFolge(gewinner)],
        });
      }
    }
    if (optionen.length < 2) return null;
    optionen.push({
      id: "schweigen",
      label: "Nichts dazu sagen",
      detail: "Du lässt die Frage im Raum stehen.",
      folgen: [
        teamMoral(gameState, teamId, kapitaen, "laufen"),
        { art: "moral", spielerIds: k.filter((p) => p.id !== kapitaen.id).map((p) => p.id), punkte: -1, wer: "Rest des Kaders", grund: "wartet auf ein Wort" },
      ],
    });
    return {
      spielerId: kapitaen.id,
      titel: `${kapitaen.name} steht in der Kritik`,
      text: [
        `${niederlagenSatz(niederlagenInFolge(gameState, teamId, spieltag))}, und ${kapitaen.name} ist selbst nicht in Form. Im Umfeld fragen die Ersten, ob die Binde noch am richtigen Arm sitzt.`,
      ],
      kacheln: [
        { label: "Niederlagen in Folge", wert: String(niederlagenInFolge(gameState, teamId, spieltag)) },
        { label: `Moral ${kapitaen.name}`, wert: String(Math.round(moralVon(gameState, kapitaen.id))) },
      ],
      optionen,
      standardOptionId: "schweigen",
    };
  },
};

/* ---------- T12 Zeichen an den Vorstand ---------- */

const T12: EreignisVorlage = {
  nr: "T12",
  ebene: "team",
  absender: "vorstand",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const laenge = gameState.season.matchdayIds?.length || 20;
    const bis = Math.round(laenge * 0.75);
    if (spieltag < 5 || spieltag > bis - 2) return null;
    const ziel = rangZiel(gameState, teamId);
    const rang = ligaRaenge(gameState).get(teamId)?.rang;
    if (ziel == null || rang == null || rang <= ziel) return null;
    return {
      titel: "Der Vorstand erwartet ein Zeichen",
      text: [
        `Der Vorstand hat die Tabelle gelesen. Ihr steht auf Rang ${rang}, das Saisonziel ist Rang ${ziel}.`,
        "Er will keine Erklärungen, sondern eine Zahl, an der er euch messen kann.",
      ],
      kacheln: [
        { label: "Rang heute", wert: String(rang) },
        { label: "Saisonziel", wert: `Rang ${ziel}` },
      ],
      optionen: [
        {
          id: "zusagen",
          label: `Rang ${ziel} bis Spieltag ${bis} zusagen`,
          detail: "Ein gehaltenes Wort zählt. Ein gebrochenes zählt mehr.",
          folgen: [
            { art: "vertrauen", punkte: 0.2 },
            {
              art: "wette",
              wette: { art: "rang", bisSpieltag: bis, zielRang: ziel, gehalten: 0.2, gebrochen: -0.5 },
              satz: `Zusage Rang ${ziel} nach Spieltag ${bis}: gehalten Vertrauen +0,2, gebrochen −0,5`,
            },
          ],
        },
        { id: "ehrlich", label: "Ehrlich bleiben", detail: "Du versprichst nichts, was du nicht sicher halten kannst.", folgen: [] },
        { id: "schweigen", label: "Nicht antworten", detail: "Der Vorstand wartet auf ein Wort, das nicht kommt.", folgen: [{ art: "vertrauen", punkte: -0.1 }] },
      ],
      standardOptionId: "schweigen",
    };
  },
};

/* ---------- T17 Fan-Protest ---------- */

const T17: EreignisVorlage = {
  nr: "T17",
  ebene: "team",
  absender: "fanblock",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!arenaAktiv(gameState) || spieltag < 5) return null;
    const stand = holeArenaStand(gameState, teamId);
    const rang = ligaRaenge(gameState).get(teamId);
    const serie = niederlagenInFolge(gameState, teamId, spieltag);
    const erwartet = rang && stand.erwartung != null ? Math.round((1 - stand.erwartung) * (rang.n - 1)) + 1 : null;
    const tief = serie >= 4;
    const enttaeuscht = rang && erwartet != null && rang.rang - erwartet >= 5;
    if (!tief && !enttaeuscht) return null;
    const kapitaen = kapitaenVon(gameState, teamId);
    return {
      spielerId: kapitaen?.id ?? null,
      titel: "Die Fans machen ihrem Ärger Luft",
      text: [
        tief
          ? `${niederlagenSatz(serie)}. Vor der Halle hängt ein Spruchband, und die Kurve will eine Antwort.`
          : `Ihr steht auf Rang ${rang!.rang}, erwartet hatten die Leute etwa Rang ${erwartet}. Vor der Halle hängt ein Spruchband, und die Kurve will eine Antwort.`,
      ],
      kacheln: [kassenKachel(gameState, teamId), { label: "Fans heute", wert: Math.round(stand.fanbasis).toLocaleString("de-DE") }],
      optionen: [
        {
          id: "freikarten",
          label: "Freikarten verteilen",
          detail: "Ein Kontingent geht kostenlos an die Treuesten.",
          geste: "freikarten",
          folgen: [{ art: "kasse", betrag: 0.6, an: ZUSCHAUER }, { art: "fans", prozent: 4 }],
        },
        ...(kapitaen && !istVerletzt(gameState, kapitaen.id, teamId)
          ? [{ id: "kapitaen", label: `${kapitaen.name} stellt sich`, detail: `${kapitaen.name} geht vor die Kurve und beantwortet die Fragen.`, folgen: [{ art: "fans" as const, prozent: 2 }, teamMoral(gameState, teamId, kapitaen, "protest")] }]
          : []),
        { id: "aussitzen", label: "Aussitzen", detail: "Ihr wartet, bis der Ärger verraucht.", folgen: [{ art: "fans", prozent: -3 }] },
      ],
      standardOptionId: "aussitzen",
    };
  },
};

/* ---------- T18 Liebling verkauft ---------- */

/** So viele Punkte Staerke darf der versprochene Ersatz hoechstens unter dem Verkauften liegen. */
export const ERSATZ_ABSTAND = 5;

/** Die Staerke, wie sie im Spielerprofil als „Staerke heute“ steht. */
function ersatzStaerke(p: Player): number {
  return Math.round(staerkeVon(p) ?? p.rating ?? 0);
}

/** Neuzugaenge dieser Saison ab `minStaerke`: Kaeufe im Verlauf und bereits zugesagte Kaeufe. */
export function kaeufeDieserSaison(gameState: GameState, teamId: string, minStaerke = 0): number {
  const gekauft = (gameState.transferHistory ?? []).filter((t) => t.seasonId === gameState.season.id && t.transferType === "buy" && t.toTeamId === teamId).map((t) => t.playerId);
  const zugesagt = (gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.teamId === teamId && v.seasonId === gameState.season.id && v.zusage).map((v) => v.playerId);
  return [...new Set([...gekauft, ...zugesagt])].filter((id) => {
    if (minStaerke <= 0) return true;
    const p = gameState.players.find((x) => x.id === id);
    return !!p && ersatzStaerke(p) >= minStaerke;
  }).length;
}

/** Der zuletzt verkaufte Fan-Liebling: Wesenszug „Fan Favorite“ oder so stark wie einer der drei Besten von heute. */
function verkaufterLiebling(gameState: GameState, teamId: string): Player | null {
  const schonBehandelt = new Set(ereignisEintraege(gameState).filter((e) => e.teamId === teamId && e.katalogNr === "T18").map((e) => e.spielerId));
  const drittbester = (() => {
    const k = nachStaerke(gameState, teamId);
    return k[2] ? getPlayerRosterStrength(k[2].player, undefined) : Number.POSITIVE_INFINITY;
  })();
  const verkaeufe = (gameState.transferHistory ?? []).filter((t) => t.seasonId === gameState.season.id && t.transferType === "sell" && t.fromTeamId === teamId && !t.aufloesung);
  for (const v of [...verkaeufe].reverse()) {
    const p = gameState.players.find((x) => x.id === v.playerId);
    if (!p || schonBehandelt.has(p.id) || gameState.rosters.some((r) => r.teamId === teamId && r.playerId === p.id)) continue;
    if (traitsVon(p).includes("fanfavorite") || getPlayerRosterStrength(p, undefined) >= drittbester) return p;
  }
  return null;
}

const T18: EreignisVorlage = {
  nr: "T18",
  ebene: "team",
  absender: "fanblock",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!arenaAktiv(gameState)) return null;
    const p = verkaufterLiebling(gameState, teamId);
    if (!p) return null;
    const laenge = gameState.season.matchdayIds?.length || 20;
    const mitte = Math.floor(laenge / 2);
    const bis = spieltag <= mitte ? mitte + 1 : Math.min(laenge, spieltag + 4);
    const min = Math.max(0, ersatzStaerke(p) - ERSATZ_ABSTAND);
    return {
      spielerId: p.id,
      titel: `Die Kurve vermisst ${p.name}`,
      text: [`${p.name} spielt nicht mehr für euch. In der Kurve ist das noch nicht verdaut, und viele wollen wissen, wie es weitergeht.`],
      kacheln: [kassenKachel(gameState, teamId)],
      optionen: [
        {
          id: "ersatz",
          label: "Ersatz versprechen",
          detail: `Bis Spieltag ${bis} kommt ein Neuer mit mindestens Stärke ${min}, also höchstens ${ERSATZ_ABSTAND} Punkte unter ${p.name}. Vertragslose Spieler kannst du jederzeit holen.`,
          folgen: [
            { art: "fans", prozent: -1 },
            {
              art: "wette",
              wette: { art: "kauf", bisSpieltag: bis, minStaerke: min, kaeufeVorher: kaeufeDieserSaison(gameState, teamId, min), gehalten: 0, gebrochen: -4 },
              satz: `Versprechen: ein Neuer ab Stärke ${min} bis Spieltag ${bis}, sonst Fans −4 %`,
            },
          ],
        },
        { id: "geste", label: "Abschiedsgeste", detail: "Ein Abend für die Fans mit Trikot und Video.", folgen: [{ art: "kasse", betrag: 0.3, an: STADT }, { art: "fans", prozent: -1 }] },
        { id: "schweigen", label: "Schweigen", detail: "Ihr äußert euch nicht.", folgen: [{ art: "fans", prozent: -3 }] },
      ],
      standardOptionId: "schweigen",
    };
  },
};

/* ---------- Maskottchen (Name aus T27) ---------- */

const MASKOTTCHEN = ["Brumm der Bär", "Fiete die Möwe", "Rocco der Keiler", "Nala die Luchsin", "Paule der Dachs", "Kiki die Elster", "Bosko der Wolf", "Tilda die Eule", "Hektor der Stier", "Mimi die Robbe", "Flori der Fuchs", "Greta die Gans"];

/** Die drei Vorschlaege dieses Klubs, fest aus der Saat. */
export function maskottchenNamen(saveId: string, teamId: string): string[] {
  return [...MASKOTTCHEN].sort((a, b) => saat(`${saveId}|${teamId}|${a}`) - saat(`${saveId}|${teamId}|${b}`)).slice(0, 3);
}

/** Der Name, den der Klub gewaehlt hat (oder mit `wahl`, den diese Antwort ergaebe); `null` ohne Maskottchen. */
export function maskottchenVon(gameState: GameState, saveId: string, teamId: string, wahl?: string): string | null {
  const id = wahl ?? ereignisEintraege(gameState).find((e) => e.teamId === teamId && e.katalogNr === "T27")?.antwort?.optionId;
  if (!id) return null;
  const namen = maskottchenNamen(saveId, teamId);
  if (id === "abstimmen") return namen[saat(`${saveId}|${teamId}|abstimmen`) % namen.length]!;
  const nummer = /^name([123])$/.exec(id)?.[1];
  return nummer ? namen[Number(nummer) - 1]! : null;
}

/* ---------- T19 Derby-Woche ---------- */

/** Der Gegner vor Spieltag `spieltag`, wenn es ein Derby ist (Intensitaet wie bei den Zuschauern ab 2). */
export function derbyGegner(gameState: GameState, teamId: string, spieltag: number): string | null {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId) return null;
  const fixture = findeSpieltagsFixtures(gameState, matchdayId).find((f) => f.homeTeamId === teamId || f.awayTeamId === teamId);
  if (!fixture) return null;
  const gegner = fixture.homeTeamId === teamId ? fixture.awayTeamId : fixture.homeTeamId;
  const derby = buildTeamRivalryLedger(gameState).find((e) => (e.teamAId === teamId && e.teamBId === gegner) || (e.teamBId === teamId && e.teamAId === gegner));
  return derby && derby.intensity >= 2 ? gegner : null;
}

const T19: EreignisVorlage = {
  nr: "T19",
  ebene: "team",
  absender: "fanblock",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!arenaAktiv(gameState)) return null;
    const gegner = derbyGegner(gameState, teamId, spieltag);
    if (!gegner) return null;
    const name = teamName(gameState, gegner);
    return {
      titel: `Derby-Woche: ${name}`,
      text: [
        `Am nächsten Spieltag heißt der Gegner ${name}. In der Stadt redet man seit Tagen über nichts anderes, und die Fans planen schon etwas.` +
          (maskottchenVon(gameState, ctx.saveId, teamId) ? ` ${maskottchenVon(gameState, ctx.saveId, teamId)} soll vorneweg laufen.` : ""),
      ],
      kacheln: [kassenKachel(gameState, teamId)],
      optionen: [
        {
          id: "marsch",
          label: "Fanmarsch und Choreo",
          detail: "Gemeinsam in die Halle, mit Fahnen und Gesang.",
          geste: "choreo",
          folgen: [
            { art: "kasse", betrag: 0.4, an: STADT },
            { art: "fans", prozent: 3 },
            { art: "moral", spielerIds: kader(gameState, teamId).map((p) => p.id), punkte: 1, wer: "Kader" },
          ],
        },
        { id: "normal", label: "Normal vorbereiten", detail: "Du sagst der Kurve, dass es ein Spiel wie jedes andere wird.", folgen: [] },
        { id: "schweigen", label: "Nicht antworten", detail: "Die Kurve hört nichts von euch.", folgen: [{ art: "fans", prozent: -1 }] },
      ],
      standardOptionId: "schweigen",
    };
  },
};

/* ---------- T29 Kapitaen faellt aus ---------- */

/** Wie viele Spieltage ein verletzter Spieler ab `spieltag` noch fehlt. */
export function fehlendeSpieltage(gameState: GameState, teamId: string, playerId: string, spieltag: number): number {
  const eintrag = (gameState.seasonState.playerAvailabilityState ?? []).find((a) => a.playerId === playerId && a.teamId === teamId && a.injuryStatus === "injured");
  if (!eintrag) return 0;
  const ids = gameState.season.matchdayIds ?? [];
  const bis = eintrag.injuryUntilMatchday ? ids.indexOf(eintrag.injuryUntilMatchday) + 1 : ids.length;
  return bis > 0 ? Math.max(0, bis - spieltag + 1) : 0;
}

const T29: EreignisVorlage = {
  nr: "T29",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const record = gespeicherterKapitaen(gameState, teamId);
    if (!record || !wechselMoeglich(gameState, teamId)) return null;
    const k = kader(gameState, teamId);
    const alt = k.find((p) => p.id === record.playerId) ?? null;
    const fehlt = alt ? fehlendeSpieltage(gameState, teamId, alt.id, spieltag) : 0;
    if (alt && fehlt < 3) return null;
    const altName = alt?.name ?? record.playerName;
    const binde = kapitaensBindeFuer(gameState, teamId);
    const traeger = binde ? k.find((p) => p.id === binde.traeger.id && p.id !== record.playerId) ?? null : null;
    if (!traeger) return null;
    const frei = nachStaerke(gameState, teamId).filter((p) => p.id !== record.playerId && !istVerletzt(gameState, p.id, teamId));
    const wahl = kabinenWahl(gameState, teamId, frei.slice(0, 6));
    const vizeId = record.vizePlayerId ?? null;
    const kandidat = frei.find((p) => p.id !== wahl?.id && p.id !== traeger.id && p.id !== vizeId) ?? null;
    const optionen: EreignisOption[] = [
      {
        id: "vize",
        label: `${traeger.name} trägt die Binde`,
        detail: alt ? `Du sagst der Kabine, dass ${traeger.name} übernimmt, solange ${altName} fehlt.` : `Du sagst der Kabine, dass ${traeger.name} vorangeht.`,
        folgen: [{ art: "moral", spielerIds: [traeger.id], punkte: 2, wer: traeger.name, grund: "hat jetzt Klarheit" }],
      },
    ];
    if (wahl) {
      const verlierer = k.find((p) => p.id === (wahl.id === traeger.id ? vizeId : traeger.id) && p.id !== wahl.id) ?? null;
      optionen.push({
        id: "wahl",
        label: "Die Kabine wählt",
        detail: `So wie die Kabine heute steht, wird es ${wahl.name}. ${wechselPreis(gameState, wahl, alt, true)}`,
        folgen: [
          kapitaenFolge(wahl),
          { art: "moral", spielerIds: [wahl.id], punkte: 5, wer: wahl.name, grund: "von der Kabine gewählt" },
          ...(verlierer ? [{ art: "moral" as const, spielerIds: [verlierer.id], punkte: -3, wer: verlierer.name, grund: "hatte selbst auf die Binde gehofft" }] : []),
          { art: "moral", spielerIds: k.map((p) => p.id), punkte: 1, wer: "Kader" },
        ],
      });
    }
    if (kandidat) {
      const uebergangen = k.find((p) => p.id === vizeId && p.id !== kandidat.id) ?? null;
      optionen.push({
        id: "kandidat",
        label: `${kandidat.name} ernennen`,
        detail: `Du legst selbst fest, wer die Binde trägt. ${wechselPreis(gameState, kandidat, alt, true)}`,
        folgen: [
          kapitaenFolge(kandidat),
          teamMoral(gameState, teamId, kandidat, "gestuetzt"),
          ...(uebergangen ? [teamMoral(gameState, teamId, uebergangen, "zurueckgesetzt")] : []),
        ],
      });
    }
    if (optionen.length < 2) return null;
    optionen.push({
      id: "offen",
      label: "Offen lassen",
      detail: "Keiner weiß so recht, wer das Sagen hat.",
      folgen: [{ art: "moral", spielerIds: k.map((p) => p.id), punkte: -1, wer: "Kader", grund: "wartet auf eine Ansage" }],
    });
    return {
      spielerId: alt?.id ?? traeger.id,
      titel: alt ? `${altName} fällt länger aus` : "Ihr habt keinen Kapitän mehr",
      text: [
        alt
          ? `${altName} fehlt noch mindestens drei Spieltage. Die Binde liegt vorerst bei ${traeger.name}.`
          : `${altName} hat den Klub verlassen. Die Binde liegt vorerst bei ${traeger.name}.`,
        "Du kannst den Vertreter bestätigen oder die Frage neu entscheiden. Ein neuer Kapitän ist in dieser Saison nur einmal möglich.",
      ],
      kacheln: alt ? [{ label: "Fehlt noch", wert: `${fehlt} Spieltage` }] : [],
      optionen,
      standardOptionId: "offen",
    };
  },
};

export const TEAM_VORLAGEN = { T01, T02, T10, T12, T17, T18, T19, T29 } as const;
export type TeamEreignisNr = keyof typeof TEAM_VORLAGEN;
