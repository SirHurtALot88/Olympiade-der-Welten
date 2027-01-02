/**
 * SPIELPLAN-MODELL (29.11.). Vorlage: public/mockups/spielplan-modern-24-11.html, Erklaerung docs/design/spieler-teams-modern-24-11.md
 * (Abschnitt Spielplan und 6a), Bau docs/design/spielplan-seite-bau-29-11.md.
 *
 * Reine Rechenstelle der Spielplan-Seite (`app/foundation/spielplan-modern`): nichts wird erfunden, alles kommt aus vorhandenen
 * Quellen (gezeigt = gebucht):
 *  - Slots, Plaetze und Durchgang: `getSeasonDisciplineSchedule` (Saison-Seed, steht mit dem Saisonstart fest, Chris 24.11. Nr. 10);
 *  - Paarungen mit Heim/Auswaerts, Ergebnis (E1 0 bis 10 je Seite, Rohwert nur zum Hover), Vierergruppen mit Platz, Wert und Punkten:
 *    `buildSpieltagsUebersicht` (auch fuer kuenftige Spieltage: die Gruppen sind vorab bestimmt, Chris 24.11. Nr. 10);
 *  - Wertungsmodus Team-Score / Solo-Duelle: in der Uebersicht (`wertungsModusFuer`), Marken aus `WERTUNGS_MODUS_MARKE`;
 *  - Format je Spiel (29.11., „Hockey · Shootout“, „Spurt · Hatz“): `formatAnzeigeFuer` (lib/resolve/format-varianten-anzeige.ts),
 *    zu Saisonbeginn gezogen, also ab dem ersten Tag fuer alle Spieltage sichtbar;
 *  - Kaderstaerke-Rang je Disziplin: `baueRanksModell` + `teamRangTabelle` (Rang 1 ist der beste, in der eigenen Liga);
 *  - Medaillen-Kurs: `medaillenTabelle` des Leaders-Modells (dieselbe Reihenfolge wie die Buchung am Saisonende);
 *  - Tickets: `rechneHeimspiel` (eigenes Team: erwartete Einnahme je Heimspiel, gebuchte Spiele ihre gebuchte Kasse;
 *    fremde Teams nur die Auslastung, Chris 24.11. Nr. 13);
 *  - Top-Spieler: gewertet die PP-Buchungen des Spieltags (oeffentlich), vor dem Spiel die Eignung ueber `sichtWert` (Scouting-Nebel).
 *
 * Der Spielplan fremder Teams ist komplett oeffentlich (Chris 24.11. Nr. 9): Weg, Ergebnisse und Top-Spieler.
 */
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { auslastungFan, rechneHeimspiel } from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand, istLiga1, ligaTabellenAnteil, sponsorStufen } from "@/lib/arena/arena-stand";
import {
  baueLeadersModell,
  medaillenSummen,
  medaillenTabelle,
  type LeadersModell,
} from "@/lib/foundation/leaders-modern";
import {
  baueRanksModell,
  sichtWert,
  teamRangTabelle,
  type RanksModell,
} from "@/lib/foundation/ranks-modern";
import { buildSpielplanMutatorSummaries } from "@/lib/foundation/spielplan-mutator-summary";
import {
  buildSpieltagsUebersicht,
  type SpieltagsUebersicht,
} from "@/lib/foundation/season-matchday-fixtures-overview";
import { medaillenAktiv } from "@/lib/medaillen/medaillen-regel";
import { tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { WERTUNGS_MODUS_MARKE, wertungsModusAnzeige, wertungsModusFuer, type WertungsModus } from "@/lib/resolve/wertungs-modus";
import { duellPaarungFuer } from "@/lib/resolve/duell-paarung";
import { getBelastungsPauseMatchdayId } from "@/lib/fatigue/fatigue-injury-service";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { getSeasonDisciplineSchedule, isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";
import { beschreibeBilanz, formatiereBilanz, summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";

export const SP_ACHSEN = ["pow", "spe", "men", "soc"] as const;
export type SpAchse = (typeof SP_ACHSEN)[number];
export const SP_ACHSE_KURZ: Record<SpAchse, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
export const SP_ACHSE_NAME: Record<SpAchse, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const KATEGORIE_ACHSE: Record<string, SpAchse> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

export type SpTeam = {
  teamId: string;
  name: string;
  kuerzel: string;
  logoSrc: string | null;
  initials: string;
  liga: 1 | 2 | null;
  mensch: boolean;
  /** Tabellenplatz heute in der eigenen Liga (aus `seasonState.standings`), `null` ohne Wertung. */
  tabellenRang: number | null;
  tabellenPunkte: number | null;
  /** Bilanz 3P-2P-U-N als Text ("0-8-2-4") und ihr Hover; `null` ohne gewertete Einsaetze. */
  bilanz?: string | null;
  bilanzTipp?: string | null;
};

export type SpDisziplin = {
  id: string;
  name: string;
  achse: SpAchse;
  /** Vierergruppe (Plaetze 1 bis 4) statt Duell. */
  pod: boolean;
  /** Position in der offiziellen Matrix. */
  orig: number;
};

export type SpSlot = {
  /** 0 = erste, 1 = zweite Disziplin des Spieltags. */
  slot: 0 | 1;
  disziplinId: string;
  name: string;
  achse: SpAchse;
  /** Spieler je Team (Plaetze). */
  spieler: number | null;
  /** Siegpunkte dieses Slots (3 bei 5 oder 6 Plaetzen und aktiver Drei-Punkte-Regel, sonst 2; `siegPunkteFuer`). */
  siegPunkte: number;
  /** 1. oder 2. Durchgang der Saison. */
  durchgang: 1 | 2 | null;
  pod: boolean;
  /**
   * Teams je Gruppe bei Pod-Disziplinen: 4 bei der Vierergruppe, 16 oder 20 bei der grossen Staffel (ganze Liga in einem Pod); `null` ohne Pod.
   * Nur Anzeige (20.12.): aus den Pods des Tages gelesen, nie gerechnet.
   */
  podGroesse: number | null;
  modus: WertungsModus | null;
  /** "Team-Score" / "Solo-Duelle", `null` bei Vierergruppen. */
  modusMarke: string | null;
  modusTipp: string | null;
  kulisseId: string | null;
  kulisseLabel: string | null;
  /** FORMAT JE SPIEL (29.11.): „Shootout“, „Hatz“ ...; `null`, wenn die Disziplin kein Format zeigt. */
  formatName: string | null;
  /** Kurzform fuer die enge Saison-Leiste („Dreier“), sonst wie `formatName`. */
  formatKurz: string | null;
  /** „Hockey · Shootout“ -- die Marke ueberall gleich (lib/resolve/format-varianten-anzeige.ts). */
  formatMarke: string | null;
  /** true, wenn nicht das Standardformat laeuft. */
  formatVariante: boolean;
  formatTipp: string | null;
  /** Die zwei gewuerfelten Mutatoren des Spieltags (Labels, leer = keiner). */
  mutatoren: [string, string];
  /** Treffer je Mutator; `null`, solange der Spieltag nicht gewertet ist. */
  mutatorTreffer: [number | null, number | null];
  /** Die getroffenen Spieler je Mutator ("Name (Team)"), fuers Hover; leer, solange nicht gewertet. */
  mutatorSpieler: [string[], string[]];
};

/** Ergebnis EINES Duells in EINER Disziplin, aus Sicht von Heim. */
export type SpDuellErgebnis = {
  gewertet: boolean;
  /** Teampunkte 2/1/0 je Seite. */
  punkteHeim: number | null;
  punkteGast: number | null;
  /** E1: 0 bis 10 je Seite [Heim, Gast]. */
  e1: [number, number] | null;
  /** Rohwerte [Heim, Gast], nur wo die Arena einen echten Stand liefert (Hover). */
  roh: [number, number] | null;
  quelle: string;
};

export type SpPaarung = {
  id: string;
  liga: 1 | 2;
  heim: string;
  gast: string;
  /** Ergebnis je Slot; fuer Vierergruppen-Slots `null` (dort zaehlt die Gruppe). */
  slots: [SpDuellErgebnis | null, SpDuellErgebnis | null];
  istRueckspiel: boolean;
  hinspielNr: number | null;
};

export type SpPodMitglied = { teamId: string; platz: number | null; punkte: number | null; wert: number | null };
export type SpPod = {
  id: string;
  liga: 1 | 2;
  slot: 0 | 1;
  gewertet: boolean;
  mitglieder: SpPodMitglied[];
};

export type SpTag = {
  nr: number;
  matchdayId: string;
  /** Mindestens eine der beiden Disziplinen des Tages ist gewertet (der Tag ist angebrochen oder fertig). */
  gewertet: boolean;
  /** Je Disziplin des Tages: schon gewertet? Zwischen den beiden Disziplinen ist der Tag nur halb gewertet (Anzeige, keine Buchung). */
  slotGewertet: [boolean, boolean];
  aktuell: boolean;
  slots: [SpSlot, SpSlot];
  paarungen: SpPaarung[];
  pods: SpPod[];
};

/** Was ein Team an einem Spieltag in einem Slot erlebt hat (oder erleben wird). */
export type SpSeite = {
  gewertet: boolean;
  /** Teampunkte 2/1/0 (Duell) bzw. 2/1/0/0 (Gruppe). */
  punkte: number | null;
  e1: number | null;
  e1Gegner: number | null;
  roh: [number, number] | null;
  podId: string | null;
  platz: number | null;
  wert: number | null;
};

export type SpWeg = {
  nr: number;
  heim: boolean;
  gegnerId: string | null;
  /** Beide Slots sind Vierergruppen: die Paarung ist dann nur das Heimrecht. */
  nurGruppen: boolean;
  seiten: [SpSeite, SpSeite];
  /** Punkte des Spieltags (0 bis 4, bei 5er/6er-Disziplinen bis 6), `null`, solange nicht gewertet. */
  punkte: number | null;
  /** Saisonpunkte nach diesem Spieltag (Summe der gebuchten Teampunkte). */
  punkteNach: number | null;
  istRueckspiel: boolean;
  hinspielNr: number | null;
};

export type SpTicket =
  | { art: "aus" }
  | { art: "einnahme"; wert: number; gebucht: boolean }
  | { art: "auslastung"; prozent: number };

export type SpTopSpieler = {
  playerId: string;
  name: string;
  portraitSrc: string | null;
  initials: string;
  verletzt: boolean;
  /** Gewertet: PP des Spieltags. Vorschau: Stufe der Eignung (Nebel) als Text. */
  text: string;
  pp: number | null;
  /** Kurzer Wert fuer die Anzeige: gewertet die PP ("5,4"), sonst die sichtbare Eignung (exakt "69" oder Stufe "60–70"). */
  wert?: string;
  /** `false`, wenn der Scouting-Nebel nur eine Stufe zeigt. */
  exakt?: boolean;
  /** Klassenfarbe (Achse der Klasse) fuer den Rahmen. */
  achse?: SpAchse | null;
};

export type SpDiszZeile = {
  disziplin: SpDisziplin;
  /** Erstes Vorkommen im Spielplan: (Spieltag - 1) * 2 + Slot + 1. */
  reihenfolge: number;
  /** Bis zu zwei Termine (Durchgaenge). */
  termine: Array<{ nr: number; slot: 0 | 1; spieler: number | null; siegPunkte: number; gewertet: boolean; aktuell: boolean; modus: WertungsModus | null; formatName: string | null; formatKurz: string | null; formatVariante: boolean; formatTipp: string | null; mutatoren: [string, string]; mutatorTreffer: [number | null, number | null]; mutatorSpieler: [string[], string[]] }>;
  /** Kaderstaerke-Rang des Blick-Teams in seiner Liga (Rang 1 ist der beste). */
  rang: number | null;
  punkte: number | null;
  einsaetze: number;
  medaille: number | null;
  medailleVon: number;
};

export type SpielplanModell = {
  seasonId: string;
  saisonLabel: string;
  anzahlTage: number;
  aktuellerTag: number;
  gewertetAnzahl: number;
  /** `false` ohne Saison-Spielplan der Paarungen (Manager-Spielstand): dann nur die Disziplinen-Ansicht. */
  hatPaarungen: boolean;
  /** Spielfreie Erholung nach diesem Spieltag (Belastungsregel), `null` ohne Pause. */
  pauseNach?: number | null;
  teams: SpTeam[];
  teamVon: Map<string, SpTeam>;
  disziplinen: SpDisziplin[];
  tage: SpTag[];
  wege: Map<string, SpWeg[]>;
  /** Kaderstaerke-Rang je Disziplin und Team (in der eigenen Liga). */
  rangStaerke: Record<string, Record<string, number>>;
  /** Kaderstaerke-Rang gesamt je Team (in der eigenen Liga). */
  rangGesamt: Record<string, number>;
  /** Technische Angaben des Saison-Seeds (nur fuer den Kasten "Technik"). */
  technik: { quelle: string; hinweis: string | null };
  nebel: boolean;
  medaillenAktiv: boolean;
  arenaAktiv: boolean;
  leaders: LeadersModell;
  ranks: RanksModell;
};

const rund1 = (v: number) => Math.round(v * 10) / 10;
const rund2 = (v: number) => Math.round(v * 100) / 100;

function ligaNr(gameState: GameState, teamId: string): 1 | 2 | null {
  const t = ligaDerSaisonVon(gameState, teamId);
  return t === "liga1" ? 1 : t === "liga2" ? 2 : null;
}

function leerSeite(): SpSeite {
  return { gewertet: false, punkte: null, e1: null, e1Gegner: null, roh: null, podId: null, platz: null, wert: null };
}

export function baueSpielplanModell(input: {
  gameState: GameState;
  saveId: string | null;
  ownTeamId: string | null;
  /** Uebersicht je Spieltag; Standard: direkt aus dem Spielstand. */
  uebersichtFuer?: (matchdayId: string) => SpieltagsUebersicht | null;
}): SpielplanModell {
  const { gameState, saveId, ownTeamId } = input;
  const matchdayIds = gameState.season.matchdayIds ?? [];
  const uebersichtFuer = input.uebersichtFuer ?? ((id: string) => buildSpieltagsUebersicht(gameState, id, { saveId }));
  const scheduleRows = getSeasonDisciplineSchedule(gameState, { saveId: saveId ?? "normalized-local-save" });
  const rowVon = new Map(scheduleRows.map((r) => [r.matchdayId, r] as const));

  const uebersichten = matchdayIds.map((id, i) => ({ spieltag: i + 1, matchdayId: id, uebersicht: uebersichtFuer(id) }));
  const hatPaarungen = uebersichten.some((u) => (u.uebersicht?.paarungen.length ?? 0) > 0);
  const tagGewertet = (u: SpieltagsUebersicht | null) =>
    Boolean(u && (u.paarungen.some((p) => p.gespielt) || u.miniDmPods.some((p) => p.gespielt)));

  const gewertetFlags = uebersichten.map((u) => tagGewertet(u.uebersicht));
  const gewertetAnzahl = gewertetFlags.filter(Boolean).length;
  const aktuellIndex = Math.max(0, matchdayIds.indexOf(gameState.matchdayState?.matchdayId ?? ""));
  const naechster = gewertetFlags.indexOf(false);
  const aktuellerTag = (gameState.matchdayState?.matchdayId && matchdayIds.includes(gameState.matchdayState.matchdayId) ? aktuellIndex : naechster >= 0 ? naechster : Math.max(0, matchdayIds.length - 1)) + 1;

  /* ---- Katalog der Disziplinen (Achse, Matrix-Position) */
  const katalog: SpDisziplin[] = [...gameState.disciplines]
    .map((d, i) => ({ d, i }))
    .sort((a, b) => {
      const ka = SP_ACHSEN.indexOf(KATEGORIE_ACHSE[a.d.category] ?? "soc");
      const kb = SP_ACHSEN.indexOf(KATEGORIE_ACHSE[b.d.category] ?? "soc");
      return ka - kb || (a.d.displayOrder ?? a.i) - (b.d.displayOrder ?? b.i);
    })
    .map(({ d, i }) => ({ id: d.id, name: d.name, achse: KATEGORIE_ACHSE[d.category] ?? "soc", pod: isViererPodDiscipline(d.id), orig: d.originalOrder ?? i + 1 }));
  const diszVon = new Map(katalog.map((d) => [d.id, d] as const));

  /* ---- Standings, Teams */
  const standings = gameState.seasonState.standings ?? {};
  const bilanzen = summiereSaisonBilanz(gameState, gameState.season.id);
  const teams: SpTeam[] = gameState.teams.map((t) => {
    const logo = getTeamLogoModel(t, { variant: "preview" });
    const s = standings[t.teamId];
    const bi = bilanzen?.get(t.teamId) ?? null;
    return {
      teamId: t.teamId,
      name: t.name,
      kuerzel: t.shortCode,
      logoSrc: logo.src,
      initials: logo.initials,
      liga: ligaNr(gameState, t.teamId),
      mensch: Boolean(t.humanControlled),
      tabellenRang: s?.rank ?? null,
      tabellenPunkte: typeof s?.points === "number" ? s.points : null,
      bilanz: bi ? formatiereBilanz(bi) : null,
      bilanzTipp: bi ? beschreibeBilanz(bi) : null,
    };
  });
  const teamVon = new Map(teams.map((t) => [t.teamId, t] as const));

  /* ---- Tage */
  const tage: SpTag[] = [];
  for (const { spieltag, matchdayId, uebersicht } of uebersichten) {
    const row = rowVon.get(matchdayId);
    const mutatorKarte = row
      ? buildSpielplanMutatorSummaries({ gameState, saveId: saveId ?? "normalized-local-save", scheduleRows: [row] })
      : new Map();
    const gewertet = gewertetFlags[spieltag - 1] ?? false;
    const erstePaarung = uebersicht?.paarungen[0] ?? null;
    const slotVon = (slot: 0 | 1): SpSlot => {
      const roh = slot === 0 ? row?.discipline1 : row?.discipline2;
      const id = roh?.disciplineId ?? "";
      const disz = diszVon.get(id);
      const pod = isViererPodDiscipline(id);
      const aus = erstePaarung?.disziplinen[slot] ?? null;
      const modus: WertungsModus | null = pod ? null : (aus?.wertungsModus ?? wertungsModusFuer(gameState, id, matchdayId));
      const anzeige = modus ? wertungsModusAnzeige(id, modus, roh?.playerCount ?? null, tdmSerieFuer(gameState, id, matchdayId), duellPaarungFuer(gameState, matchdayId) === "alt") : null;
      const mut = mutatorKarte.get(id);
      const name = roh?.displayName ?? disz?.name ?? id;
      const format = pod ? null : formatAnzeigeFuer(gameState, id, matchdayId, name);
      return {
        slot,
        disziplinId: id,
        name,
        achse: disz?.achse ?? KATEGORIE_ACHSE[roh?.category ?? ""] ?? "soc",
        spieler: roh?.playerCount ?? null,
        siegPunkte: siegPunkteFuer(gameState, matchdayId, roh?.playerCount ?? null),
        durchgang: (roh?.occurrenceInSeason as 1 | 2 | undefined) ?? null,
        pod,
        podGroesse: pod ? 4 : null,
        modus,
        modusMarke: modus ? WERTUNGS_MODUS_MARKE[modus] : null,
        modusTipp: anzeige ? `${anzeige.marke}: ${anzeige.erklaerung} ${anzeige.remis}` : null,
        formatName: format?.formatName ?? null,
        formatKurz: format?.kurzName ?? null,
        formatMarke: format?.marke ?? null,
        formatVariante: format?.variante ?? false,
        formatTipp: format?.tipp ?? null,
        kulisseId: aus?.kulisse?.id ?? null,
        kulisseLabel: aus?.kulisse?.label ?? null,
        mutatoren: [mut?.slots[0]?.label ?? "", mut?.slots[1]?.label ?? ""],
        mutatorTreffer: mut?.resolved ? [mut.slots[0].hitCount, mut.slots[1].hitCount] : [null, null],
        mutatorSpieler: [0, 1].map((k) => (mut?.resolved ? mut.slots[k].hitPlayers.map((h: { playerName: string; teamCode: string | null }) => `${h.playerName}${h.teamCode ? ` (${h.teamCode})` : ""}`) : [])) as [string[], string[]],
      };
    };
    const slots: [SpSlot, SpSlot] = [slotVon(0), slotVon(1)];

    const paarungen: SpPaarung[] = (uebersicht?.paarungen ?? []).map((p) => ({
      id: p.fixtureId,
      liga: (p.leagueTier === "liga2" ? 2 : 1) as 1 | 2,
      heim: p.homeTeamId,
      gast: p.awayTeamId,
      slots: [0, 1].map((i): SpDuellErgebnis | null => {
        const d = p.disziplinen[i];
        if (!d || slots[i]!.pod) return null;
        return {
          gewertet: d.gespielt,
          punkteHeim: d.punkteHeim,
          punkteGast: d.punkteGast,
          e1: d.ergebnisNormiert,
          roh: d.seiten,
          quelle: d.resolutionSource ?? "",
        };
      }) as [SpDuellErgebnis | null, SpDuellErgebnis | null],
      istRueckspiel: p.istRueckspiel,
      hinspielNr: p.hinspielMatchdayId ? matchdayIds.indexOf(p.hinspielMatchdayId) + 1 : null,
    }));

    const pods: SpPod[] = (uebersicht?.miniDmPods ?? []).map((pod) => ({
      id: pod.podId,
      liga: (pod.leagueTier === "liga2" ? 2 : 1) as 1 | 2,
      slot: (pod.disciplineSide === "d1" ? 0 : 1) as 0 | 1,
      gewertet: pod.gespielt,
      mitglieder: pod.mitglieder.map((m) => ({ teamId: m.teamId, platz: m.platz, punkte: m.teamPoints, wert: m.wert })),
    }));

    // Gruppengroesse aus den Pods des Tages (je Liga eigene Pods; die groesste zaehlt): 4, bei der grossen Staffel die ganze Liga.
    for (const s of slots) {
      if (!s.pod) continue;
      const groesste = Math.max(0, ...pods.filter((pd) => pd.slot === s.slot).map((pd) => pd.mitglieder.length));
      s.podGroesse = groesste > 0 ? groesste : 4;
    }

    const slotGewertet = [0, 1].map((i) => paarungen.some((pa) => pa.slots[i]?.gewertet) || pods.some((pd) => pd.slot === i && pd.gewertet)) as [boolean, boolean];
    tage.push({ nr: spieltag, matchdayId, gewertet, slotGewertet, aktuell: spieltag === aktuellerTag, slots, paarungen, pods });
  }

  /* ---- Wege je Team */
  const wege = new Map<string, SpWeg[]>();
  for (const t of teams) wege.set(t.teamId, []);
  for (const tag of tage) {
    const proTeam = new Map<string, SpWeg>();
    for (const p of tag.paarungen) {
      const nurGruppen = tag.slots[0].pod && tag.slots[1].pod;
      for (const heim of [true, false]) {
        const ich = heim ? p.heim : p.gast;
        const gegner = heim ? p.gast : p.heim;
        const seiten: [SpSeite, SpSeite] = [leerSeite(), leerSeite()];
        for (const i of [0, 1] as const) {
          const e = p.slots[i];
          if (!e || !e.gewertet) continue;
          const eigene = heim ? e.punkteHeim : e.punkteGast;
          seiten[i] = {
            gewertet: true,
            punkte: eigene,
            e1: e.e1 ? (heim ? e.e1[0] : e.e1[1]) : null,
            e1Gegner: e.e1 ? (heim ? e.e1[1] : e.e1[0]) : null,
            roh: e.roh ? (heim ? [e.roh[0], e.roh[1]] : [e.roh[1], e.roh[0]]) : null,
            podId: null,
            platz: null,
            wert: null,
          };
        }
        proTeam.set(ich, { nr: tag.nr, heim, gegnerId: nurGruppen ? null : gegner, nurGruppen, seiten, punkte: null, punkteNach: null, istRueckspiel: p.istRueckspiel, hinspielNr: p.hinspielNr });
      }
    }
    for (const pod of tag.pods) {
      for (const m of pod.mitglieder) {
        const weg = proTeam.get(m.teamId);
        if (!weg) continue;
        weg.seiten[pod.slot] = { gewertet: m.punkte != null, punkte: m.punkte, e1: null, e1Gegner: null, roh: null, podId: pod.id, platz: m.platz, wert: m.wert };
      }
    }
    for (const t of teams) {
      const weg = proTeam.get(t.teamId);
      if (!weg) {
        wege.get(t.teamId)!.push({ nr: tag.nr, heim: false, gegnerId: null, nurGruppen: false, seiten: [leerSeite(), leerSeite()], punkte: null, punkteNach: null, istRueckspiel: false, hinspielNr: null });
        continue;
      }
      const gebucht = weg.seiten.filter((s) => s.gewertet);
      weg.punkte = tag.gewertet && gebucht.length > 0 ? gebucht.reduce((s, x) => s + (x.punkte ?? 0), 0) : null;
      wege.get(t.teamId)!.push(weg);
    }
  }
  for (const liste of wege.values()) {
    let summe = 0;
    for (const w of liste) {
      if (w.punkte != null) summe += w.punkte;
      w.punkteNach = w.punkte != null ? summe : null;
    }
  }

  /* ---- Rangmaschine (Kaderstaerke je Disziplin, in der eigenen Liga) und Leaders-Modell (Medaillen, PP-Buchungen) */
  const ranks = baueRanksModell({ gameState, ownTeamId, duell: null, gebuchteSpieltage: gewertetAnzahl });
  const rangStaerke: Record<string, Record<string, number>> = {};
  const rangGesamt: Record<string, number> = {};
  for (const liga of [1, 2] as const) {
    const inLiga = ranks.teams.filter((t) => t.liga === liga);
    if (inLiga.length === 0) continue;
    const tabelle = teamRangTabelle(ranks, inLiga, "staerke");
    for (const [schluessel, karte] of Object.entries(tabelle)) {
      const ziel = (rangStaerke[schluessel] ??= {});
      for (const [teamId, rang] of karte) ziel[teamId] = rang;
    }
  }
  if (Object.keys(rangStaerke).length === 0) {
    const tabelle = teamRangTabelle(ranks, ranks.teams, "staerke");
    for (const [schluessel, karte] of Object.entries(tabelle)) {
      const ziel = (rangStaerke[schluessel] ??= {});
      for (const [teamId, rang] of karte) ziel[teamId] = rang;
    }
  }
  for (const [teamId, rang] of Object.entries(rangStaerke.ges ?? {})) rangGesamt[teamId] = rang;

  const leaders = baueLeadersModell({
    gameState,
    ownTeamId,
    uebersichten: uebersichten.filter((u) => gewertetFlags[u.spieltag - 1]),
    tagesankerFuer: () => false,
  });

  const pauseId = getBelastungsPauseMatchdayId(gameState);
  const pauseNach = pauseId && matchdayIds.includes(pauseId) ? matchdayIds.indexOf(pauseId) + 1 : null;

  return {
    seasonId: gameState.season.id,
    saisonLabel: gameState.season.id.replace("season-", "Saison "),
    anzahlTage: matchdayIds.length,
    aktuellerTag,
    gewertetAnzahl,
    hatPaarungen,
    pauseNach,
    teams,
    teamVon,
    disziplinen: katalog,
    tage,
    wege,
    rangStaerke,
    rangGesamt,
    technik: { quelle: String(scheduleRows[0]?.sourceStatus ?? "legacy_seed"), hinweis: scheduleRows[0]?.sourceNote ? String(scheduleRows[0].sourceNote) : null },
    nebel: ranks.nebel,
    medaillenAktiv: medaillenAktiv(gameState),
    arenaAktiv: arenaAktiv(gameState),
    leaders,
    ranks,
  };
}

/* ---------------------------------------------------------------------------------------------- Disziplinen-Zeilen */

const r4 = (w: number) => Math.round(w * 10000) / 10000;

/** Platz eines Teams in der Medaillen-Wertung (Kurs). `null`, solange die Disziplin in der Liga noch nicht gespielt ist. */
export function medaillenKurs(m: LeadersModell, disziplinId: string, liga: 1 | 2, teamId: string): { rang: number; von: number } | null {
  if (medaillenSummen(m, disziplinId).einsaetze === 0) return null;
  const tabelle = medaillenTabelle(m, disziplinId, liga);
  const eigene = tabelle.find((z) => z.teamId === teamId);
  if (!eigene) return null;
  const besser = tabelle.filter((z) => r4(z.wert) > r4(eigene.wert) || (r4(z.wert) === r4(eigene.wert) && (r4(z.vh) > r4(eigene.vh) || (r4(z.vh) === r4(eigene.vh) && r4(z.pp) > r4(eigene.pp))))).length;
  return { rang: besser + 1, von: tabelle.length };
}

export function baueDiszZeilen(modell: SpielplanModell, teamId: string | null): SpDiszZeile[] {
  const team = teamId ? modell.teamVon.get(teamId) ?? null : null;
  return modell.disziplinen.map((disziplin) => {
    const termine: SpDiszZeile["termine"] = [];
    for (const tag of modell.tage) {
      for (const slot of tag.slots) {
        if (slot.disziplinId !== disziplin.id) continue;
        termine.push({ nr: tag.nr, slot: slot.slot, spieler: slot.spieler, siegPunkte: slot.siegPunkte, gewertet: tag.gewertet, aktuell: tag.aktuell, modus: slot.modus, formatName: slot.formatName, formatKurz: slot.formatKurz, formatVariante: slot.formatVariante, formatTipp: slot.formatTipp, mutatoren: slot.mutatoren, mutatorTreffer: slot.mutatorTreffer, mutatorSpieler: slot.mutatorSpieler });
      }
    }
    const reihenfolge = termine.length ? (termine[0]!.nr - 1) * 2 + termine[0]!.slot + 1 : 0;
    let punkte = 0;
    let einsaetze = 0;
    if (teamId) {
      for (const x of modell.leaders.einsaetze) {
        if (x.teamId === teamId && x.disziplinId === disziplin.id) {
          punkte += x.punkte;
          einsaetze += 1;
        }
      }
    }
    const kurs = team?.liga ? medaillenKurs(modell.leaders, disziplin.id, team.liga, team.teamId) : null;
    return {
      disziplin,
      reihenfolge,
      termine,
      rang: teamId ? modell.rangStaerke[disziplin.id]?.[teamId] ?? null : null,
      punkte: einsaetze > 0 ? punkte : null,
      einsaetze,
      medaille: kurs?.rang ?? null,
      medailleVon: kurs?.von ?? 0,
    };
  });
}

/* ---------------------------------------------------------------------------------------------- Tickets */

/**
 * Ticket-Einnahme je Heimspiel (Chris 24.11. Nr. 13): das eigene Team sieht die erwartete Einnahme, ein gebuchtes Heimspiel seine gebuchte Kasse;
 * fremde Teams nur die Auslastung. Ohne eingeschaltete Arena-Regel gibt es keine Tageskasse (`art: "aus"`).
 */
export function ticketFuer(gameState: GameState, teamId: string, matchdayId: string, eigen: boolean): SpTicket {
  if (!arenaAktiv(gameState)) return { art: "aus" };
  const stand = holeArenaStand(gameState, teamId);
  const gebucht = stand.heimspiele.find((h) => h.matchdayId === matchdayId);
  if (gebucht) {
    if (eigen) return { art: "einnahme", wert: rund2(gebucht.tickets), gebucht: true };
    return { art: "auslastung", prozent: Math.round(auslastungFan(gebucht.plaetze, gebucht.auslastung) * 100) };
  }
  const erwartet = rechneHeimspiel({
    plaetze: stand.plaetze,
    massstab: stand.massstab,
    fanbasis: stand.fanbasis,
    stimmung: stand.stimmung,
    liga1: istLiga1(gameState, teamId),
    sponsorStufe: sponsorStufen(gameState).get(teamId) ?? 0.5,
    tabellenAnteil: ligaTabellenAnteil(gameState, teamId),
    dauer: stand.dauerkarten?.plaetze,
  });
  if (eigen) return { art: "einnahme", wert: rund2(erwartet.tickets), gebucht: false };
  return { art: "auslastung", prozent: Math.round(auslastungFan(stand.plaetze, erwartet.auslastung) * 100) };
}

/* ---------------------------------------------------------------------------------------------- Top-Spieler */

/**
 * Die Top-Spieler eines Teams in einer Disziplin an einem Spieltag. Gewertet: die PP-Buchungen des Spieltags (oeffentlich, Chris 24.11. Nr. 9).
 * Noch nicht gewertet: die besten nach Eignung, fuer fremde Teams ueber die sichtbare Stufe des Scouting-Nebels (`sichtWert`), Gleichstand nach Name;
 * Verletzte spielen nicht.
 */
export function topSpieler(modell: SpielplanModell, teamId: string, disziplinId: string, nr: number, gewertet: boolean, max: number): SpTopSpieler[] {
  if (gewertet) {
    const spielerVon = new Map(modell.leaders.spieler.map((s) => [s.id, s] as const));
    return modell.leaders.buchungen
      .filter((b) => b.spieltag === nr && b.disziplinId === disziplinId && spielerVon.get(b.playerId)?.teamId === teamId)
      .sort((a, b) => b.pp - a.pp || (spielerVon.get(a.playerId)?.name ?? "").localeCompare(spielerVon.get(b.playerId)?.name ?? "", "de"))
      .slice(0, max)
      .map((b) => {
        const s = spielerVon.get(b.playerId)!;
        const ppText = rund1(b.pp).toString().replace(".", ",");
        return { playerId: s.id, name: s.name, portraitSrc: s.portraitSrc, initials: s.initials, verletzt: s.verletzt, text: `${ppText} PP`, pp: rund1(b.pp), wert: ppText, exakt: true, achse: s.klasseAchse };
      });
  }
  return modell.ranks.spieler
    .filter((s) => s.teamId === teamId && !s.verletzt)
    .map((s) => ({ s, w: sichtWert(s, disziplinId) }))
    .sort((a, b) => b.w.sort - a.w.sort || a.s.name.localeCompare(b.s.name, "de"))
    .slice(0, max)
    .map(({ s, w }) => ({ playerId: s.id, name: s.name, portraitSrc: s.portraitSrc, initials: s.initials, verletzt: s.verletzt, text: `Eignung ${w.text}`, pp: null, wert: w.text, exakt: w.exakt, achse: s.klasseAchse }));
}

/** Wertungs-Tabelle fuer die Anzeige eines Ergebnisses: "8 : 5" (E1). */
export function e1Text(e1: readonly [number, number] | null | undefined): string {
  return e1 ? `${e1[0]} : ${e1[1]}` : "–";
}

/** Rohwert fuer den Hover, z. B. "29 : 79 (Rohwert)". */
export function rohText(roh: readonly [number, number] | null | undefined): string | null {
  return roh ? `${Math.round(roh[0] * 10) / 10} : ${Math.round(roh[1] * 10) / 10} Rohwert` : null;
}
