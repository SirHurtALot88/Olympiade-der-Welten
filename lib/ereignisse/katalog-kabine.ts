/**
 * KABINEN-BRIEFE (26.12., Spur Menschen M6 Teil a; Teil „kabine“ der Regel `menschenRegel`, docs/regeln/menschen.md).
 * S36 „Hol meinen Freund“ und S37 Beschwerde ueber einen Mitspieler. Eigener Brief-Platz „Kabine“ je Halbserie; T32 und T33 (M6 b,
 * `katalog-kabine-paare.ts`) teilen ihn sich.
 * Vor der Wahl nur Tat, Versprechen und Charakterhinweis in Worten; der Freund erscheint ohne Staerke und Potenzial (Scouting-Nebel).
 * Die Texte kommen ohne Fuerwoerter fuer den Spieler aus. Abgerechnet werden die Versprechen in `takt-kabine.ts`.
 * Laeuft nur auf dem Server (die Lore-Geschichte ist gross).
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { freundTexte } from "@/lib/ereignisse/freund-texte";
import { gedaechtnisVon } from "@/lib/text/textbausteine";
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { bandZwischen, familienWort, meinFamilienWort } from "@/lib/beziehungen/familie";
import { passungVon, type Passung } from "@/lib/beziehungen/passung";
import { tippAktiv } from "@/lib/ereignisse/tipp-regel";
import { BEZIEHUNG_STUFE_NAME, beziehungFuer, beziehungenVon, spielerBeziehungenVon, stufeFuerWert } from "@/lib/beziehungen/spieler-beziehungen";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { WICHTIGKEIT_WORT, moralFolge, wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { ergebnisseAm, hatZug, kader, listbar, moralVon, saat, teamName, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { haltungNach, moral, schonDa, standDrin, w } from "@/lib/ereignisse/katalog-spieler";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { EREIGNIS_FRIST_SPIELTAGE } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { traitsVon } from "@/lib/market/kaderrolle";
import { auslandDirektkaufMoeglich, auslandVertragVon, istAuslandKlubId, vereinsName } from "@/lib/market/ausland-direktkauf";
import { istGelistet, transferlisteAktiv } from "@/lib/market/transferliste";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { istVertragslos } from "@/lib/market/vereinslos-sofort-kauf";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { vorvertragAbSpieltag, vorvertragAnsprechbar, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { gespeicherterKapitaen } from "@/lib/morale/kapitaens-binde";
import { lorePassungGeschichten } from "@/lib/resolve/lore-beziehungen-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";

export const KABINE_TEIL = "kabine";

/** Alle Zahlen Vorschlaege aus dem Konzept „Freundschaft und Streit“ (23.12.), ungemessen. */
export const KABINE = {
  /** S36: wer fragt, muss zufrieden genug sein, und die Freundschaft muss tragen. */
  wunschMoral: 50,
  freundAb: 30,
  merkenMoral: 2,
  merkenOhneAngebot: -2,
  zusageMoral: 4,
  zusageGehalten: 4,
  zusageBeziehung: 10,
  zusageGebrochen: w(-6, -8, -11),
  vertrauenAbsage: 0.05,
  /** S37 */
  reibtAb: -10,
  rivaleAb: -30,
  erzfeindAb: -60,
  getrenntMoral: 3,
  getrenntSpieltage: 3,
  getrenntGehalten: 3,
  getrenntGebrochen: w(-6, -8, -11),
  getrenntBruchBeziehung: -5,
  aussprache: -1,
  ansageVertrauen: 0.1,
  listeMoral: 5,
  listeFreunde: -2,
  laufenMoral: -3,
  laufenBeziehung: -5,
  laufenNarbe: -10,
} as const;

const SCHUECHTERN = ["timid", "fainthearted"];
const LAUT = ["diva", "egomaniac", "feisty"];
const VERZEIHT = ["caring", "altruistic", "fair", "loyal", "relaxed", "cool", "flexible", "eloquent"];
const TRAEGT_NACH = ["vindictive", "paranoid", "diva", "obsessive", "egomaniac", "renegade"];

export type Verzeihen = "leicht" | "schwer" | "mal so, mal so";

export function verzeihenVon(p: KaderSpieler): Verzeihen {
  const zuege = traitsVon(p.player);
  const pro = zuege.filter((z) => VERZEIHT.includes(z)).length;
  const contra = zuege.filter((z) => TRAEGT_NACH.includes(z)).length;
  return pro > contra ? "leicht" : contra > pro ? "schwer" : "mal so, mal so";
}

/** Ergebnis der Aussprache: Punkte auf die Beziehung und wie viel Narbe geht. */
export function ausspracheErgebnis(a: Verzeihen, b: Verzeihen): { punkte: number; narbeWeniger: number } {
  if (a === "schwer" && b === "schwer") return { punkte: -3, narbeWeniger: 0 };
  if (a === "schwer" || b === "schwer") return { punkte: 3, narbeWeniger: 0 };
  return a === "leicht" && b === "leicht" ? { punkte: 12, narbeWeniger: 10 } : { punkte: 8, narbeWeniger: 5 };
}

export function kabineAktiv(gameState: GameState, spieltag: number): boolean {
  return menschenTeilAktiv(gameState, KABINE_TEIL, gameState.season.matchdayIds?.[spieltag - 1]) && spielerBeziehungenVon(gameState) != null;
}

/* ---------- S36: Hol meinen Freund ---------- */

export type WegZumFreund = { art: "frei" | "liste" | "auslauf" | "ausland"; klub: string | null };

/** Gibt es wirklich keinen Weg zu ihm (Karriereende, frisch verlängert, unverkäuflich, anderswo fest zugesagt, nicht kaufbar)? Dann kostet ein offenes Wort nichts. */
export function freundUnholbar(gameState: GameState, teamId: string, freundId: string): boolean {
  if (!gameState.players.some((p) => p.id === freundId)) return true;
  if (istLetzteSaison(gameState, freundId) || istFrischVerlaengert(gameState, freundId) || istUnverkaeuflich(gameState, freundId)) return true;
  const vorvertrag = vorvertragZugesagt(gameState, freundId);
  if (vorvertrag && vorvertrag.zielTeamId !== teamId) return true;
  if ((gameState.seasonState.kaufVormerkungen ?? []).some((v) => v.playerId === freundId && v.zusage && v.teamId !== teamId)) return true;
  if (gameState.rosters.some((r) => r.playerId === freundId)) return false;
  if (auslandVertragVon(gameState, freundId)) return !auslandDirektkaufMoeglich(gameState);
  return !istVertragslos(gameState, freundId);
}

/** Kann der Klub den Spieler ueberhaupt holen, und auf welchem Weg? `null` = kein Weg, dann kommt kein Brief. */
export function wegZumFreund(gameState: GameState, teamId: string, freundId: string, spieltag: number): WegZumFreund | null {
  if (!gameState.players.some((p) => p.id === freundId)) return null;
  if (istLetzteSaison(gameState, freundId) || istFrischVerlaengert(gameState, freundId) || istUnverkaeuflich(gameState, freundId)) return null;
  if (vorvertragZugesagt(gameState, freundId) || (gameState.seasonState.kaufVormerkungen ?? []).some((v) => v.playerId === freundId && v.zusage)) return null;
  const vertrag = gameState.rosters.find((r) => r.playerId === freundId);
  if (vertrag) {
    if (vertrag.teamId === teamId || istAuslandKlubId(vertrag.teamId)) return null;
    const klub = teamName(gameState, vertrag.teamId);
    if (transferlisteAktiv(gameState) && istGelistet(gameState, vertrag.teamId, vertrag.id)) return { art: "liste", klub };
    const ab = vorvertragAbSpieltag(gameState);
    if (ab != null && spieltag >= ab && vorvertragAktivFuer(gameState) && vorvertragAnsprechbar(gameState, vertrag)) return { art: "auslauf", klub };
    return null;
  }
  const ausland = auslandVertragVon(gameState, freundId);
  if (ausland) return auslandDirektkaufMoeglich(gameState) ? { art: "ausland", klub: vereinsName(gameState, ausland.klub.id) } : null;
  return istVertragslos(gameState, freundId) ? { art: "frei", klub: null } : null;
}

/** Briefe mit Kaufweg kommen nur an den drei Spieltagen vor einem Fenster, Vertragslose immer. */
export function fensterNah(gameState: GameState, spieltag: number): boolean {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const mitte = mittelSpieltagNummer(gameState);
  return (mitte != null && spieltag >= mitte - 1 && spieltag <= mitte + 1) || spieltag >= laenge - 2;
}

const WEG_KACHEL: Record<WegZumFreund["art"], (klub: string) => string> = {
  frei: () => "vertragslos",
  liste: (klub) => `Transferliste, ${klub}`,
  auslauf: (klub) => `Vertrag läuft aus, ${klub}`,
  ausland: (klub) => `Herauskauf, ${klub}`,
};

/** S36 fuer Verwandte: dieselbe Form wie `freundTexte`, aber ohne ein Wort von Freundschaft. */
function familienTexte(name: string, wen: string, mein: string): ReturnType<typeof freundTexte> {
  return {
    absaetze: [`${name} bleibt nach dem Training in der Tür stehen.`, `„Ich will ${mein} ${wen} hier haben. Familie spielt zusammen. Holst du ${wen}?“`],
    titel: `${name}: Es geht um ${wen}`,
    satz: () => undefined,
    reaktion: () => undefined,
    ids: [],
  };
}

const S36: EreignisVorlage = {
  nr: "S36",
  ebene: "spieler",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const stand = spielerBeziehungenVon(gameState);
    if (!stand || !kabineAktiv(gameState, spieltag) || schonDa(ctx, "S36")) return null;
    const eigene = kader(gameState, teamId);
    const imKader = new Set(eigene.map((p) => p.id));
    // Denselben Freund nie zweimal (laufende und letzte Saison im Buch).
    const gefragt = new Set(ereignisEintraege(gameState).filter((e) => e.katalogNr === "S36" && e.teamId === teamId).map((e) => e.partnerId));
    const nah = fensterNah(gameState, spieltag);
    const wuensche = eigene.flatMap((p) => {
      if (moralVon(gameState, p.id) < KABINE.wunschMoral || hatZug(p.player, ["mercenary"])) return [];
      // Immer der engste erreichbare Freund, nicht der beste.
      for (const b of beziehungenVon(stand, p.id).filter((b) => b.wert >= KABINE.freundAb && !imKader.has(b.zu) && !gefragt.has(b.zu)).sort((x, y) => y.wert - x.wert)) {
        const weg = wegZumFreund(gameState, teamId, b.zu, spieltag);
        if (weg && (weg.art === "frei" || nah)) return [{ p, freundId: b.zu, wert: b.wert, weg }];
      }
      return [];
    });
    const s = (id: string) => saat(`${ctx.saveId}|${ctx.seasonId}|S36|${id}`);
    const fall = wuensche.sort((a, b) => b.wert - a.wert || s(a.p.id) - s(b.p.id))[0];
    if (!fall) return null;
    const { p, freundId, weg } = fall;
    const freund = gameState.players.find((x) => x.id === freundId)!.name;
    const stufe = stufeFuerWert(fall.wert);
    const laenge = gameState.season.matchdayIds?.length || 20;
    const mitte = mittelSpieltagNummer(gameState);
    // Bis zur Saisonmitte gilt das Winterfenster (Ablauf nach Spieltag Mitte+1), sonst der Saisonwechsel.
    const fenster: "mitte" | "wechsel" = weg.art !== "auslauf" && mitte != null && spieltag <= mitte + 1 ? "mitte" : "wechsel";
    const bis = fenster === "mitte" ? mitte! + 1 : laenge;
    const frist = fenster === "mitte" ? `bis Spieltag ${bis}` : "bis zum Saisonwechsel";
    const zusage = (ziel: "angebot" | "kader", gehalten: number, gebrochen: number): EreignisFolge => ({
      art: "zusage",
      spielerId: p.id,
      wer: p.name,
      einsaetze: 0,
      spieltage: Math.max(1, bis - spieltag + 1),
      gehalten,
      gebrochen,
      kabine: { art: "holen", ziel, freundId, freund, fenster, frist },
    });
    const absage = haltungNach(p, {
      mag: { relaxed: "nimmt ein Nein gelassen", cool: "nimmt ein Nein gelassen" },
      stoert: { loyal: "hält zu den eigenen Leuten", caring: "hätte den Freund gern bei sich" },
      neutral: "hätte es sich anders gewünscht",
    });
    const absagePunkte = { mag: -2, neutral: -3, stoert: -5 }[absage.haltung];
    // Verwandte nie als Freund erzaehlen (2.1.): eigener Wortlaut mit „meine Tochter“ statt der Freund-Bausteine.
    const verwandt = bandZwischen(p.id, freundId) ? meinFamilienWort(p.id, freundId, "akk") : null;
    const texte = verwandt ? familienTexte(p.name, freund, verwandt) : freundTexte(
      {
        saat: `${ctx.saveId}|${ctx.seasonId}|${spieltag}|${p.id}|${freundId}`,
        player: p.player,
        freund: gameState.players.find((x) => x.id === freundId)!,
        weg: weg.art,
        klub: weg.klub,
        bund: stufe === "bund",
      },
      gedaechtnisVon(gameState, teamId),
    );
    const mitText = (o: EreignisOption): EreignisOption => {
      const antwort = o.id as "merken" | "zusagen" | "ablehnen";
      const reaktion = texte.reaktion(antwort);
      return { ...o, satz: texte.satz(antwort), ...(reaktion ? { reaktion } : {}) };
    };

    return {
      spielerId: p.id,
      partnerId: freundId,
      // Vor dem Winterfenster darf die Antwortfrist nicht über dessen Ende hinauslaufen, sonst wäre ein spätes Wort schon gebrochen.
      ...(fenster === "mitte" ? { fristSpieltage: Math.max(1, Math.min(EREIGNIS_FRIST_SPIELTAGE, bis - spieltag + 1)) } : {}),
      titel: texte.titel,
      text: texte.absaetze,
      textIds: texte.ids,
      kacheln: [
        { label: "Beziehung", wert: familienWort(p.id, freundId) ?? BEZIEHUNG_STUFE_NAME[stufe] },
        { label: "Zu haben", wert: WEG_KACHEL[weg.art](weg.klub ?? "") },
        { label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeitVon(gameState, teamId, p.id)] },
      ],
      standardOptionId: "ablehnen",
      optionen: ([
        {
          id: "merken",
          label: "Auf die Merkliste",
          detail: `Du siehst dir ${freund} an. ${p.name} wartet ${frist} auf ein Angebot.`,
          folgen: [moral(p, KABINE.merkenMoral), { art: "merken", spielerIds: [freundId], wer: freund }, zusage("angebot", 0, KABINE.merkenOhneAngebot)],
        },
        {
          id: "zusagen",
          label: `Zusagen: Wir holen ${freund}`,
          detail: verwandt ? "Es geht um Familie, dieses Wort musst du halten." : "Ein Wort unter Vertrauten, das du halten musst.",
          folgen: [moral(p, KABINE.zusageMoral), zusage("kader", KABINE.zusageGehalten, KABINE.zusageGebrochen[wichtigkeitVon(gameState, teamId, p.id)])],
        },
        {
          id: "ablehnen",
          label: "Ablehnen: Der Kader steht",
          detail: `Du sagst es ${p.name} direkt.`,
          folgen: [moral(p, absagePunkte, absage.grund), { art: "vertrauen", punkte: KABINE.vertrauenAbsage }],
        },
      ] satisfies EreignisOption[]).map(mitText),
    } satisfies EreignisBrief;
  },
};

/* ---------- S37: Beschwerde ueber einen Mitspieler ---------- */

const SEITEN = ["d1", "d2"] as const;

/** Standen beide an diesem Spieltag in derselben Disziplin? */
export function zusammenAufgestellt(gameState: GameState, teamId: string, a: string, b: string, spieltag: number): ("d1" | "d2")[] {
  if (spieltag < 1) return [];
  return SEITEN.filter((seite) => standDrin(gameState, teamId, a, spieltag, seite) && standDrin(gameState, teamId, b, spieltag, seite));
}

/** Ist der Spieler erst seit Kurzem im Klub (Kauf dieser Saison, hoechstens drei Spieltage her)? */
function geradeGekommen(gameState: GameState, teamId: string, spielerId: string, spieltag: number): boolean {
  return (gameState.transferHistory ?? []).some((t) => {
    if (t.playerId !== spielerId || t.toTeamId !== teamId || t.seasonId !== gameState.season.id) return false;
    const i = t.matchdayId ? (gameState.season.matchdayIds?.indexOf(t.matchdayId) ?? -1) : -1;
    return i < 0 ? spieltag <= 4 : spieltag - (i + 1) <= 3;
  });
}

type Streit = { a: KaderSpieler; b: KaderSpieler; wert: number; laut: boolean; neu: boolean; verloren: boolean; zweimal: boolean; passung: Passung };

function streitFaelle(ctx: EreignisKontext): Streit[] {
  const { gameState, teamId, spieltag } = ctx;
  const stand = spielerBeziehungenVon(gameState)!;
  const eigene = kader(gameState, teamId).filter((p) => !istVerletzt(gameState, p.id, teamId));
  const schonGehabt = new Set(
    ereignisEintraege(gameState)
      .filter((e) => e.katalogNr === "S37" && e.teamId === teamId && e.seasonId === ctx.seasonId && !e.nachtrag)
      .map((e) => [e.spielerId, e.partnerId].sort().join("|")),
  );
  const geschichte = lorePassungGeschichten();
  const faelle: Streit[] = [];
  for (const a of eigene) {
    if (hatZug(a.player, SCHUECHTERN)) continue;
    const laut = hatZug(a.player, LAUT);
    for (const b of eigene) {
      if (a.id === b.id || schonGehabt.has([a.id, b.id].sort().join("|"))) continue;
      const wert = beziehungFuer(stand, a.id, b.id);
      // Wer sich gut versteht, beschwert sich nicht.
      if (wert >= 10) continue;
      const zuletzt = zusammenAufgestellt(gameState, teamId, a.id, b.id, spieltag - 1);
      const zweimal = zuletzt.length > 0 && zusammenAufgestellt(gameState, teamId, a.id, b.id, spieltag - 2).length > 0;
      // Laute Charaktere beschweren sich schon nach dem ersten gemeinsamen Spiel.
      const oft = laut ? zuletzt.length > 0 : zweimal;
      const rivale = wert <= KABINE.rivaleAb;
      const neu = rivale && geradeGekommen(gameState, teamId, b.id, spieltag);
      if (!neu && !oft) continue;
      const passung = passungVon(a.player, b.player, { geschichte: geschichte(a.id, b.id) });
      const siege = ergebnisseAm(gameState, teamId, spieltag - 1).filter((r) => (r.teamPoints ?? 0) >= 2).map((r) => r.disciplineSide);
      const verloren = zuletzt.length > 0 && zuletzt.every((seite) => !siege.includes(seite));
      // Ohne Rivalitaet braucht es Reibung UND einen Anlass: gemeinsam gespielt und nicht gewonnen.
      if (!rivale && !((wert <= KABINE.reibtAb || passung.wort === "reibt-sich") && verloren)) continue;
      faelle.push({ a, b, wert, laut, neu, verloren, zweimal, passung });
    }
  }
  const s = (f: Streit) => saat(`${ctx.saveId}|${ctx.seasonId}|S37|${f.a.id}|${f.b.id}`);
  return faelle.sort((x, y) => Number(y.laut) - Number(x.laut) || x.wert - y.wert || s(x) - s(y));
}

const S37: EreignisVorlage = {
  nr: "S37",
  ebene: "spieler",
  absender: "kabine",
  art: "brief",
  charakter: ["ruege", "wechsel"],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const stand = spielerBeziehungenVon(gameState);
    if (!stand || spieltag < 2 || !kabineAktiv(gameState, spieltag)) return null;
    const fall = streitFaelle(ctx)[0];
    if (!fall) return null;
    const { a, b, wert, passung } = fall;
    const wichtig = wichtigkeitVon(gameState, teamId, a.id);
    const eigene = kader(gameState, teamId);
    const kapitaenId = gespeicherterKapitaen(gameState, teamId)?.playerId;
    const kapitaen = eigene.find((p) => p.id === kapitaenId && p.id !== a.id && p.id !== b.id) ?? null;

    const optionen: EreignisOption[] = [
      {
        id: "getrennt",
        label: "Getrennt aufstellen",
        detail: `Du sagst ${a.name} zu, dass ${a.name} und ${b.name} nicht in derselben Disziplin stehen.`,
        folgen: [
          moral(a, KABINE.getrenntMoral),
          {
            art: "zusage",
            spielerId: a.id,
            wer: a.name,
            einsaetze: 0,
            spieltage: KABINE.getrenntSpieltage,
            gehalten: 0,
            gebrochen: KABINE.getrenntGebrochen[wichtig],
            kabine: { art: "getrennt", partnerId: b.id, partner: b.name },
          },
        ],
      },
    ];
    if (kapitaen) {
      const ergebnis = ausspracheErgebnis(verzeihenVon(a), verzeihenVon(b));
      optionen.push({
        id: "aussprache",
        label: "Aussprache mit dem Kapitän",
        detail: `${kapitaen.name} setzt sich mit beiden zusammen. Wie es ausgeht, hängt an den beiden.`,
        folgen: [
          moral(a, KABINE.aussprache),
          moral(b, KABINE.aussprache),
          moral(kapitaen, KABINE.aussprache),
          { art: "beziehung", wer: `${a.name} und ${b.name}:`, verdeckt: true, paare: [{ a: a.id, b: b.id, punkte: ergebnis.punkte, ...(ergebnis.narbeWeniger ? { narbeWeniger: ergebnis.narbeWeniger } : {}) }] },
        ],
      });
    }
    optionen.push({
      id: "ansage",
      label: "Ansage: Ihr seid Profis",
      detail: "Du erwartest, dass beide ihre Arbeit machen.",
      folgen: [moralFolge(gameState, teamId, a, "ruege"), { art: "vertrauen", punkte: KABINE.ansageVertrauen }],
    });
    if (wert <= KABINE.erzfeindAb && wichtig === "star" && listbar(gameState, teamId, b.id)) {
      const freunde = eigene.filter((p) => p.id !== a.id && p.id !== b.id && beziehungFuer(stand, p.id, b.id) >= KABINE.freundAb).map((p) => p.id);
      optionen.push({
        id: "liste",
        label: `${b.name} auf die Transferliste`,
        detail: `Du suchst für ${b.name} einen neuen Verein.`,
        folgen: [
          moral(a, KABINE.listeMoral),
          { art: "vormerken", spielerId: b.id, wer: b.name },
          moralFolge(gameState, teamId, b, "wechsel"),
          ...(freunde.length ? [{ art: "moral" as const, spielerIds: freunde, punkte: KABINE.listeFreunde, wer: `Freunde von ${b.name}` }] : []),
        ],
      });
    }
    optionen.push({
      id: "laufen",
      label: "Laufen lassen",
      detail: "Du mischst dich nicht ein.",
      folgen: [
        moral(a, KABINE.laufenMoral, "fühlt sich nicht gehört"),
        { art: "beziehung", wer: `${a.name} und ${b.name}:`, paare: [{ a: a.id, b: b.id, punkte: KABINE.laufenBeziehung, narbe: KABINE.laufenNarbe }] },
      ],
    });

    const grund = passung.wort === "reibt-sich" ? (passung.geschichte ?? passung.gruende.find((g) => g.punkte < 0)?.text ?? null) : null;
    const anlass = fall.neu
      ? `${b.name} ist erst seit Kurzem da, und zwischen den beiden knistert es schon.`
      : `Zuletzt standen beide ${fall.zweimal ? "zweimal hintereinander" : "gerade erst"} in derselben Disziplin${fall.verloren ? ", und gewonnen habt ihr dabei nicht" : ""}.`;
    return {
      spielerId: a.id,
      partnerId: b.id,
      titel: `${a.name} hat genug von ${b.name}`,
      text: [`${a.name} hat dich nach dem letzten Spiel abgefangen: In einem Team mit ${meinFamilienWort(a.id, b.id, "dat") ? `${meinFamilienWort(a.id, b.id, "dat")} ` : ""}${b.name}, das geht so nicht weiter.`, grund ? `${anlass} Dazu kommt: ${grund}.` : anlass],
      kacheln: [
        { label: "Beziehung", wert: familienWort(a.id, b.id) ?? BEZIEHUNG_STUFE_NAME[stufeFuerWert(wert)] },
        { label: `Verzeiht: ${a.name}`, wert: verzeihenVon(a) },
        { label: `Verzeiht: ${b.name}`, wert: verzeihenVon(b) },
      ],
      standardOptionId: "laufen",
      optionen,
    } satisfies EreignisBrief;
  },
};

export const KABINE_VORLAGEN = { S36, S37 } as const;

/**
 * Reihenfolge auf dem Kabinen-Platz: erst der heisse Moment (T32, er gilt nur heute), dann der Bund (T33), dann S36 und S37 in einer
 * Reihenfolge aus der festen Saat je Klub und Halbserie. Jede Vorlage prueft ihren Teil selbst.
 */
export function kabineKandidaten(ctx: EreignisKontext): ("T32" | "T33" | "S36" | "S37")[] {
  const wunsch: ("S36" | "S37")[] = !kabineAktiv(ctx.gameState, ctx.spieltag)
    ? []
    : saat(`${ctx.saveId}|${ctx.seasonId}|${ctx.teamId}|${ctx.halbserie}|kabine`) % 2 === 0 ? ["S37", "S36"] : ["S36", "S37"];
  // Mit dem Spieler-Tipp (S38) gibt es „Hol meinen Freund“ nicht mehr.
  const ohneTipp = tippAktiv(ctx.gameState, ctx.spieltag) ? wunsch.filter((nr) => nr !== "S36") : wunsch;
  return ["T32", "T33", ...ohneTipp];
}

/**
 * Antwort der KI nach Charakter des Sportchefs. S36: nie ein Kaufversprechen (die KI jagt den Freund nicht gezielt), Merkliste oder Absage.
 * S37: harmonische Chefs trennen oder reden, andere sagen an, sehr harte lassen laufen. Delegierte Menschen nie mit Versprechen, nie „laufen“.
 */
export function kabineKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegiert: boolean): string | null {
  if (eintrag.katalogNr !== "S36" && eintrag.katalogNr !== "S37" && eintrag.katalogNr !== "S38") return null;
  const profil = getTeamGeneralManager(gameState, team.teamId)?.profile;
  const harmonie = profil?.harmony ?? 5;
  const da = (id: string) => eintrag.optionen?.some((o) => o.id === id) ?? false;
  if (eintrag.katalogNr === "S38") return harmonie >= (profil?.finances ?? 5) ? "scout" : "ablehnen";
  if (eintrag.katalogNr === "S36") return harmonie >= (profil?.finances ?? 5) ? "merken" : "ablehnen";
  if (!delegiert && harmonie >= 7 && da("getrennt")) return "getrennt";
  if (harmonie >= 5 && da("aussprache")) return "aussprache";
  if (!delegiert && harmonie <= 2 && da("laufen")) return "laufen";
  return "ansage";
}
