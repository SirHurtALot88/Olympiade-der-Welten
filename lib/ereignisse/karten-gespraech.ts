/**
 * KARTEN-GESPRAECH (30.12., Regel `kartenStrafen`, Doku `docs/regeln/schiri-strafen.md`): nach Rot oder ab der dritten Karte der Saison
 * ein Brief mit vier Antworten. Die Antwort entscheidet fuer DIESE Karte, wer zahlt (statt der Hausregel); gebucht wird in
 * `lib/resolve/karten-strafe-buchung.ts`. Ersetzt den alten Strafbrief S01 und nutzt dessen Nummer auf eigenem Platz `karte`.
 */
import type { GameState, KartenAntwort, KartenHaltung, KartenStrafeZahler, Team } from "@/lib/data/olyDataTypes";
import { wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { kader, moralVon, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext } from "@/lib/ereignisse/katalog";
import { haltungNach, type CharakterRegel } from "@/lib/ereignisse/katalog-spieler";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";
import { kartenStrafenAktivFuer } from "@/lib/resolve/karten-strafen";
import { ereignisEintraege, istOffen, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { setzeStrafenHausregel, wechsleKartenZahler, type KartenEntscheidung } from "@/lib/resolve/karten-strafe-buchung";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import type { KartenStrafeZeile } from "@/lib/resolve/karten-strafe-buchung";

/** Ab der wievielten Karte der Saison auch Gelb und Zeitstrafe ein Gespraech ausloesen (Rot immer). */
export const GESPRAECH_AB_KARTE = 3;
/** Moral je Antwort und Haltung (Konzept 29.12., ungemessene Vorschlaege). */
export const GESPRAECH_MORAL: Record<KartenAntwort, Record<KartenHaltung, number>> = {
  passt: { einsichtig: 1, normal: 5, stur: 6 },
  ruegen: { einsichtig: 0, normal: -2, stur: -6 },
  selbst: { einsichtig: -4, normal: -7, stur: -10 },
  klubstrafe: { einsichtig: -8, normal: -13, stur: -18 },
};
/** Ein Star unter dieser Moral droht zu gehen: der KI-Klub ist eine Stufe milder. */
export const KI_MILDE_MORAL = 40;
/** Art eines KI-Klubs aus Manieren und Harmonie (0 bis 10); die Grenzen treffen die Verteilung des Konzepts (11 / 12 / 14 / 3). */
export const KI_STRENG_MANIEREN = 9;
export const KI_SELBST_MANIEREN = 5.5;
export const KI_MILD_MANIEREN = 2.5;
export const KI_MILD_HARMONIE = 8;

const HALTUNG: CharakterRegel = {
  neutral: "nimmt es, wie es kommt",
  mag: { fair: "sieht den Fehler ein", disciplined: "sieht den Fehler ein" },
  stoert: { diva: "fühlt sich im Recht", renegade: "fühlt sich im Recht", feisty: "fühlt sich im Recht" },
};

export function kartenHaltung(p: KaderSpieler): { haltung: KartenHaltung; grund: string } {
  const { haltung, grund } = haltungNach(p, HALTUNG);
  return { haltung: haltung === "mag" ? "einsichtig" : haltung === "stoert" ? "stur" : "normal", grund };
}

const KARTE_WORT = { gelb: "die Gelbe Karte", zeit: "eine Zeitstrafe", rot: "Rot" } as const;
const ANTWORTEN: ReadonlyArray<{ id: KartenAntwort; label: string; detail: string }> = [
  { id: "passt", label: "Passt schon", detail: "Der Klub zahlt, mehr sagst du nicht." },
  { id: "ruegen", label: "Rügen", detail: "Der Klub zahlt, aber du wirst deutlich." },
  { id: "selbst", label: "Zahlt selbst", detail: "Die Strafe wird vom Gehalt einbehalten." },
  { id: "klubstrafe", label: "Klubstrafe obendrauf", detail: "Die Strafe doppelt vom Gehalt, die zweite geht an die Liga." },
];

/**
 * Die Moral, wie sie in diesem Gespraech steht. Ohne gespeicherten Wert (noch kein Spieltag gewertet) rechnet sie wie das Spielerprofil,
 * samt der Punkte aus dem Ereignisbuch: sonst staende dort bis zum ersten Spieltag 50, egal was man antwortet.
 */
export function kartenMoral(gameState: GameState, playerId: string, teamId: string): number {
  const gespeichert = gameState.playerMoraleState?.find((m) => m.playerId === playerId)?.morale;
  return Math.round(gespeichert ?? assessPlayerMorale({ gameState, playerId, teamId })?.morale ?? 50);
}

/** Hausregel umstellen: gilt fuer alle naechsten Karten und fuer jede Karte, deren Gespraech noch offen ist. */
export function stelleHausregelUm(gameState: GameState, teamId: string, zahler: KartenStrafeZahler): GameState {
  let stand = setzeStrafenHausregel(gameState, teamId, zahler);
  const offen = ereignisEintraege(stand).filter((e) => e.teamId === teamId && e.platz === "karte" && istOffen(e));
  if (!offen.length) return stand;
  for (const e of offen) {
    const folge = e.optionen?.flatMap((o) => o.folgen).find((f) => f.art === "karte") as KartenEntscheidung | undefined;
    if (folge) stand = wechsleKartenZahler(stand, teamId, folge, zahler);
  }
  const ids = new Set(offen.map((e) => e.id));
  return mitEreignisBuch(stand, ereignisEintraege(stand).map((e) => (ids.has(e.id) ? { ...e, standardOptionId: zahler === "spieler" ? "selbst" : "passt" } : e)));
}

/** Die Karten des letzten Spieltags, ueber die gesprochen wird: je Spieler die teuerste. */
function anlaesse(gameState: GameState, ctx: EreignisKontext): KartenStrafeZeile[] {
  const vorher = gameState.season.matchdayIds?.[ctx.spieltag - 2];
  const alle = gameState.seasonState.kartenStrafenStand?.strafen ?? [];
  if (!vorher) return [];
  const gesehen = new Map<string, number>();
  const jeSpieler = new Map<string, KartenStrafeZeile>();
  for (const z of alle) {
    if (z.s !== ctx.seasonId) continue;
    const nummer = (gesehen.get(z.p) ?? 0) + 1;
    gesehen.set(z.p, nummer);
    if (z.t !== ctx.teamId || z.m !== vorher || z.g || (z.art !== "rot" && nummer < GESPRAECH_AB_KARTE)) continue;
    const bisher = jeSpieler.get(z.p);
    if (!bisher || z.c > bisher.c) jeSpieler.set(z.p, z);
  }
  return [...jeSpieler.values()];
}

export function kartenGespraecheFuer(gameState: GameState, ctx: EreignisKontext): Array<EreignisBrief & { spielerId: string }> {
  if (!kartenStrafenAktivFuer(gameState)) return [];
  return anlaesse(gameState, ctx).flatMap((z) => {
    const p = kader(gameState, ctx.teamId).find((x) => x.id === z.p);
    if (!p) return [];
    const { haltung, grund } = kartenHaltung(p);
    const optionen: EreignisOption[] = ANTWORTEN.map((a) => ({
      id: a.id,
      label: a.label,
      detail: a.detail,
      folgen: [
        {
          art: "karte",
          seasonId: z.s,
          matchdayId: z.m,
          disziplinId: z.d,
          spielerId: z.p,
          wer: p.name,
          karte: z.art,
          cent: z.c,
          zahler: a.id === "selbst" || a.id === "klubstrafe" ? "spieler" : "klub",
          klubstrafe: a.id === "klubstrafe",
          antwort: a.id,
          haltung,
        },
        { art: "moral", spielerIds: [p.id], punkte: GESPRAECH_MORAL[a.id][haltung], wer: p.name, grund },
      ],
    }));
    return [
      {
        spielerId: p.id,
        titel: `Gespräch mit ${p.name}`,
        text: [`Am letzten Spieltag hat ${p.name} ${KARTE_WORT[z.art]} gesehen. ${p.name} ${grund}.`, "Wie gehst du damit um?"],
        kacheln: [
          { label: "Strafe", wert: `${(z.c / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: z.c < 5 ? 2 : 1 })} C` },
          { label: "Moral heute", wert: String(kartenMoral(gameState, p.id, ctx.teamId)) },
        ],
        optionen,
        // Ohne Antwort bleibt es bei dem, was die Hausregel schon gebucht hat.
        standardOptionId: z.z === "spieler" ? "selbst" : "passt",
      },
    ];
  });
}

/** KI-Klubs und delegierte Manager: Art aus Manieren und Harmonie, bei einem gefaehrdeten Star eine Stufe milder. */
export function kartenGespraechKi(gameState: GameState, eintrag: EreignisEintrag, team: Team): KartenAntwort {
  const art = gameState.teamIdentities?.find((t) => t.teamId === team.teamId);
  const manieren = art?.manners ?? 5;
  const harmonie = art?.harmony ?? 5;
  const spielerId = eintrag.spielerId ?? "";
  const wiederholung = (gameState.seasonState.kartenStrafenStand?.gespraeche ?? []).some((g) => g.s === eintrag.seasonId && g.t === team.teamId && g.p === spielerId);
  let stufe: number;
  if (manieren >= KI_STRENG_MANIEREN) stufe = wiederholung ? 3 : 2;
  else if (manieren >= KI_SELBST_MANIEREN) stufe = 2;
  else if (manieren <= KI_MILD_MANIEREN && harmonie < KI_MILD_HARMONIE) stufe = 0;
  else stufe = 1;
  if (stufe > 0 && wichtigkeitVon(gameState, team.teamId, spielerId) === "star" && moralVon(gameState, spielerId) < KI_MILDE_MORAL) stufe -= 1;
  return ANTWORTEN[stufe]!.id;
}
