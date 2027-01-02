/**
 * KABINEN-BRIEFE ZU PAAREN (26.12., Spur Menschen M6 Teil b; Teil „kabine-paare“ der Regel `menschenRegel`, docs/regeln/menschen.md).
 * T32 „Aneinandergeraten“ und T33 „Zusammengewachsen“ (Bericht bei Freund, Brief bei Bund, Gegenbericht bei Rivalen). Beide teilen sich mit
 * S36/S37 den Brief-Platz „Kabine“ (einer je Halbserie); die Berichte belegen keinen Platz.
 * Vor der Wahl nur Tat, Versprechen und Charakterhinweis in Worten. Die Texte kommen ohne Fuerwoerter fuer die Spieler aus.
 * Laeuft nur auf dem Server (die Lore-Geschichte ist gross). Das „getrennt/zusammen“-Wort rechnet `takt-kabine.ts` ab.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { bandZwischen, familienWort } from "@/lib/beziehungen/familie";
import { passungVon, type Passung } from "@/lib/beziehungen/passung";
import {
  BEZIEHUNG_STUFE_NAME,
  beziehungFuer,
  mitPaarGemeldet,
  paarEintrag,
  paarStufen,
  paarWert,
  spielerBeziehungenVon,
  stufeFuerWert,
  type PaarStufe,
} from "@/lib/beziehungen/spieler-beziehungen";
import { ereignisEintraege, halbserieVon, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { moralFolge } from "@/lib/ereignisse/charakter";
import { aufgestelltAm, ergebnisseAm, kader, saat, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { zusammenAufgestellt } from "@/lib/ereignisse/katalog-kabine";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";
import { EREIGNIS_FRIST_SPIELTAGE } from "@/lib/ereignisse/typen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { gespeicherterKapitaen } from "@/lib/morale/kapitaens-binde";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { lorePassungGeschichten } from "@/lib/resolve/lore-beziehungen-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { bilanzArtDerZeile } from "@/lib/standings/standings-bilanz";

export const KABINE_PAAR_TEIL = "kabine-paare";

/** Zahlen aus dem Konzept „Freundschaft und Streit“ (23.12.), ungemessen. */
export const KABINE_PAAR = {
  /** T32: Chance in Prozent je heissem Moment. */
  chanceBasis: 10,
  chanceJePassungsMinus: 10,
  chanceHitzkopf: 10,
  chanceReibung: 10,
  hitzkopfAb: 80,
  starkerKapitaenAb: 63,
  reibungAb: -10,
  krachMoral: -2,
  krachBeziehung: -6,
  schlichten: 5,
  schlichtenStark: 8,
  schlichtenMoral: -1,
  ringFans: 2,
  ringVertrauen: -0.1,
  ringBeziehung: 6,
  fairAb: 50,
  ansageVertrauen: 0.1,
  laufenBeziehung: -5,
  laufenKabine: -1,
  /** T33 */
  zusammenEinsaetze: 2,
  zusammenSpieltage: 3,
  zusammenMoral: 3,
  zusammenBeziehung: 5,
  /** Doppelt so viel wie das Versprechen sofort bringt (M8). */
  zusammenGebrochen: -6,
  feiernFans: 1,
  feiernMoral: 2,
  feiernNeid: -1,
} as const;

export function paareAktiv(gameState: GameState, spieltag: number): boolean {
  return menschenTeilAktiv(gameState, KABINE_PAAR_TEIL, gameState.season.matchdayIds?.[spieltag - 1]) && spielerBeziehungenVon(gameState) != null;
}

const PASSUNG_WORT: Record<Passung["wort"], string> = { passt: "passt", neutral: "neutral", "reibt-sich": "reibt sich" };

function passungDe(gameState: GameState): (a: KaderSpieler, b: KaderSpieler) => Passung {
  const geschichte = lorePassungGeschichten();
  return (a, b) => passungVon(a.player, b.player, { geschichte: geschichte(a.id, b.id) });
}

function kapitaenVon(gameState: GameState, teamId: string): KaderSpieler | null {
  const id = gespeicherterKapitaen(gameState, teamId)?.playerId;
  return (id && kader(gameState, teamId).find((p) => p.id === id)) || null;
}

/** Alle Paare eines Kaders, jedes einmal, `a` die kleinere Kennung. */
function paareVon(spieler: KaderSpieler[]): Array<[KaderSpieler, KaderSpieler]> {
  const sortiert = [...spieler].sort((x, y) => x.id.localeCompare(y.id));
  return sortiert.flatMap((a, i) => sortiert.slice(i + 1).map((b): [KaderSpieler, KaderSpieler] => [a, b]));
}

/* ---------- T32: Aneinandergeraten ---------- */

export type HeisserMoment = { art: "niederlage"; disziplin: string } | { art: "platz"; ohne: string } | { art: "ausraster"; wer: string; disziplin: string };

/**
 * Was am letzten Spieltag passiert ist: beide standen in derselben Disziplin und die ging verloren, oder einer hat den Platz des anderen
 * bekommen (zweimal in Folge dabei gewesen, jetzt nicht, dafuer der andere derselben Klasse, der vorher fehlte).
 */
export function heisserMoment(gameState: GameState, teamId: string, a: KaderSpieler, b: KaderSpieler, spieltag: number): HeisserMoment | null {
  if (spieltag < 2) return null;
  // Auf dem Feld hat es schon geknallt (lib/morale/frust.ts): das ist der Anlass, vor allem anderen.
  const letzter = gameState.season.matchdayIds?.[spieltag - 2];
  const streit = (gameState.seasonState.frustBuch ?? []).find(
    (e) => e.seasonId === gameState.seasonState.seasonId && e.matchdayId === letzter && e.teamId === teamId && e.art !== "aufgerichtet"
      && ((e.akteurId === a.id && e.zielId === b.id) || (e.akteurId === b.id && e.zielId === a.id)),
  );
  if (streit) {
    const plan = (gameState.seasonState.disciplineSchedule ?? []).find((p) => p.seasonId === gameState.season.id && p.matchdayId === letzter);
    const slot = [plan?.discipline1, plan?.discipline2].find((d) => d?.disciplineId === streit.disciplineId);
    return { art: "ausraster", wer: streit.akteurId, disziplin: slot?.displayName ?? "der Disziplin" };
  }
  const gemeinsam = zusammenAufgestellt(gameState, teamId, a.id, b.id, spieltag - 1);
  if (gemeinsam.length) {
    const verloren = ergebnisseAm(gameState, teamId, spieltag - 1).find((z) => gemeinsam.includes(z.disciplineSide) && bilanzArtDerZeile(z) === "N");
    if (verloren) {
      const matchdayId = gameState.season.matchdayIds?.[spieltag - 2];
      const plan = (gameState.seasonState.disciplineSchedule ?? []).find((p) => p.seasonId === gameState.season.id && p.matchdayId === matchdayId);
      const disziplin = (verloren.disciplineSide === "d1" ? plan?.discipline1 : plan?.discipline2)?.displayName ?? "der Disziplin";
      return { art: "niederlage", disziplin };
    }
  }
  if (spieltag < 4 || a.player.className !== b.player.className) return null;
  const [vorvor, vor, zuletzt] = [spieltag - 3, spieltag - 2, spieltag - 1].map((t) => aufgestelltAm(gameState, teamId, t));
  if (!vorvor || !vor || !zuletzt) return null;
  for (const [ohne, neu] of [[a, b], [b, a]] as const) {
    if (vorvor.has(ohne.id) && vor.has(ohne.id) && !zuletzt.has(ohne.id) && zuletzt.has(neu.id) && !vor.has(neu.id)) return { art: "platz", ohne: ohne.id };
  }
  return null;
}

export function krachChance(input: { passungsPunkte: number; hitzkopf: boolean; reibung: boolean; starkerKapitaen: boolean }): number {
  const summe =
    KABINE_PAAR.chanceBasis +
    KABINE_PAAR.chanceJePassungsMinus * Math.max(0, -input.passungsPunkte) +
    (input.hitzkopf ? KABINE_PAAR.chanceHitzkopf : 0) +
    (input.reibung ? KABINE_PAAR.chanceReibung : 0);
  return input.starkerKapitaen ? summe / 2 : summe;
}

const KRACH_TEXT = {
  niederlage: [
    (a: string, b: string, d: string) => `Nach der Niederlage in ${d} hat ${a} die Schuld verteilt, den größten Teil an ${b}. ${b} hat mit einem Trinkkrug geantwortet. Der Krug ist hin, der Zeugwart will ihn ersetzt haben.`,
    (a: string, b: string, d: string) => `${d} ging verloren, und in der Kabine ging es weiter. ${a} und ${b} haben sich angebrüllt, bis der Zeugwart das Licht ausmachen wollte. Eine Bank steht seitdem schief.`,
  ],
  ausraster: [
    (a: string, b: string, d: string) => `In ${d} hat ${a} mitten im Wettkampf ${b} aus dem eigenen Team angegangen. In der Kabine ging es ohne Zuschauer weiter, nur nicht leiser.`,
    (a: string, b: string, d: string) => `Was ${a} in ${d} vor allen Leuten zu ${b} gesagt hat, will ${b} so nicht stehen lassen. Seitdem sitzen beide an entgegengesetzten Enden der Bank.`,
  ],
  platz: [
    (a: string, b: string) => `${b} stand diesmal in der Aufstellung, ${a} nicht. Beim Abendessen hat ${a} das sehr deutlich angesprochen, ${b} hat nicht leiser geantwortet. Ein Stuhl hat es nicht überstanden.`,
    (a: string, b: string) => `${a} saß draußen, ${b} war drin. Seit dem Morgentraining reden beide nur noch über die Kabine hinweg, und zwar laut.`,
  ],
} as const;

const T32: EreignisVorlage = {
  nr: "T32",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: ["ruege"],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const stand = spielerBeziehungenVon(gameState);
    if (!stand || spieltag < 2 || !paareAktiv(gameState, spieltag)) return null;
    // Hoechstens ein Krach je Halbserie; der Streit um den Platz (T02) zaehlt mit.
    const laenge = gameState.season.matchdayIds?.length || 20;
    const schon = ereignisEintraege(gameState).some(
      (e) => (e.katalogNr === "T32" || e.katalogNr === "T02") && e.teamId === teamId && e.seasonId === ctx.seasonId && halbserieVon(e.spieltag, laenge) === ctx.halbserie,
    );
    if (schon) return null;
    const passung = passungDe(gameState);
    const kapitaen = kapitaenVon(gameState, teamId);
    const werte = (p: KaderSpieler) => persoenlichkeitVon(p.player).werte;
    const fit = kader(gameState, teamId).filter((p) => !istVerletzt(gameState, p.id, teamId));
    const faelle = paareVon(fit).flatMap(([x, y]) => {
      const moment = heisserMoment(gameState, teamId, x, y, spieltag);
      if (!moment) return [];
      const urteil = passung(x, y);
      const wert = paarWert(stand, x.id, y.id);
      const reibung = wert <= KABINE_PAAR.reibungAb;
      // Nach einem Ausraster auf dem Feld braucht es keine schlechte Passung mehr.
      if (moment.art !== "ausraster" && urteil.wort !== "reibt-sich" && !reibung) return [];
      const unbeteiligt = kapitaen && kapitaen.id !== x.id && kapitaen.id !== y.id ? kapitaen : null;
      const chance = moment.art === "ausraster" ? 100 : krachChance({
        passungsPunkte: urteil.punkte,
        hitzkopf: werte(x).AGG >= KABINE_PAAR.hitzkopfAb || werte(y).AGG >= KABINE_PAAR.hitzkopfAb,
        reibung,
        starkerKapitaen: !!unbeteiligt && werte(unbeteiligt).FUE >= KABINE_PAAR.starkerKapitaenAb,
      });
      if (saat(`${ctx.saveId}|${ctx.seasonId}|T32|${spieltag}|${x.id}|${y.id}`) % 100 >= chance) return [];
      // Wer den Krach anfaengt: wer auf dem Feld losging bzw. den Platz verloren hat, sonst wer hitziger ist.
      const zuerst = moment.art === "ausraster" ? moment.wer === x.id : moment.art === "platz" ? moment.ohne === x.id : werte(x).AGG >= werte(y).AGG;
      const [a, b] = zuerst ? [x, y] : [y, x];
      return [{ a, b, urteil, wert, moment, chance, kapitaen: unbeteiligt }];
    });
    const s = (f: (typeof faelle)[number]) => saat(`${ctx.saveId}|${ctx.seasonId}|T32|${f.a.id}|${f.b.id}`);
    const fall = faelle.sort((x, y) => y.chance - x.chance || s(x) - s(y))[0];
    if (!fall) return null;
    const { a, b, urteil, moment } = fall;
    const paar = `${a.name} und ${b.name}`;
    const beziehung = (punkte: number) => ({ art: "beziehung" as const, wer: `${paar}:`, verdeckt: true, paare: [{ a: a.id, b: b.id, punkte }] });
    const moral = (p: KaderSpieler, punkte: number) => ({ art: "moral" as const, spielerIds: [p.id], punkte, wer: p.name });

    const optionen: EreignisOption[] = [];
    if (fall.kapitaen) {
      const stark = persoenlichkeitVon(fall.kapitaen.player).werte.FUE >= KABINE_PAAR.starkerKapitaenAb;
      optionen.push({
        id: "kapitaen",
        label: `${fall.kapitaen.name} schlichten lassen`,
        detail: `${fall.kapitaen.name} trägt die Binde und setzt sich mit beiden hin, bis eine Hand ausgestreckt ist.`,
        folgen: [moral(a, KABINE_PAAR.schlichtenMoral), moral(b, KABINE_PAAR.schlichtenMoral), beziehung(stark ? KABINE_PAAR.schlichtenStark : KABINE_PAAR.schlichten)],
      });
    }
    const fair = [a, b].every((p) => persoenlichkeitVon(p.player).werte.FAI >= KABINE_PAAR.fairAb);
    optionen.push(
      {
        id: "ring",
        label: "Im Ring austragen lassen",
        detail: "Drei Runden vor Publikum, ohne Wertung. Danach ist Ruhe oder Krieg.",
        folgen: [{ art: "fans", prozent: KABINE_PAAR.ringFans }, { art: "vertrauen", punkte: KABINE_PAAR.ringVertrauen }, beziehung(fair ? KABINE_PAAR.ringBeziehung : -KABINE_PAAR.ringBeziehung)],
      },
      {
        id: "ansage",
        label: "Klare Ansage an beide",
        detail: "Schluss damit, und zwar heute.",
        folgen: [moralFolge(gameState, teamId, a, "ruege"), moralFolge(gameState, teamId, b, "ruege"), { art: "vertrauen", punkte: KABINE_PAAR.ansageVertrauen }],
      },
      {
        id: "laufen",
        label: "Laufen lassen",
        detail: "Du mischst dich nicht ein.",
        folgen: [
          beziehung(KABINE_PAAR.laufenBeziehung),
          { art: "moral", spielerIds: kader(gameState, teamId).map((p) => p.id), punkte: KABINE_PAAR.laufenKabine, wer: "Kabine" },
        ],
      },
    );

    const texte = KRACH_TEXT[moment.art];
    const text = texte[saat(`${ctx.saveId}|${ctx.seasonId}|T32|text|${a.id}|${b.id}`) % texte.length]!(a.name, b.name, moment.art === "platz" ? "" : moment.disziplin);
    const warum = urteil.geschichte ?? urteil.gruende.filter((g) => g.punkte < 0).slice(0, 2).map((g) => g.text).join(" · ");
    return {
      spielerId: a.id,
      partnerId: b.id,
      titel: `${paar}: Es hat geknallt`,
      text: [text],
      kacheln: [
        { label: "Passung", wert: PASSUNG_WORT[urteil.wort] },
        { label: "Warum", wert: warum || "alter Ärger" },
        { label: "Auslöser", wert: moment.art === "ausraster" ? "Ausraster im Wettkampf" : moment.art === "niederlage" ? "gemeinsam verloren" : "Platz verloren" },
        ...(familienWort(a.id, b.id) ? [{ label: "Familie", wert: `${b.name}: ${familienWort(a.id, b.id)}` }] : []),
      ],
      vorab: [
        { art: "moral", spielerIds: [a.id, b.id], punkte: KABINE_PAAR.krachMoral, wer: "Beide" },
        { art: "beziehung", wer: `${paar}:`, paare: [{ a: a.id, b: b.id, punkte: KABINE_PAAR.krachBeziehung }] },
      ],
      standardOptionId: "laufen",
      optionen,
    } satisfies EreignisBrief;
  },
};

/* ---------- T33: Zusammengewachsen ---------- */

/** Paare im Kader, die gemeinsam gespielt und eine Stufe erreicht haben, die noch keiner erzaehlt hat. */
export function offeneStufen(gameState: GameState, teamId: string): Array<{ a: KaderSpieler; b: KaderSpieler; einsaetze: number; neu: PaarStufe[] }> {
  const stand = spielerBeziehungenVon(gameState);
  if (!stand) return [];
  return paareVon(kader(gameState, teamId)).flatMap(([a, b]) => {
    // „Zusammengewachsen“ und „jetzt Rivalen“ erzaehlen Fremde, die sich finden: Familie ist das schon (2.1.).
    if (bandZwischen(a.id, b.id)) return [];
    const eintrag = paarEintrag(stand, a.id, b.id);
    if (!eintrag?.gemeinsam) return [];
    const neu = paarStufen(stand, a.id, b.id).filter((s) => !eintrag.gemeldet?.includes(s));
    return neu.length ? [{ a, b, einsaetze: eintrag.gemeinsam, neu }] : [];
  });
}

const T33: EreignisVorlage = {
  nr: "T33",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const stand = spielerBeziehungenVon(gameState);
    if (!stand || !paareAktiv(gameState, spieltag)) return null;
    const s = (a: string, b: string) => saat(`${ctx.saveId}|${ctx.seasonId}|T33|${a}|${b}`);
    const fall = offeneStufen(gameState, teamId)
      .filter((f) => f.neu.includes("bund"))
      .sort((x, y) => y.einsaetze - x.einsaetze || s(x.a.id, x.b.id) - s(y.a.id, y.b.id))[0];
    if (!fall) return null;
    const { a, b, einsaetze } = fall;
    const paar = `${a.name} und ${b.name}`;
    const laenge = gameState.season.matchdayIds?.length || 20;
    const beideFit = [a, b].every((p) => !istVerletzt(gameState, p.id, teamId));
    const moral = (p: KaderSpieler, punkte: number) => ({ art: "moral" as const, spielerIds: [p.id], punkte, wer: p.name });
    const neider = kader(gameState, teamId)
      .filter((p) => p.id !== a.id && p.id !== b.id && [a.id, b.id].some((x) => beziehungFuer(stand, p.id, x) <= KABINE_PAAR.reibungAb))
      .map((p) => p.id);

    const optionen: EreignisOption[] = [];
    // Nur versprechen, was noch zu halten ist.
    const versprechbar = beideFit && laenge - spieltag + 1 >= KABINE_PAAR.zusammenEinsaetze;
    if (versprechbar) {
      optionen.push({
        id: "auflaufen",
        label: "Gemeinsam auflaufen lassen",
        detail: `Du versprichst beiden, sie in den nächsten drei Spieltagen zweimal in dieselbe Disziplin zu stellen.`,
        folgen: [
          moral(a, KABINE_PAAR.zusammenMoral),
          moral(b, KABINE_PAAR.zusammenMoral),
          {
            art: "zusage",
            spielerId: a.id,
            wer: a.name,
            einsaetze: KABINE_PAAR.zusammenEinsaetze,
            spieltage: KABINE_PAAR.zusammenSpieltage,
            gehalten: 0,
            gebrochen: KABINE_PAAR.zusammenGebrochen,
            kabine: { art: "zusammen", partnerId: b.id, partner: b.name },
          },
        ],
      });
    }
    optionen.push(
      {
        id: "feiern",
        label: "Öffentlich feiern",
        detail: "Ihr macht es bekannt, mit Foto und allem.",
        folgen: [
          { art: "fans", prozent: KABINE_PAAR.feiernFans },
          moral(a, KABINE_PAAR.feiernMoral),
          moral(b, KABINE_PAAR.feiernMoral),
          ...(neider.length ? [{ art: "moral" as const, spielerIds: neider, punkte: KABINE_PAAR.feiernNeid, wer: "Wer mit einem der beiden Ärger hat" }] : []),
        ],
      },
      { id: "kenntnis", label: "Zur Kenntnis nehmen", detail: "Du freust dich leise.", folgen: [] },
    );
    return {
      spielerId: a.id,
      partnerId: b.id,
      // Am Saisonende läuft der Brief ab, solange noch genug Spieltage für die versprochenen Einsätze bleiben.
      ...(versprechbar ? { fristSpieltage: Math.min(EREIGNIS_FRIST_SPIELTAGE, laenge - spieltag + 2 - KABINE_PAAR.zusammenEinsaetze) } : {}),
      titel: `${paar}: Das hält`,
      text: [`${einsaetze} gemeinsame Einsätze später ist es nicht mehr zu übersehen: ${paar} gibt es nur noch zu zweit. Die Kabine hat dafür schon einen Namen, den hier niemand wiederholt.`],
      kacheln: [
        { label: "Beziehung", wert: BEZIEHUNG_STUFE_NAME.bund },
        { label: "Gemeinsame Einsätze", wert: String(einsaetze) },
        { label: "Passung", wert: PASSUNG_WORT[passungDe(gameState)(a, b).wort] },
      ],
      paarGemeldet: { a: a.id, b: b.id, stufen: ["freund", "bund"] },
      standardOptionId: "kenntnis",
      optionen,
    } satisfies EreignisBrief;
  },
};

export const KABINE_PAAR_VORLAGEN = { T32, T33 } as const;

/**
 * BERICHTE ohne Wahl: „befreundet“ und „jetzt Rivalen“. Nur fuer menschlich gefuehrte Klubs (sie haben keine Folgen); gemerkt wird die Stufe
 * bei allen, damit sie nach einem Wechsel nicht neu erzaehlt wird. Ein faelliger Bund bleibt fuer den Brief stehen.
 */
export function erzaehlePaare(gameState: GameState, input: { teamId: string; spieltag: number; mensch: boolean }): GameState {
  const { teamId, spieltag, mensch } = input;
  if (!paareAktiv(gameState, spieltag)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  let stand = gameState;
  for (const { a, b, einsaetze, neu } of offeneStufen(gameState, teamId)) {
    // Kommt heute schon der Krach (T32) zu diesem Paar, wartet der Gegenbericht: erst zaehlt, was aus der Antwort wird.
    const krachHeute = ereignisEintraege(stand).some(
      (e) => e.katalogNr === "T32" && e.teamId === teamId && e.seasonId === seasonId && e.spieltag === spieltag && [e.spielerId, e.partnerId].includes(a.id) && [e.spielerId, e.partnerId].includes(b.id),
    );
    const erzaehlt = neu.filter((s) => (s === "rivale" && !krachHeute) || (s === "freund" && !neu.includes("bund")));
    if (!erzaehlt.length) continue;
    const beziehungen = spielerBeziehungenVon(stand)!;
    stand = { ...stand, seasonState: { ...stand.seasonState, spielerBeziehungen: mitPaarGemeldet(beziehungen, a.id, b.id, erzaehlt) } };
    if (!mensch) continue;
    for (const stufe of erzaehlt) {
      const paar = `${a.name} und ${b.name}`;
      const freund = stufe === "freund";
      const bericht: EreignisEintrag = {
        id: `${seasonId}:${spieltag}:${teamId}:T33:${a.id}|${b.id}:${stufe}`,
        katalogNr: "T33",
        ebene: "team",
        absender: "kabine",
        art: "bericht",
        pflicht: false,
        teamId,
        spielerId: a.id,
        partnerId: b.id,
        seasonId,
        spieltag,
        matchdayId: stand.season.matchdayIds?.[spieltag - 1] ?? "",
        platz: "nachtrag",
        nachtrag: true,
        titel: freund ? `${paar}: Da ist was gewachsen` : `${paar}: Der Ton wird rauer`,
        text: [
          freund
            ? `${einsaetze} gemeinsame Einsätze später stehen ${paar} auch nach dem Training noch zusammen. Die Kabine nennt das Freundschaft.`
            : `Zwischen ${paar} ist es inzwischen mehr als Reibung. Wundere dich nicht, wenn sich bald jemand bei dir meldet.`,
        ],
        kacheln: [
          { label: "Beziehung", wert: BEZIEHUNG_STUFE_NAME[stufeFuerWert(paarWert(spielerBeziehungenVon(stand), a.id, b.id))] },
          { label: "Gemeinsame Einsätze", wert: String(einsaetze) },
        ],
        standardOptionId: null,
        fristSpieltage: null,
        antwort: { optionId: "nachtrag", von: "ki", spieltag, wirkung: [] },
      };
      stand = mitEreignisBuch(stand, [...ereignisEintraege(stand), bericht]);
    }
  }
  return stand;
}

/**
 * Antwort der KI nach Charakter des Sportchefs. Delegierte Menschen nie mit Versprechen, nie in den Ring, nie „laufen“.
 * T32: Publikumsliebling inszeniert den Ring, harmonische Chefs lassen schlichten, sonst Ansage (nie „laufen“: kein Chef ist so gleichgueltig).
 * T33: sehr harmonische versprechen den Einsatz, Publikumsliebling feiert, sonst zur Kenntnis.
 */
export function kabinePaarKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegiert: boolean): string | null {
  if (eintrag.katalogNr !== "T32" && eintrag.katalogNr !== "T33") return null;
  const profil = getTeamGeneralManager(gameState, team.teamId)?.profile;
  const harmonie = profil?.harmony ?? 5;
  const publikum = profil?.popularity ?? 5;
  const da = (id: string) => eintrag.optionen?.some((o) => o.id === id) ?? false;
  if (eintrag.katalogNr === "T32") {
    if (!delegiert && publikum >= 7 && da("ring")) return "ring";
    if (harmonie >= 5 && da("kapitaen")) return "kapitaen";
    return "ansage";
  }
  if (!delegiert && harmonie >= 7 && da("auflaufen")) return "auflaufen";
  return publikum >= 7 && da("feiern") ? "feiern" : "kenntnis";
}
