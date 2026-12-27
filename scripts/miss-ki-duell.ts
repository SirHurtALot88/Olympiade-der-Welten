/**
 * DUELLE KLUG SPIELEN (`kiDuell`): KI-Aufstellungen aller Spieltage auf einer KOPIE eines Spielstands nachspielen, vorher und nachher.
 * Kein Saisonlauf: je Spieltag stellt die KI auf, dann bucht nur die Ermuedung samt Verletzungswuerfen (`applyFatigueAndInjuryAfterMatchday`).
 * Nichts wird in die Datenbank geschrieben. Die Siegquote ist eine Schaetzung aus Disziplinwerten, Frische, Intensitaet, Kapitaen und Karte.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-ki-duell.ts --regel alt|neu [--spieltage 20] [--ab 13]
 * Ohne `--ab`: frischer Start am Spieltag 1. Mit `--ab N`: ab Spieltag N mit dem Stand (Ermuedung, Verletzte, Karten) der Kopie.
 */
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { baueKartenLage } from "@/lib/ai/ai-form-card-lage";
import { seededKarten } from "@/lib/ai/ai-form-card-key-games";
import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday } from "@/lib/fatigue/fatigue-injury-service";
import { getFatiguePerformanceMultiplier, getInjuryRiskPercent } from "@/lib/fatigue/fatigue-calibration";
import { calculateFormModifierForSide, getFormCardColorForDisciplineCategory } from "@/lib/lineups/legacy-lineup-modifiers";
import { loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";

const arg = (name: string, sonst: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1]! : sonst;
};
const regel = arg("regel", "neu");
const anzahl = Number(arg("spieltage", "20"));

const echt = createPersistenceService();
const aktiv = echt.getActiveSave()!;
// `--saat N`: andere Wuerfel (Manager-Launen, Verletzungen); `--gm-mischen`: Manager unter den Klubs vertauschen, damit ein Manager-Typ nicht an der
// Staerke seiner Klubs haengt (fuer den Vergleich der Typen).
const saat = arg("saat", "0");
const saveId = saat === "0" ? aktiv.saveId : `${aktiv.saveId}-saat${saat}`;
const seasonId = aktiv.gameState.season.id;
const ab = Number(arg("ab", "0"));
const alleSpieltage = aktiv.gameState.season.matchdayIds ?? [];
const matchdayIds = ab > 0 ? alleSpieltage.slice(ab - 1, ab - 1 + anzahl) : alleSpieltage.slice(0, anzahl);
const versatz = Math.max(0, ab - 1);

// Frischer Start: niemand muede oder verletzt, keine Aufstellungen, alle Karten offen. Mit `--ab` bleibt der Stand der Kopie.
const offeneAb = new Set(matchdayIds);
const regelStempel = regel === "neu" ? { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } : null;
let stand: GameState = {
  ...aktiv.gameState,
  players: ab > 0 ? aktiv.gameState.players : aktiv.gameState.players.map((p) => ({ ...p, fatigue: 0 })),
  seasonState: {
    ...aktiv.gameState.seasonState,
    ...(ab > 0
      ? {
          lineupDrafts: (aktiv.gameState.seasonState.lineupDrafts ?? []).filter((d) => !offeneAb.has(d.matchdayId)),
          matchdayResults: (aktiv.gameState.seasonState.matchdayResults ?? []).filter((r) => !offeneAb.has(r.matchdayId)),
        }
      : {
          lineupDrafts: [],
          matchdayResults: [],
          injuryEvents: [],
          playerAvailabilityState: [],
          formCards: (aktiv.gameState.seasonState.formCards ?? []).map((k) => ({ ...k, isUsed: false })),
          formCardPlans: undefined,
        }),
    kiDuell: regelStempel,
  } as GameState["seasonState"],
};

if (process.argv.includes("--gm-mischen")) {
  const zuweisung = { ...(stand.seasonState.teamGeneralManagers ?? {}) };
  const ids = Object.keys(zuweisung).sort();
  const reihe = ids.map((id) => ({ id, w: seededKarten(`gm|${saat}|${id}`) })).sort((a, b) => a.w - b.w).map((x) => zuweisung[x.id]!);
  ids.forEach((id, i) => { zuweisung[id] = { ...reihe[i]!, teamId: id }; });
  stand = { ...stand, seasonState: { ...stand.seasonState, teamGeneralManagers: zuweisung } };
}

const speicher = {
  ...echt,
  getSaveById: () => ({ ...aktiv, gameState: stand }),
  getActiveSave: () => ({ ...aktiv, gameState: stand }),
  saveSingleplayerState: (_id: string, naechster: GameState) => {
    stand = naechster;
    return { ...aktiv, gameState: stand };
  },
} as unknown as PersistenceService;

function amSpieltag(gs: GameState, matchdayId: string, index: number): GameState {
  return {
    ...gs,
    season: { ...gs.season, currentMatchday: versatz + index + 1 },
    matchdayState: { ...gs.matchdayState, matchdayId, status: "planning" } as GameState["matchdayState"],
  };
}

/** Liga-Rang-Abstand je Klub, Spieltag und Seite (ohne Fehleinschaetzung), fuer beide Regeln gleich. */
type Duell = { abstand: number; gegner: string[]; slots: number; disciplineId: string };
const duelle = new Map<string, Duell>();
{
  const ohneRegel = { ...stand, seasonState: { ...stand.seasonState, kiDuell: null } } as GameState;
  for (const team of ohneRegel.teams) {
    const kontext = loadLocalLegacyLineupContextFromGameState(amSpieltag(ohneRegel, matchdayIds[0]!, 0), { saveId, seasonId, matchdayId: matchdayIds[0]!, teamId: team.teamId });
    if (!kontext.ok) continue;
    for (const spiel of baueKartenLage(kontext.context)?.spiele ?? []) {
      for (const seite of spiel.seiten) {
        const raenge = seite.gegnerRaenge ?? [];
        if (seite.eigenRang == null || raenge.length === 0) continue;
        const bester = Math.min(...raenge);
        const schwaechster = Math.max(...raenge);
        const abstand = seite.eigenRang < bester ? bester - seite.eigenRang : seite.eigenRang > schwaechster ? schwaechster - seite.eigenRang : 0;
        duelle.set(`${spiel.matchdayId}|${team.teamId}|${seite.side}`, { abstand, gegner: spiel.gegnerIds, slots: seite.playerCount, disciplineId: seite.disciplineId });
      }
    }
  }
}

type Lage = "favorit" | "offen" | "aussenseiter";
const lageVon = (abstand: number): Lage => (Math.abs(abstand) <= 4 ? "offen" : abstand > 0 ? "favorit" : "aussenseiter");
type Zeile = { lage: Lage; klar: boolean; intensitaet: string; hoheKarte: boolean; spieltag: string; team: string; side: string; staerke: number; muede: number; risiko: number; anzahl: number };
const zeilen: Zeile[] = [];
let verletzungen = 0;
const verletzteJeTyp = new Map<string, number>();
let kaderMuede = 0;
const einsaetze = new Map<string, number>();
let leerePlaetze = 0;
const gelegteKarten = new Set<string>();

for (const [index, matchdayId] of matchdayIds.entries()) {
  stand = amSpieltag(stand, matchdayId, index);
  applyAiLegacyLineupBatchLocally({ saveId, seasonId, matchdayId, dryRun: false, includeWarningTeams: true, forceAiTeams: true, overwriteExisting: true }, speicher);
  const drafts = (stand.seasonState.lineupDrafts ?? []).filter((d) => d.matchdayId === matchdayId);
  const spieler = new Map(stand.players.map((p) => [p.id, p] as const));
  const kartenMap = new Map((stand.seasonState.formCards ?? []).map((k) => [k.id, k] as const));
  const eintrag = stand.seasonState.disciplineSchedule?.find((e) => e.seasonId === seasonId && e.matchdayId === matchdayId);
  const benutzt = new Set<string>();
  for (const draft of drafts) {
    for (const side of ["d1", "d2"] as const) {
      const slot = side === "d1" ? eintrag?.discipline1 : eintrag?.discipline2;
      const eintraege = draft.entries.filter((e) => e.disciplineSide === side);
      const duell = duelle.get(`${matchdayId}|${draft.teamId}|${side}`);
      const modifier = draft.modifiers?.[side];
      const karten = [modifier?.primaryFormCardId, modifier?.secondaryFormCardId].filter((id): id is string => Boolean(id));
      karten.forEach((id) => (benutzt.add(id), gelegteKarten.add(id)));
      if (!slot || !duell) continue;
      leerePlaetze += Math.max(0, duell.slots - eintraege.length);
      if (eintraege.length === 0) continue;
      const intensitaet = modifier?.intensity ?? "normal";
      const zuschlag = intensitaet === "push" ? 4 : intensitaet === "conserve" ? -2.5 : 0;
      let staerke = 0;
      let muede = 0;
      let risiko = 0;
      for (const e of eintraege) {
        const p = spieler.get(e.playerId)!;
        const fatigue = p.fatigue ?? 0;
        const wert = (p.disciplineRatings?.[duell.disciplineId] ?? 0) * getFatiguePerformanceMultiplier(fatigue) + zuschlag;
        staerke += wert * (e.isCaptain ? 1.5 : 1);
        muede += fatigue;
        risiko += getInjuryRiskPercent(fatigue);
        einsaetze.set(`${draft.teamId}|${e.playerId}`, (einsaetze.get(`${draft.teamId}|${e.playerId}`) ?? 0) + 1);
      }
      staerke += calculateFormModifierForSide({
        modifiers: draft.modifiers,
        disciplineSide: side,
        disciplineColor: getFormCardColorForDisciplineCategory(slot.category),
        playerCount: eintraege.length,
        formCards: (stand.seasonState.formCards ?? []).map((k) => ({ ...k, isUsed: false })) as never,
      }).formModifier;
      const hoheKarte = karten.some((id) => (kartenMap.get(id)?.cardValue ?? 0) >= 6);
      zeilen.push({ lage: lageVon(duell.abstand), klar: Math.abs(duell.abstand) >= 10, intensitaet, hoheKarte, spieltag: matchdayId, team: draft.teamId, side, staerke, muede, risiko, anzahl: eintraege.length });
    }
  }
  kaderMuede += stand.rosters.reduce((s, r) => s + (spieler.get(r.playerId)?.fatigue ?? 0), 0) / Math.max(1, stand.rosters.length);
  const gebucht = applyFatigueAndInjuryAfterMatchday({ gameState: stand, saveId, seasonId, matchdayId, matchdayResultId: `mess-${matchdayId}`, timestamp: new Date(2030, 0, index + 1).toISOString() });
  for (const e of gebucht.injuryEvents.filter((x) => x.result === "injured")) {
    verletzungen += 1;
    const typ = managerCharakterFuer(stand, e.teamId);
    verletzteJeTyp.set(typ, (verletzteJeTyp.get(typ) ?? 0) + 1);
  }
  stand = {
    ...gebucht.gameState,
    seasonState: {
      ...gebucht.gameState.seasonState,
      formCards: (gebucht.gameState.seasonState.formCards ?? []).map((k) => (benutzt.has(k.id) ? { ...k, isUsed: true } : k)),
    },
  };
  process.stderr.write(`${regel} ${matchdayId} ${drafts.length} Aufstellungen\n`);
}

// Auswertung
const pct = (teil: number, ganz: number) => (ganz ? Math.round((1000 * teil) / ganz) / 10 : 0);
const jeLageVon = (menge: Zeile[]) =>
  (["favorit", "offen", "aussenseiter"] as const).map((lage) => {
    const z = menge.filter((x) => x.lage === lage);
    return {
      lage,
      seiten: z.length,
      vollgas: pct(z.filter((x) => x.intensitaet === "push").length, z.length),
      normal: pct(z.filter((x) => x.intensitaet === "normal").length, z.length),
      geschont: pct(z.filter((x) => x.intensitaet === "conserve").length, z.length),
      hoheKarte: pct(z.filter((x) => x.hoheKarte).length, z.length),
      staerkeJeSpieler: Math.round((10 * z.reduce((s, x) => s + x.staerke / x.anzahl, 0)) / Math.max(1, z.length)) / 10,
    };
  });
const muedeVon = (menge: Zeile[]) => Math.round((10 * menge.reduce((s, x) => s + x.muede, 0)) / Math.max(1, menge.reduce((s, x) => s + x.anzahl, 0))) / 10;
// Siegquote der Aussenseiter (nur Duelle, keine Vierer-Gruppen), Schaetzung.
const seite = new Map(zeilen.map((z) => [`${z.spieltag}|${z.team}|${z.side}`, z] as const));
const aussenseiterVon = (menge: Zeile[]) => {
  let spiele = 0;
  let siege = 0;
  for (const z of menge) {
    const duell = duelle.get(`${z.spieltag}|${z.team}|${z.side}`)!;
    if (duell.gegner.length !== 1 || duell.abstand > -5) continue;
    const g = seite.get(`${z.spieltag}|${duell.gegner[0]}|${z.side}`);
    if (!g) continue;
    spiele += 1;
    if (z.staerke > g.staerke) siege += 1;
  }
  return { aussenseiterSiege: pct(siege, spiele), aussenseiterSpiele: spiele };
};
const jeLage = jeLageVon(zeilen);
const jeLiga = (["liga1", "liga2"] as const).map((liga) => {
  const z = zeilen.filter((x) => ligaDerSaisonVon(stand, x.team) === liga);
  return { liga, jeLage: jeLageVon(z), muedigkeitEingesetzte: muedeVon(z), ...aussenseiterVon(z) };
});
// Wie oft tippt man richtig, wenn man nur aus dem Abstand raet: "offen → Vollgas bzw. hohe Karte, sonst nicht".
const tippTrefferVollgas = pct(zeilen.filter((x) => (x.lage === "offen") === (x.intensitaet === "push")).length, zeilen.length);
const tippTrefferKarte = pct(zeilen.filter((x) => (x.lage === "offen") === x.hoheKarte).length, zeilen.length);
const offene = zeilen.filter((x) => x.lage === "offen");
const offenBeides = pct(offene.filter((x) => x.intensitaet === "push" && x.hoheKarte).length, offene.length);
// Zum Vergleich: blind "nie" tippen.
const nieVollgas = pct(zeilen.filter((x) => x.intensitaet !== "push").length, zeilen.length);
const nieKarte = pct(zeilen.filter((x) => !x.hoheKarte).length, zeilen.length);

const klubs = [...new Set(zeilen.map((z) => z.team))];
// Geschaetzte Punkte je Klub (Sieg 2 bzw. 3, Remis 1; Vierer-Gruppen: nur gegen den staerksten Gegner), ohne Arena.
const punkteJeKlub = new Map<string, number>();
for (const z of zeilen) {
  const duell = duelle.get(`${z.spieltag}|${z.team}|${z.side}`)!;
  const gegner = duell.gegner.map((id) => seite.get(`${z.spieltag}|${id}|${z.side}`)?.staerke ?? 0);
  if (z.staerke > Math.max(...gegner)) punkteJeKlub.set(z.team, (punkteJeKlub.get(z.team) ?? 0) + (duell.slots >= 5 ? 3 : 2));
}
/** Zusammenhang zweier Ja/Nein-Merkmale, -1 bis 1 (Phi). */
const phi = (menge: Zeile[], a: (z: Zeile) => boolean, b: (z: Zeile) => boolean) => {
  const n = menge.length, x = menge.filter(a).length, y = menge.filter(b).length, xy = menge.filter((z) => a(z) && b(z)).length;
  const nenner = Math.sqrt(x * (n - x) * y * (n - y));
  return nenner ? Math.round((100 * (n * xy - x * y)) / nenner) / 100 : 0;
};

const jeManager = (["draufgaenger", "hitzkopf", "taktiker", "ruhig"] as const).map((typ) => {
  const eigene = klubs.filter((id) => managerCharakterFuer(stand, id) === typ);
  const z = offene.filter((x) => eigene.includes(x.team));
  return {
    typ,
    klubs: eigene.length,
    offenVollgas: pct(z.filter((x) => x.intensitaet === "push").length, z.length),
    klarVollgas: pct(zeilen.filter((x) => x.lage !== "offen" && eigene.includes(x.team) && x.intensitaet === "push").length, zeilen.filter((x) => x.lage !== "offen" && eigene.includes(x.team)).length),
    punkteJeKlub: Math.round((10 * eigene.reduce((s, id) => s + (punkteJeKlub.get(id) ?? 0), 0)) / Math.max(1, eigene.length)) / 10,
    verletzungenJeKlub: Math.round((10 * (verletzteJeTyp.get(typ) ?? 0)) / Math.max(1, eigene.length)) / 10,
  };
});

console.log(
  JSON.stringify(
    {
      regel,
      spieltage: matchdayIds.length,
      seiten: zeilen.length,
      jeLage,
      jeLiga,
      offenVollgas: pct(offene.filter((x) => x.intensitaet === "push").length, offene.length),
      offenVollgasUndHoheKarte: offenBeides,
      // Nur in offenen Duellen: so oft trifft der bessere der beiden festen Tipps (50 = Muenzwurf); dazu, wie eng Vollgas und hohe Karte bzw. Rangabstand haengen.
      offenBesterTipp: Math.max(pct(offene.filter((x) => x.intensitaet === "push").length, offene.length), pct(offene.filter((x) => x.intensitaet !== "push").length, offene.length)),
      zusammenhangVollgasKarte: phi(offene, (z) => z.intensitaet === "push", (z) => z.hoheKarte),
      zusammenhangVollgasAbstand: phi(zeilen, (z) => z.intensitaet === "push", (z) => z.lage === "offen"),
      zusammenhangVollgasDraufgaenger: phi(zeilen, (z) => z.intensitaet === "push", (z) => ["draufgaenger", "hitzkopf"].includes(managerCharakterFuer(stand, z.team))),
      punkteJeKlub: Object.fromEntries(punkteJeKlub),
      muedigkeitEingesetzte: muedeVon(zeilen),
      muedigkeitKader: Math.round((10 * kaderMuede) / matchdayIds.length) / 10,
      risikoJeEinsatz: Math.round((100 * zeilen.reduce((s, x) => s + x.risiko, 0)) / Math.max(1, zeilen.reduce((s, x) => s + x.anzahl, 0))) / 100,
      verletzungen,
      leerePlaetze,
      offeneMinuskarten: (stand.seasonState.formCards ?? []).filter((k) => !gelegteKarten.has(k.id) && (k.cardValue ?? 0) < 0 && klubs.includes(k.teamId)).length,
      jeManager,
      verschiedeneEingesetzteJeKlub: Math.round((10 * einsaetze.size) / Math.max(1, new Set(zeilen.map((z) => z.team)).size)) / 10,
      tippTrefferVollgas,
      nieVollgas,
      tippTrefferKarte,
      nieKarte,
      ...aussenseiterVon(zeilen),
    },
    null,
    1,
  ),
);
process.exit(0);
