/** HARNESS Sichtprüfung Verhandlungsfenster (21.12., Scheiben 1 und 2): das ECHTE Fenster `VerhandlungsFenster` mit einem kleinen Spielstand. Aufruf nur über aufnahme-verhandlungsfenster.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import "@/app/globals.css";
import "@/app/foundation/spielerprofil/spielerprofil.css";
import { VerhandlungsFenster } from "@/app/foundation/spielerprofil/VerhandlungsFenster";
import type { SpielerprofilModell } from "@/app/foundation/spielerprofil/use-spielerprofil-modell";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";

const stempel = (extra: Record<string, unknown> = {}) => ({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ...extra });
const DISZ: Array<[string, string, string]> = [
  ["gewichtheben", "Gewichtheben", "pow"], ["tdm", "TDM", "pow"], ["minidm", "Mini-DM", "spe"], ["breaking", "Breaking", "men"],
  ["football", "Football", "pow"], ["hockey", "Hockey", "spe"], ["basketball", "Basketball", "spe"], ["climbing", "Climbing", "soc"],
  ["fechten", "Fechten", "men"], ["tennis", "Tennis", "spe"], ["staffel", "Staffel", "soc"], ["ispy", "I Spy", "men"],
];
const werteVon = (basis: number, streu: number) => Object.fromEntries(DISZ.map(([id], i) => [id, Math.round(basis + ((i * 37 + streu) % 23) - 8)]));

function spielstand(angebote: unknown[]): GameState {
  const meine = Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, name: `Eigener ${i}`, currentDisciplineValues: werteVon(52 + (i % 4) * 4, i * 5) }));
  const fremde = [{ id: "p1", name: "Red Reaper", currentDisciplineValues: werteVon(66, 3) }];
  return {
    season: { id: "season-1", name: "Season 6", currentMatchday: 13, matchdayIds: Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`) },
    matchdayState: { matchdayId: "season-1-matchday-13", status: "planning" },
    seasonState: { seasonId: "season-1", angebotVorgang: stempel(), abloeseRaten: stempel({ ursprung: "neu" }), verhandlungGeduld: stempel({ ursprung: "neu" }), angebote },
    teams: [{ teamId: "M1", name: "Death Peaches", cash: 120 }, { teamId: "V1", name: "Eisenfaust FC", cash: 80 }],
    rosters: [...meine.map((p) => ({ teamId: "M1", playerId: p.id })), { teamId: "V1", playerId: "p1" }, ...(nula ? [{ teamId: "P-S", playerId: "player-2311-nula" }] : [])],
    players: [...meine, ...fremde],
    disciplines: DISZ.map(([id, , category]) => ({ id, category })),
  } as unknown as GameState;
}

const nebel = new URLSearchParams(location.search).get("nebel") !== "0";
/** `nula=1`: derselbe Aufbau mit Nula bei Project Suicide (unverkäuflich). */
const nula = new URLSearchParams(location.search).get("nula") === "1";
const daten = {
  playerId: "p1", name: "Red Reaper", portraitUrl: "/portraits/a-kalya.jpg", teamId: "V1", teamName: "Eisenfaust FC", className: "Berserker", race: "Orc", gender: "m",
  marketValue: 62, marktwertSpanne: nebel ? { von: 56, bis: 68, exakt: false } : { von: 62, bis: 62, exakt: true }, salary: 14.2, contractLength: 2,
  ovr: 62, ovrRank: 96, seasonPerformance: { appearances: 19, totalPoints: 74.1 }, scoutPotential: { starRating: "★★★★½" }, hiddenPositiveTraitCount: 1, hiddenNegativeTraitCount: 0,
  traitsPositive: ["Ehrgeizig", "Feurig", "Furchtlos"], traitsNegative: ["Kaltblütig", "Besessen"], morale: { morale: 58 },
  historyRows: [
    { seasonId: "s3", seasonName: "Season 3", isActiveSeason: false, pps: 3.1 }, { seasonId: "s4", seasonName: "Season 4", isActiveSeason: false, pps: 3.6 },
    { seasonId: "s5", seasonName: "Season 5", isActiveSeason: false, pps: 3.9 }, { seasonId: "s6", seasonName: "Season 6", isActiveSeason: true, pps: 4.1 },
  ],
  disciplineValues: DISZ.map(([id, label, category]) => ({ id, label, category, value: (werteVon(66, 3) as Record<string, number>)[id] })),
} as unknown as PlayerDetailDrawerData;

const modell = {
  gameState: spielstand([]), nebel, nebelBreite: nebel ? 5 : 0, kaderIds: [],
  verletzung: { verletzt: false, text: null, nochSpieltage: null, bisSpieltag: null, genesend: false, halbeDisziplinen: [] },
  raenge: { ppGesamtLigaRang: 61, ppGesamtLigaVon: 320, disziplinen: new Map(), kaderStaerkeBeste6: new Map(), ligaAktiv: true, ligaName: "Liga 1", vertragslos: false, ppGesamt: 48.2 },
  liga: { name: "Liga 1", ovr: [48, 52, 55, 58, 60, 63, 66, 70, 74], disziplinen: new Map() },
  ppReihe: [8, 9, 10, 11, 13].map((n, i) => ({ matchdayId: `season-1-matchday-${n}`, nummer: n, eintraege: [{ disziplinId: "tdm", seite: "d1", pp: 3 + i * 0.4, rangAmSpieltag: 3 }], summe: 3 + i * 0.4 })),
  form: { formVerfuegbar: true, form: 62, formStufe: 1, formWort: "gut drauf", formPct: 1.2, moral: 58, moralWort: "mittel", moralPct: -0.4, verlauf: [], letzteEinsaetze: [] },
  alter: 24, alterWorte: { stufe: 0, verlauf: null, risiko: null }, experte: [], werte: {}, besteDisziplin: "gewichtheben", marketability: null, moralGruende: [],
} as unknown as SpielerprofilModell;

function Wurzel() {
  const modus = new URLSearchParams(location.search).get("modus") ?? "vorschlag";
  const angebote = modus === "gebot"
    ? [{ id: "a1", seasonId: "season-1", anbieterart: "mensch", kaeuferTeamId: "M1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r1", betrag: 60, status: "gegenforderung", reserviert: 15, runde: 2, gegenBetrag: 70, gegenSofort: 70, gegenRaten: 0, geduld: 65 }]
    : [];
  const antwort = { ok: true, richtpreis: 69.4, wunsch: { betrag: 70, sofort: 70, raten: 0 }, lage: "normal", satz: 0.18, geduld: 100, sperreRest: 0, vorliebe: "cash", hinweis: "Uns wäre Geld jetzt lieber.", paket: { gehalt: 9.4, laufzeit: 3, handgeld: 3.8, handgeldKlasse: "star", kasseFrei: 120, rahmen: { abloeseFrei: 90, gehaltFrei: 12 }, unterPflichtkader: false } } as unknown as VerhandlungsWunsch;
  const weg = { meinTeamId: "M1", biete: async () => ({ ok: true, reason: null }), wunsch: async () => antwort, antworte: async () => ({ ok: true, reason: null }) };
  document.title = "harness-bereit";
  const gezeigt = nula ? ({ ...daten, playerId: "player-2311-nula", name: "Nula", teamId: "P-S", teamName: "Project Suicide", gender: "f" } as PlayerDetailDrawerData) : daten;
  return <VerhandlungsFenster data={gezeigt} gameState={spielstand(angebote)} modell={modell} weg={weg} onZu={() => undefined} />;
}
createRoot(document.getElementById("wurzel")!).render(<Wurzel />);
