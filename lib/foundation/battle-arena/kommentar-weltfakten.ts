/**
 * KOMMENTATOREN-GESPRAECH, Weltfakten (26.12., docs/regeln/kommentar-gespraech.md): echte Fakten aus dem Spielstand fuer Gorrak und Vex,
 * fuer jede Disziplin gleich. Reine Funktion, reine Anzeige: liest nur GEBUCHTE Spieltage VOR `matchdayId`, rechnet keine zweite Wertung
 * (Tabelle aus `ladeSaison`/`tabelle`, PP aus `baueSaisonModell`, MVP aus `berechneAwards`, Derby aus `derbyIntensitaetZwischen`,
 * Zuwachs aus `baueEntwicklungsRangliste`). Keine Staerkewerte, nichts zum Karriereende. Fehlt eine Quelle, fehlt der Fakt.
 *
 * ZWEI AUSNAHMEN VON „VOR DIESEM SPIEL“: der Saisonzuwachs ist der Stand von heute; ist `matchdayId` schon gebucht, entfaellt er.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneAwards, type AwardsRangfolge } from "@/lib/awards/awards-vergabe";
import { baueEntwicklungsRangliste } from "@/lib/foundation/bestenlisten/entwicklung-modell";
import { baueSaisonModell } from "@/lib/medaillen/medaillen-modell";
import { moeglichePunkteJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import { DERBY_AB_INTENSITAET, derbyIntensitaetZwischen } from "@/lib/rivalries/derby";
import { getLeagueOf } from "@/lib/season/league-split";
import { folge, verlauf } from "@/lib/zeitung/baustein";
import { fertigeSpieltage, ladeSaison, tabelle, type Saison } from "@/lib/zeitung/lage";

export type Weltfakt = {
  art: string;
  seite: 0 | 1 | null;
  spieler: string | null;
  gewicht: number;
  w: Record<string, string | number | boolean>;
  quelle: string;
};

export type WeltfaktenEingabe = {
  matchdayId: string;
  disciplineId: string;
  /** [Heim, Gast], in der Reihenfolge der Arena-Seiten 0 und 1. */
  teams: readonly [string, string];
  /** Teilnehmer je Seite (Spieler-IDs). */
  spieler: readonly [readonly string[], readonly string[]];
};

const GEWICHT: Record<string, number> = {
  derby: 9, spitzenreiter: 8, spitze_nah: 8, sieglos: 7, siegesserie: 7, ungeschlagen: 7, disziplin_sieglos: 7, disziplin_stark: 7,
  debuet: 7, steigerung: 7, mvp: 7.2, schwach_zuletzt: 6, stark_zuletzt: 6, form: 6, zuwachs: 6, disziplin_top: 6, revanche: 6,
  mvp_spitze: 7.5, rueckkehr: 5, exklub: 5, teambester: 4, keller: 4, erstes_mal: 3,
};

const ZAHLWORT = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
export function zahlwort(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 12 ? ZAHLWORT[n]! : String(n).replace(".", ",");
}
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** „ein Punkt“, „zwei Punkte“, „1,5 Punkte“. */
export function punkteText(n: number): string {
  const r = Math.round(n * 10) / 10;
  return r === 1 ? "ein Punkt" : `${zahlwort(r)} Punkte`;
}
const zahl1 = (n: number) => n.toFixed(1).replace(".", ",");

export function baueKommentarWeltfakten(gameState: GameState, eingabe: WeltfaktenEingabe): Weltfakt[] {
  const { matchdayId, disciplineId, teams, spieler } = eingabe;
  const index = gameState.season.matchdayIds.indexOf(matchdayId);
  if (index <= 0) return [];
  const seasonId = gameState.season.id;
  const fakten: Weltfakt[] = [];
  const neu = (art: string, seite: 0 | 1 | null, name: string | null, w: Weltfakt["w"], quelle: string) =>
    fakten.push({ art, seite, spieler: name, gewicht: GEWICHT[art] ?? 1, w, quelle });

  const spielerById = new Map(gameState.players.map((p) => [p.id, p] as const));
  const disziplinName = gameState.disciplines.find((d) => d.id === disciplineId)?.name ?? disciplineId;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;

  // ---------------- Teams: Tabelle, Serien, Disziplin-Duelle, Begegnungen ----------------
  const saisonen = new Map<string, Saison>();
  const saisonDer = (teamId: string): Saison => {
    const tier = getLeagueOf(gameState, teamId);
    const schluessel = tier ?? "alle";
    let s = saisonen.get(schluessel);
    if (!s) {
      s = ladeSaison(gameState, { saveId: "", liga: tier === "liga1" ? 1 : tier === "liga2" ? 2 : null });
      saisonen.set(schluessel, s);
    }
    return s;
  };
  teams.forEach((teamId, i) => {
    const seite = i as 0 | 1;
    const saison = saisonDer(teamId);
    const tage = saison.tage.filter((t) => t.nr <= index);
    if (!saison.klubs.has(teamId) || !tage.length) return;
    const nr = tage[tage.length - 1]!.nr;
    const ligaText = saison.liga ? `Liga ${saison.liga}` : "Liga";

    const zeilen = tabelle(saison, saison.klubs, nr);
    const eigene = zeilen.find((z) => z.klub.id === teamId)!;
    const spitze = zeilen[0]!;
    const beleg = `Tabelle ${ligaText} nach Spieltag ${nr}: Platz ${eigene.rang}, ${zahl1(eigene.punkte).replace(",0", "")} Punkte, Spitze ${zahl1(spitze.punkte).replace(",0", "")}`;
    if (eigene.rang === 1) {
      const vor = eigene.punkte - (zeilen[1]?.punkte ?? eigene.punkte);
      if (vor > 0) neu("spitzenreiter", seite, null, { punkte: punkteText(vor) }, beleg);
    } else {
      const ab = Math.round((spitze.punkte - eigene.punkte) * 10) / 10;
      if (eigene.rang <= 5 && ab > 0 && ab <= 3) {
        neu("spitze_nah", seite, null, { rang: zahlwort(eigene.rang), punkte: punkteText(ab), fehlt: `Es ${ab === 1 ? "fehlt" : "fehlen"} noch ${punkteText(ab)}` }, beleg);
      } else if (eigene.rang > zeilen.length - 3) {
        neu("keller", seite, null, { rang: zahlwort(eigene.rang) }, beleg);
      }
    }

    const spiele = verlauf(saison, teamId, nr);
    const sieglos = folge(spiele, (a) => a !== "s");
    const serie = folge(spiele, (a) => a === "s");
    const ungeschlagen = folge(spiele, (a) => a !== "n");
    if (sieglos >= 3) neu("sieglos", seite, null, { n: zahlwort(sieglos) }, `Tagesduelle: seit ${sieglos} Spieltagen ohne Sieg (bis Spieltag ${nr})`);
    if (serie >= 3) neu("siegesserie", seite, null, { n: zahlwort(serie) }, `Tagesduelle: ${serie} Siege in Folge (bis Spieltag ${nr})`);
    else if (ungeschlagen >= 4) neu("ungeschlagen", seite, null, { n: zahlwort(ungeschlagen) }, `Tagesduelle: seit ${ungeschlagen} Spieltagen ungeschlagen`);

    let auftritte = 0;
    let siege = 0;
    for (const tag of tage) {
      for (const p of tag.paarungen) {
        if (p.a !== teamId && p.b !== teamId) continue;
        for (const d of p.duelle) {
          if (d.disziplinId !== disciplineId) continue;
          auftritte += 1;
          if (p.a === teamId ? d.punkteA > d.punkteB : d.punkteB > d.punkteA) siege += 1;
        }
      }
    }
    const belegDisziplin = `${disziplinName} diese Saison: ${auftritte} Auftritte, ${siege} Siege`;
    if (auftritte >= 2 && siege === 0) neu("disziplin_sieglos", seite, null, { n: zahlwort(auftritte) }, belegDisziplin);
    if (auftritte >= 2 && siege === auftritte) neu("disziplin_stark", seite, null, { n: zahlwort(auftritte), nGross: gross(zahlwort(auftritte)) }, belegDisziplin);

    const gegnerId = teams[1 - seite]!;
    const letzte = [...spiele].reverse().find((s) => s.gegnerId === gegnerId);
    if (letzte?.ausgang === "n") neu("revanche", seite, null, {}, `Spieltag ${letzte.nr}: ${letzte.eigen} zu ${letzte.gegner} gegen ${teamName(gegnerId)} verloren`);
  });
  const [heimId, gastId] = teams;
  const intensitaet = derbyIntensitaetZwischen(gameState, heimId, gastId);
  if (intensitaet >= DERBY_AB_INTENSITAET) neu("derby", null, null, {}, `Rivalität ${teamName(heimId)} / ${teamName(gastId)}, Stufe ${intensitaet}`);

  // ---------------- Personen ----------------
  const fertig = new Set(fertigeSpieltage(gameState));
  const modell = baueSaisonModell(gameState, null);
  const buchungen = modell.buchungen.filter((b) => b.spieltag > 0 && b.spieltag <= index && fertig.has(b.spieltag));

  // Einsaetze (auch mit Platz und Feldgroesse) aus den gebuchten Leistungen.
  const ergebnisTag = new Map<string, number>();
  for (const r of gameState.seasonState.matchdayResults ?? []) {
    const t = gameState.season.matchdayIds.indexOf(r.matchdayId) + 1;
    if (r.seasonId === seasonId && r.status === "preview_applied" && t > 0 && t <= index && fertig.has(t)) ergebnisTag.set(r.id, t);
  }
  type Einsatz = { tag: number; disziplin: string; teamId: string; platz: number; feld: number };
  const einsaetze = new Map<string, Einsatz[]>();
  const feld = new Map<string, number>();
  const leistungen = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((p) => ergebnisTag.has(p.matchdayResultId));
  for (const p of leistungen) {
    const k = `${p.matchdayResultId}|${p.disciplineId}`;
    feld.set(k, (feld.get(k) ?? 0) + 1);
  }
  for (const p of leistungen) {
    const liste = einsaetze.get(p.playerId) ?? [];
    liste.push({ tag: ergebnisTag.get(p.matchdayResultId)!, disziplin: p.disciplineId, teamId: p.teamId, platz: p.rankInDiscipline ?? 0, feld: feld.get(`${p.matchdayResultId}|${p.disciplineId}`)! });
    einsaetze.set(p.playerId, liste);
  }
  for (const l of einsaetze.values()) l.sort((a, b) => a.tag - b.tag);
  const teamHatDisziplin = new Set(leistungen.filter((p) => p.disciplineId === disciplineId).map((p) => p.teamId));

  const rangVon = (werte: Map<string, number>) =>
    new Map([...werte].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id], i) => [id, i + 1] as const));
  const ppDisziplin = new Map<string, number>();
  const ppGesamt = new Map<string, number>();
  const ppTag = new Map<string, Map<number, number>>();
  for (const b of buchungen) {
    ppGesamt.set(b.playerId, (ppGesamt.get(b.playerId) ?? 0) + b.pp);
    if (b.disziplinId === disciplineId) ppDisziplin.set(b.playerId, (ppDisziplin.get(b.playerId) ?? 0) + b.pp);
    const t = ppTag.get(b.playerId) ?? new Map<number, number>();
    t.set(b.spieltag, (t.get(b.spieltag) ?? 0) + b.pp);
    ppTag.set(b.playerId, t);
  }
  const disziplinRang = rangVon(ppDisziplin);

  // MVP-Rennen: dieselbe Rangfolge wie die Awards (beide Ligen), nur mit den Buchungen vor diesem Spiel.
  const rang: AwardsRangfolge = {};
  if (buchungen.length) berechneAwards({ gameState, modell: { ...modell, buchungen } }, { rang });
  const mvpListe = rang.mvp ?? [];
  const mvpRang = new Map(mvpListe.map((x, i) => [x.id, i + 1] as const));
  const [erster, zweiter] = mvpListe;
  let spitze: Record<string, string> | null = null;
  if (erster && zweiter) {
    const abstand = zahl1(erster.wert - zweiter.wert);
    const m = spielerById.get(erster.id)?.name;
    const m2 = spielerById.get(zweiter.id)?.name;
    if (m && m2 && abstand !== "0,0") spitze = { m, m2, abstand };
    if (spitze) neu("mvp_spitze", null, null, spitze, `MVP-Rennen beider Ligen: ${m} ${zahl1(erster.wert)} PP, ${m2} ${zahl1(zweiter.wert)} PP`);
  }

  // Zuwachs ist der Stand von heute: nur solange dieser Spieltag noch nicht gebucht ist.
  const zuwachsRang = new Map(fertig.has(index + 1) ? [] : baueEntwicklungsRangliste(gameState).map((z, i) => [z.playerId, i + 1] as const));

  const teilnehmer = [...spieler[0].map((id) => [id, 0] as const), ...spieler[1].map((id) => [id, 1] as const)];
  const besterMvp = teilnehmer.filter(([id]) => (mvpRang.get(id) ?? 99) <= 50).sort((a, b) => mvpRang.get(a[0])! - mvpRang.get(b[0])!)[0];
  if (besterMvp) {
    const [id, seite] = besterMvp;
    const name = spielerById.get(id)?.name;
    if (name) neu("mvp", seite, name, { p: zahlwort(mvpRang.get(id)!), ...(spitze ?? {}) }, `MVP-Rennen beider Ligen: ${name} Platz ${mvpRang.get(id)}, ${zahl1(ppGesamt.get(id) ?? 0)} PP${spitze ? `; vorn ${spitze.m} ${zahl1(erster.wert)} PP vor ${spitze.m2} ${zahl1(zweiter.wert)} PP` : ""}`);
  }

  // Teambester: meiste PP fuer das Team, mindestens drei Einsaetze.
  const teambester = teams.map((teamId) => {
    let best: { id: string; pp: number } | null = null;
    for (const [id, liste] of einsaetze) {
      const eigene = liste.filter((e) => e.teamId === teamId).length;
      const pp = ppGesamt.get(id) ?? 0;
      if (eigene && (!best || pp > best.pp)) best = { id, pp };
    }
    return best && einsaetze.get(best.id)!.length >= 3 && best.pp > 0 ? best.id : null;
  });

  for (const [id, seite] of teilnehmer) {
    const name = spielerById.get(id)?.name;
    if (!name) continue;
    const teamId = teams[seite]!;
    const gegnerId = teams[1 - seite]!;
    const liste = einsaetze.get(id) ?? [];
    const wechsel = (gameState.transferHistory ?? []).filter((t) => t.playerId === id && t.source !== "ai_roster_fill");

    if (!liste.length) {
      // Neu geholt und noch ohne Einsatz. Die Zugaenge vor dem ersten Spieltag der ersten Saison sind der Draft.
      const zugang = wechsel.find(
        (t) => t.seasonId === seasonId && t.toTeamId === teamId && (/\d+$/.exec(seasonId)?.[0] !== "1" || gameState.season.matchdayIds.indexOf(t.matchdayId ?? "") > 0),
      );
      if (zugang) neu("debuet", seite, name, { abloesefrei: !zugang.fee }, `Transfer ${zugang.matchdayId ?? seasonId}: ${name} zu ${teamName(teamId)}, Ablöse ${zugang.fee ?? 0}, noch kein Einsatz`);
    }

    const hier = liste.filter((e) => e.disziplin === disciplineId && e.platz > 0);
    if (liste.length && !hier.length && teamHatDisziplin.has(teamId)) neu("erstes_mal", seite, name, {}, `${liste.length} Einsätze, ${disziplinName} noch keiner`);
    const letzter = hier[hier.length - 1];
    const vorletzter = hier[hier.length - 2];
    if (letzter) {
      const p = zahlwort(letzter.platz);
      const beleg = `${disziplinName} Spieltag ${letzter.tag}: Platz ${letzter.platz} von ${letzter.feld}`;
      if (vorletzter && vorletzter.platz - letzter.platz >= 20 && letzter.platz <= letzter.feld / 2) {
        neu("steigerung", seite, name, { p1: zahlwort(vorletzter.platz), p2: p }, `${disziplinName}: Spieltag ${vorletzter.tag} Platz ${vorletzter.platz}, Spieltag ${letzter.tag} Platz ${letzter.platz}`);
      }
      if (letzter.platz > letzter.feld * 0.6) neu("schwach_zuletzt", seite, name, { p, feld: zahlwort(letzter.feld) }, beleg);
      else if (letzter.platz <= letzter.feld * 0.1) neu("stark_zuletzt", seite, name, { p, feld: zahlwort(letzter.feld) }, beleg);
    }

    const dr = disziplinRang.get(id);
    if (dr && dr <= 10) neu("disziplin_top", seite, name, { p: zahlwort(dr) }, `PP in ${disziplinName}, beide Ligen: Platz ${dr} mit ${zahl1(ppDisziplin.get(id)!)}`);
    if (teambester[seite] === id) neu("teambester", seite, name, {}, `Meiste PP bei ${teamName(teamId)}: ${zahl1(ppGesamt.get(id)!)}`);
    const zr = zuwachsRang.get(id);
    if (zr && zr <= 10) neu("zuwachs", seite, name, {}, `Saisonzuwachs beider Ligen: Platz ${zr}`);

    const tage = [...(ppTag.get(id) ?? new Map<number, number>())].sort((a, b) => a[0] - b[0]);
    if (tage.length >= 6) {
      const zwei = tage.slice(-2);
      const rest = tage.slice(0, -2);
      if (Math.min(...zwei.map((t) => t[1])) > Math.max(...rest.map((t) => t[1]))) {
        neu("form", seite, name, {}, `PP Spieltag ${zwei[0]![0]}: ${zahl1(zwei[0]![1])}, Spieltag ${zwei[1]![0]}: ${zahl1(zwei[1]![1])} (die zwei stärksten)`);
      }
    }

    // Rueckkehr: am letzten Spieltag des Teams verletzt gefehlt, jetzt dabei.
    let letzterTeamTag = 0;
    for (const l of einsaetze.values()) for (const e of l) if (e.teamId === teamId && e.tag > letzterTeamTag) letzterTeamTag = e.tag;
    if (letzterTeamTag && !liste.some((e) => e.tag === letzterTeamTag)) {
      const verletzung = (gameState.seasonState.injuryEvents ?? []).find((e) => {
        if (e.seasonId !== seasonId || e.playerId !== id || e.result !== "injured") return false;
        const von = gameState.season.matchdayIds.indexOf(e.matchdayId) + 1;
        return von > 0 && von < letzterTeamTag && letzterTeamTag <= von + (e.unavailableForMatchdays ?? 1);
      });
      if (verletzung) neu("rueckkehr", seite, name, {}, `Verletzt seit ${verletzung.matchdayId}, fehlte am Spieltag ${letzterTeamTag}`);
    }

    const alt = wechsel.find((t) => t.fromTeamId === gegnerId);
    if (alt) neu("exklub", seite, name, {}, `Transfer ${alt.seasonId}: ${teamName(gegnerId)} abgegeben`);
  }
  return fakten;
}

/** Disziplinen mit Kommentatoren-Gespraech (bisher nur die Climbing-Kurzfassung). Eine neue Disziplin braucht hier ihren Eintrag. */
const MIT_GESPRAECH = "climbing";
const GEMERKT = new WeakMap<GameState, Map<string, { weltfakten: Weltfakt[]; siegPunkte: number | null }>>();

type ArenaKaderKurz = ReadonlyArray<{ id: string; n: string }>;

/**
 * Die Anzeige-Meta des Gespraechs fuer `__olyArenaKader.meta` (nie Teil der Motor-Signatur). `spieltag`: in der Spieltags-Ansicht nur,
 * wenn der Spieltag die Disziplin hat. Ein Fehler in der Faktenrechnung stoert die Arena nie (dann leere Liste).
 */
export function kommentarMetaFuer(
  gameState: GameState,
  eingabe: {
    heimTeamId: string;
    gastTeamId: string;
    heim: ArenaKaderKurz;
    gast: ArenaKaderKurz;
    aufstellung: Readonly<Record<string, { d?: string } | undefined>> | null | undefined;
    spieltag: boolean;
  },
): { weltfakten: Weltfakt[]; siegPunkte: number | null } {
  const leer = { weltfakten: [] as Weltfakt[], siegPunkte: null };
  try {
    const matchdayId = gameState.matchdayState?.matchdayId;
    if (!matchdayId) return leer;
    if (eingabe.spieltag) {
      const plan = gameState.seasonState.disciplineSchedule?.find((s) => s.matchdayId === matchdayId);
      if (plan?.discipline1?.disciplineId !== MIT_GESPRAECH && plan?.discipline2?.disciplineId !== MIT_GESPRAECH) return leer;
    }
    // Teilnehmer: die fuer die Disziplin Aufgestellten, ohne Aufstellung der ganze Kader.
    const ids = (kader: ArenaKaderKurz) => {
      const gesetzt = kader.filter((s) => eingabe.aufstellung?.[s.n]?.d === MIT_GESPRAECH);
      return (gesetzt.length ? gesetzt : kader).map((s) => s.id);
    };
    const teams = [eingabe.heimTeamId, eingabe.gastTeamId] as const;
    const spieler = [ids(eingabe.heim), ids(eingabe.gast)] as const;
    const schluessel = JSON.stringify([matchdayId, teams, spieler]);
    const jeStand = GEMERKT.get(gameState) ?? new Map();
    GEMERKT.set(gameState, jeStand);
    let meta = jeStand.get(schluessel);
    if (!meta) {
      meta = {
        weltfakten: baueKommentarWeltfakten(gameState, { matchdayId, disciplineId: MIT_GESPRAECH, teams, spieler }),
        siegPunkte: moeglichePunkteJeEinsatz(gameState, matchdayId, MIT_GESPRAECH),
      };
      jeStand.set(schluessel, meta);
    }
    return meta;
  } catch (fehler) {
    console.warn("Kommentator-Weltfakten nicht gebaut", fehler);
    return leer;
  }
}

// ---------------- TDM-Gespraech (31.12.): Anzeige-Meta fuer die Arena ----------------
/** Die fertige Eingabe der Gespraechsregie (arena-engine/70-07 tgPlane) ohne Drehbuch und Saat; die kommen aus dem gezeigten Gefecht. */
export type TdmGespraechMeta = KommentarRahmen & {
  teams: [string, string];
  fakten: Weltfakt[];
  siegPunkte: number | null;
  /** Das wievielte Deathmatch des Heimteams: dreht die Fassungen ueber die Spiele weiter. */
  spielNr: number;
};

const GESPRAECH_GEMERKT = new WeakMap<GameState, Map<string, TdmGespraechMeta | null>>();

/** `spieltag`: in der Spieltags-Ansicht nur, wenn der Spieltag das Deathmatch hat. Ein Fehler stoert die Arena nie (dann `null`). */
export function tdmGespraechMetaFuer(
  gameState: GameState,
  eingabe: Parameters<typeof kommentarMetaFuer>[1],
): TdmGespraechMeta | null {
  try {
    const matchdayId = gameState.matchdayState?.matchdayId;
    if (!matchdayId) return null;
    const hat = (tag: { discipline1?: { disciplineId?: string } | null; discipline2?: { disciplineId?: string } | null }) =>
      tag.discipline1?.disciplineId === "tdm" || tag.discipline2?.disciplineId === "tdm";
    const plan = gameState.seasonState.disciplineSchedule ?? [];
    const heute = plan.find((s) => s.matchdayId === matchdayId);
    if (eingabe.spieltag && !(heute && hat(heute))) return null;
    const ids = (kader: ArenaKaderKurz) => {
      const gesetzt = kader.filter((s) => eingabe.aufstellung?.[s.n]?.d === "tdm");
      return (gesetzt.length ? gesetzt : kader).map((s) => s.id);
    };
    const teams = [eingabe.heimTeamId, eingabe.gastTeamId] as const;
    const spieler = [ids(eingabe.heim), ids(eingabe.gast)] as const;
    const schluessel = JSON.stringify([matchdayId, teams, spieler]);
    const jeStand = GESPRAECH_GEMERKT.get(gameState) ?? new Map<string, TdmGespraechMeta | null>();
    GESPRAECH_GEMERKT.set(gameState, jeStand);
    if (!jeStand.has(schluessel)) {
      const index = gameState.season.matchdayIds.indexOf(matchdayId);
      const frueher = plan.filter((s) => hat(s) && gameState.season.matchdayIds.indexOf(s.matchdayId) < index).length;
      const name = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
      jeStand.set(schluessel, {
        ...baueKommentarRahmen(gameState, { matchdayId, teams, spieler, aufstellung: eingabe.aufstellung ?? undefined, disciplineId: "tdm" }),
        teams: [name(eingabe.heimTeamId), name(eingabe.gastTeamId)],
        fakten: baueKommentarWeltfakten(gameState, { matchdayId, disciplineId: "tdm", teams, spieler }),
        siegPunkte: moeglichePunkteJeEinsatz(gameState, matchdayId, "tdm"),
        spielNr: (gameState.season.year % 100) * 8 + frueher,
      });
    }
    return jeStand.get(schluessel) ?? null;
  } catch (fehler) {
    console.warn("TDM-Gespraech: Fakten nicht gebaut", fehler);
    return null;
  }
}

// ---------------- Rahmen fuer das Gespraech (31.12.): Tabelle vor dem Spieltag, letztes Duell, wer fehlt, Team-Bilanz ----------------
export type KommentarRahmen = {
  vorn: string | null;
  /** [Heim, Gast] Tabellenplatz vor dem Spieltag, nur wenn beide aus derselben Liga kommen. */
  /** Punkteabstand zum Klub direkt darueber in derselben Liga (null an der Spitze): kann ein Sieg einen Platz bringen? */
  abstand: [number | null, number | null];
  raenge: [number, number] | null;
  duell: { tag: number; sieger: 0 | 1 | null; text: string; quelle: string } | null;
  fehlt: Array<{ a: string; seite: 0 | 1; quelle: string }>;
  bilanz: Array<{ siege: number; spiele: number } | null>;
  /** Der Punktbeste eines Teams, der heute NICHT hier antritt, weil er in der anderen Disziplin des Tages aufgestellt ist. */
  anderswo: Array<{ a: string; seite: 0 | 1; disziplin: string; quelle: string }>;
  /** Je Seite, wer unter den Teilnehmern diese Saison vor dem Spieltag am meisten Punkte gesammelt hat. */
  kopf: Array<{ a: string; seite: 0 | 1; quelle: string }>;
};

export function baueKommentarRahmen(gameState: GameState, eingabe: { matchdayId: string; teams: readonly [string, string]; spieler?: readonly [readonly string[], readonly string[]]; aufstellung?: Readonly<Record<string, { d?: string } | undefined>>; disciplineId?: string }): KommentarRahmen {
  const leer: KommentarRahmen = { vorn: null, raenge: null, duell: null, abstand: [null, null], fehlt: [], bilanz: [null, null], kopf: [], anderswo: [] };
  const { matchdayId, teams } = eingabe;
  const [heim, gast] = teams;
  const index = gameState.season.matchdayIds.indexOf(matchdayId);
  if (index < 0) return leer;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const disziplinName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const ligen = teams.map((t) => getLeagueOf(gameState, t));
  const stand = teams.map((teamId, i) => {
    const tier = ligen[i];
    const saison = ladeSaison(gameState, { saveId: "", liga: tier === "liga1" ? 1 : tier === "liga2" ? 2 : null });
    const tage = saison.tage.filter((t) => t.nr <= index);
    if (!tage.length || !saison.klubs.has(teamId)) return null;
    const nr = tage[tage.length - 1]!.nr;
    const zeile = tabelle(saison, saison.klubs, nr).find((z) => z.klub.id === teamId);
    const spiele = verlauf(saison, teamId, nr).slice(-10);
    const zeilen = tabelle(saison, saison.klubs, nr);
    const darueber = zeile ? zeilen.find((z) => z.rang === zeile.rang - 1) : undefined;
    return { saison, tage, rang: zeile?.rang ?? null, abstand: zeile && darueber ? darueber.punkte - zeile.punkte : null, bilanz: { siege: spiele.filter((s) => s.ausgang === "s").length, spiele: spiele.length } };
  });
  const rahmen: KommentarRahmen = { ...leer, bilanz: stand.map((s) => s?.bilanz ?? null) };
  const [h, g] = stand;
  rahmen.abstand = [h?.abstand ?? null, g?.abstand ?? null];
  if (h?.rang && g?.rang) {
    if (ligen[0] === ligen[1]) rahmen.raenge = [h.rang, g.rang];
    rahmen.vorn =
      ligen[0] === ligen[1]
        ? `${teamName(heim)} Platz ${zahlwort(h.rang)}, ${teamName(gast)} Platz ${zahlwort(g.rang)}`
        : `${teamName(heim)} Platz ${zahlwort(h.rang)} in ihrer Liga, ${teamName(gast)} Platz ${zahlwort(g.rang)} in der anderen`;
  }
  if (h && ligen[0] === ligen[1]) {
    for (const tag of [...h.tage].reverse()) {
      const p = tag.paarungen.find((x) => (x.a === heim && x.b === gast) || (x.a === gast && x.b === heim));
      if (!p || !p.duelle.length) continue;
      const teile = p.duelle.map((d) => {
        const heimA = p.a === heim;
        const x = heimA ? d.punkteA : d.punkteB;
        const y = heimA ? d.punkteB : d.punkteA;
        const wer = x > y ? 0 : y > x ? 1 : null;
        return { text: wer == null ? `${disziplinName(d.disziplinId)} unentschieden` : `${disziplinName(d.disziplinId)} an ${teamName(teams[wer])}`, wer };
      });
      const siege = [0, 1].map((s) => teile.filter((t) => t.wer === s).length);
      rahmen.duell = {
        tag: tag.nr,
        sieger: siege[0]! > siege[1]! ? 0 : siege[1]! > siege[0]! ? 1 : null,
        text: teile.map((t) => t.text).join(", "),
        quelle: `Spieltag ${tag.nr}: ${teile.map((t) => t.text).join(", ")}`,
      };
      break;
    }
  }
  const nr = index + 1;
  const namen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  teams.forEach((teamId, i) => {
    const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
    const verletzt = (gameState.seasonState.injuryEvents ?? []).find((e) => {
      if (e.seasonId !== gameState.season.id || e.result !== "injured" || !kader.has(e.playerId)) return false;
      const von = gameState.season.matchdayIds.indexOf(e.matchdayId) + 1;
      return von > 0 && von < nr && nr <= von + (e.unavailableForMatchdays ?? 1);
    });
    const a = verletzt ? namen.get(verletzt.playerId) : null;
    if (verletzt && a) rahmen.fehlt.push({ a, seite: i as 0 | 1, quelle: `Verletzt seit ${verletzt.matchdayId}` });
  });
  const fertig = new Set(fertigeSpieltage(gameState));
  const pp = new Map<string, number>();
  for (const b of baueSaisonModell(gameState, null).buchungen) {
    if (b.spieltag > 0 && b.spieltag <= index && fertig.has(b.spieltag)) pp.set(b.playerId, (pp.get(b.playerId) ?? 0) + b.pp);
  }
  eingabe.spieler?.forEach((ids, i) => {
    const beste = [...ids].filter((id) => (pp.get(id) ?? 0) > 0).sort((a, b) => pp.get(b)! - pp.get(a)!)[0];
    const a = beste ? namen.get(beste) : null;
    if (beste && a) rahmen.kopf.push({ a, seite: i as 0 | 1, quelle: `Meiste Saisonpunkte der Teilnehmer: ${a} ${zahl1(pp.get(beste)!)} PP` });
  });
  const aufstellung = eingabe.aufstellung;
  const hier = eingabe.disciplineId;
  if (aufstellung && hier && eingabe.spieler) {
    teams.forEach((teamId, i) => {
      const dabei = new Set(eingabe.spieler![i]!);
      const beste = gameState.rosters
        .filter((r) => r.teamId === teamId)
        .map((r) => r.playerId)
        .sort((a, b) => (pp.get(b) ?? 0) - (pp.get(a) ?? 0))[0];
      const a = beste && !dabei.has(beste) ? namen.get(beste) : null;
      const d = a ? aufstellung[a]?.d : null;
      if (a && d && d !== hier) rahmen.anderswo.push({ a, seite: i as 0 | 1, disziplin: disziplinName(d), quelle: `Aufstellung: ${a} bei ${disziplinName(d)}, meiste Saisonpunkte im Team` });
    });
  }
  return rahmen;
}
