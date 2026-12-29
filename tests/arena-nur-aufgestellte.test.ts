import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * NUR AUFGESTELLTE TRETEN AN (29.12., Handtest eines neuen Spiels: TDM mit 6 statt 5 Kaempfern).
 * Die Beispiel-Aufstellung des Mockups (nach Spielernamen) lief mit echtem Kader mit: wer so hiess und nicht anders aufgestellt
 * war, kaempfte in TDM/Spurt zusaetzlich mit oder verdraengte einen Aufgestellten. Die Namen hier stehen absichtlich VOR und
 * HINTER den Aufgestellten im Kader (Zusatz-Fall und Verdraengungs-Fall).
 */
const BEISPIELE = {
  heim: ["Krolach", "Johanna", "Jorund", "Lulu", "King Arlen Morgolor"],
  gast: ["Draco", "Lava Golem", "Gram", "Xelara", "Rhyx'Tal"],
};

const EINSTIEG: Record<string, string> = {
  tdm: "spieleTdmGefechtMitBeziehungen",
  "mini-dm": "spiele",
  battlefield: "spiele",
  spurt: "spieleBahnMitSupport",
  "time-trial": "spieleBahnMitSupport",
  staffel: "spieleBahnMitSupport",
  "takeshis-castle": "spieleBahnMitSupport",
  climbing: "spieleBahnMitSupport",
  basketball: "spieleFeldspiel",
  football: "spieleFeldspiel",
  hockey: "spieleFeldspiel",
  gewichtheben: "spieleBuehneHeben",
  "speed-schach": "spieleBuehneDuell",
  tennis: "spieleBuehneDuell",
  fechten: "spieleBuehneDuell",
  breaking: "spieleBuehneGauntlet",
  showcase: "spieleBuehneAuftritt",
  eiskunstlauf: "spieleBuehneAuftritt",
  wettessen: "spieleBuehneAuftritt",
  "i-spy": "spieleBuehneAuftritt",
};

type Spieler = { n: string };
type Ergebnis = { boxscore?: Array<{ name: string }>; namen?: unknown };
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"))
  .varianten[0] as { heim: Spieler[]; gast: Spieler[] };
let skripte: ReturnType<typeof ladeMotorSkripte>;
beforeAll(() => {
  skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
});

/** Zehn Spieler je Seite: Beispielnamen auf den Plaetzen 0-1 und dahinter, aufgestellt sind die Plaetze 2 bis 2+k-1. */
function seite(basis: Spieler[], namen: string[], k: number) {
  const kader = structuredClone(basis.slice(0, 10));
  const freie = [0, 1, 2 + k, 3 + k, 4 + k];
  freie.forEach((platz, i) => {
    kader[platz]!.n = namen[i]!;
  });
  return { kader, aufgestellt: kader.slice(2, 2 + k).map((p) => p.n) };
}

async function antreten(disziplin: string, k: number) {
  const heim = seite(familie.heim, BEISPIELE.heim, k);
  const gast = seite(familie.gast, BEISPIELE.gast, k);
  const aufstellung: Record<string, { d: string; slot: string }> = {};
  [heim, gast].forEach((s) => s.aufgestellt.forEach((n, i) => (aufstellung[n] = { d: disziplin, slot: `platz-${i}` })));
  const kontext = baueMotorKontext();
  try {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: heim.kader, gast: gast.kader, aufstellung });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 2000 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const arena = kontext.fenster.__arena as Record<string, (d: string, s: number) => Ergebnis>;
    const r = arena[EINSTIEG[disziplin]!]!(disziplin, 7);
    const da = r.boxscore ? r.boxscore.map((e) => e.name) : Object.values(r.namen as Record<string, string>).flat();
    return { da: [...da].sort(), soll: Object.keys(aufstellung).sort() };
  } finally {
    kontext.aufraeumen();
  }
}

describe.each(Object.keys(EINSTIEG))("Nur Aufgestellte treten an: %s", (disziplin) => {
  it("genau die aufgestellten Spieler, auch mit den Namen der Beispiel-Aufstellung im Kader", async () => {
    const r = await antreten(disziplin, 4);
    expect(r.da).toEqual(r.soll);
  }, 120000);
});
