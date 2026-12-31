import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const block = (datei: string, a: string, b: string) => {
  const q = readFileSync(`arena-engine/${datei}`, "utf8");
  return q.slice(q.indexOf(a), q.indexOf(b));
};
type Zeile = { t: number; dauer: number; text: string; sprecher: string };
type Fassung = string[] | { z: string[]; wenn?: unknown };
const { tgPlane, TG_BANK, RG_TEAMS, rgZeilen } = new Function(
  block("70-06-gespraech-regie.js", "// RG-REIN-ANFANG", "// RG-REIN-ENDE") +
    block("70-07-gespraech-tdm.js", "// TG-REIN-ANFANG", "// TG-REIN-ENDE") +
    "return {tgPlane,TG_BANK,RG_TEAMS,rgZeilen};",
)() as {
  tgPlane: (e: unknown) => { zeilen: Zeile[] };
  TG_BANK: Record<string, Fassung[]>;
  RG_TEAMS: Record<string, [number, string]>;
  rgZeilen: (f: Fassung, w: Record<string, unknown>) => Array<{ text: string }> | null;
};

const namen = ["Ada", "Bo", "Cem", "Dia", "Eli", "Fay"];
const figuren = namen.flatMap((n) => [{ n: `${n} Rot`, seite: 0 }, { n: `${n} Blau`, seite: 1 }]);
// Seite 0 gewinnt: je vier Sekunden eine Ausschaltung, jede vierte fuer Seite 1
const ereignisse = Array.from({ length: 50 }, (_, i) => {
  const sa = i % 4 === 3 ? 1 : 0;
  return { t: 25 + i * 4, art: "aus", a: `${namen[i % 3]} ${sa ? "Blau" : "Rot"}`, b: `${namen[(i + 1) % 6]} ${sa ? "Rot" : "Blau"}`, sa, sb: 1 - sa, liegt: false };
});
const eingabe = {
  drehbuch: { ereignisse, ende: 240, figuren, stand: [38, 12], roh: [38, 12], entscheidung: "zeit" },
  teams: ["Rote Raben", "Blaue Bären"], fakten: [], fehlt: [], bilanz: [null, null], siegPunkte: 3, spielNr: 1, saat: 7,
};

describe("Kommentar-Gespraech TDM", () => {
  const { zeilen } = tgPlane(eingabe);
  it("redet nie durcheinander und wiederholt keinen Satz", () => {
    for (let i = 1; i < zeilen.length; i += 1) expect(zeilen[i]!.t).toBeGreaterThanOrEqual(zeilen[i - 1]!.t + zeilen[i - 1]!.dauer - 0.02);
    expect(new Set(zeilen.map((z) => z.text)).size).toBe(zeilen.length);
    expect(zeilen.every((z) => !/\{\w+\}/.test(z.text))).toBe(true);
  });
  it("ist fuer alle Zuschauer gleich und dreht mit dem naechsten Spiel weiter", () => {
    expect(tgPlane(eingabe).zeilen).toEqual(zeilen);
    expect(tgPlane({ ...eingabe, spielNr: 2 }).zeilen.map((z) => z.text)).not.toEqual(zeilen.map((z) => z.text));
  });
  it("nennt den Sieger erst, wenn das Spiel vorbei ist", () => {
    expect(zeilen.filter((z) => /^(ende_|tschuess)/.test((z as unknown as { art: string }).art)).every((z) => z.t >= 240)).toBe(true);
  });
});

describe("Teamnamen in richtiger Zahl", () => {
  const teamListe = JSON.parse(readFileSync("data/source/teams.json", "utf8")) as unknown;
  const TEAM_FELD = /\{(die_)?(T|t|O|T0|T1|besser|kletter|letzterVerlierer)[}:]/;
  const bausteine = Object.entries(TG_BANK).flatMap(([key, liste]) =>
    liste.map((f, i) => ({ id: `${key}#${i}`, zeilen: Array.isArray(f) ? f : f.z })).filter((b) => b.zeilen.some((z) => TEAM_FELD.test(z))),
  );
  const werte = (team: string) => {
    const w: Record<string, unknown> = {};
    for (const b of bausteine) for (const z of b.zeilen) for (const m of z.matchAll(/\{(?:die_)?(\w+)/g)) w[m[1]!] = "drei";
    return { ...w, T: team, t: team, O: team, T0: team, T1: team, besser: team, kletter: team, letzterVerlierer: team, a: "Ada", a0: "Ada", a1: "Bo" };
  };
  const ausgabe = (team: string) => bausteine.map((b) => `${b.id}: ${rgZeilen(b.zeilen, werte(team))!.map((z) => z.text).join(" / ")}`);

  it("kennt jedes der Teams", () => {
    const namen = JSON.stringify(teamListe);
    expect(Object.keys(RG_TEAMS)).toHaveLength(40);
    for (const team of Object.keys(RG_TEAMS)) expect(namen).toContain(team);
  });
  it("fuellt jeden Baustein mit Einzahl- und Mehrzahl-Team vollstaendig", () => {
    const ein = ausgabe("Lost Kingdom");
    const mehr = ausgabe("Hell Raisers");
    console.log(["--- Einzahl", ...ein, "--- Mehrzahl", ...mehr].join("\n"));
    expect([...ein, ...mehr].every((z) => !/[{}]/.test(z))).toBe(true);
    // Verb direkt hinter dem Namen: beim Mehrzahl-Team nie in der Einzahl
    expect(mehr.filter((z) => /(^|[.!?:/] |die |Die )Hell Raisers (hat|ist|kommt|muss|darf|wartet|nimmt|holt|findet|verliert|lebt|macht|läuft|trifft|braucht|steht|kann|will)\b/.test(z))).toEqual([]);
    expect(mehr.filter((z) => /\b(hat|ist|muss|darf|steht|nimmt|kommt|Hat|Darf) (die )?Hell Raisers\b/.test(z))).toEqual([]);
    expect(ein.filter((z) => /(^|[.!?:/] |die |Die )Lost Kingdom (haben|sind|kommen|müssen|dürfen|warten|nehmen|holen|finden)\b/.test(z))).toEqual([]);
  });
});

describe("Keine Stille (30 Probespiele)", () => {
  type Probe = { drehbuch: { ereignisse: Array<{ art: string; t: number }>; ende: number } };
  const spiele = JSON.parse(readFileSync("tests/fixtures/kommentar-tdm-30-spiele.json", "utf8")) as Probe[];
  // Gemessene Sprechdauer der Stimmen (31.12., 58 Saetze): 0,42 s + 0,065 s je Zeichen; kuerzer als die Planschaetzung.
  const gesprochen = (z: Zeile) => 0.42 + 0.065 * z.text.length;

  it("schweigt in der Schlussphase nie laenger als drei, sonst nie laenger als sechs Sekunden", () => {
    expect(spiele).toHaveLength(30);
    const zuLang: string[] = [];
    spiele.forEach((spiel, i) => {
      const { zeilen } = tgPlane(spiel);
      const schluss = spiel.drehbuch.ereignisse.find((e) => e.art === "schlussphase")?.t ?? spiel.drehbuch.ende;
      for (let n = 1; n < zeilen.length; n += 1) {
        const ende = zeilen[n - 1]!.t + gesprochen(zeilen[n - 1]!);
        if (ende >= spiel.drehbuch.ende) break;
        const stille = Math.min(zeilen[n]!.t, spiel.drehbuch.ende) - ende;
        if (stille > (ende >= schluss - 3 ? 3 : 6)) zuLang.push(`Spiel ${i}, ${Math.round(ende)} s: ${stille.toFixed(1)} s still`);
        expect(zeilen[n]!.t).toBeGreaterThanOrEqual(zeilen[n - 1]!.t + zeilen[n - 1]!.dauer - 0.02);
      }
    });
    expect(zuLang).toEqual([]);
  });
});
