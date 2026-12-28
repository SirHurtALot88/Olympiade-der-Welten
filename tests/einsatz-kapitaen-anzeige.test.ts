import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import faktorenGleich from "@/data/generated/kapitaen-arena-faktoren-gleich.json";
import { kapitaenArenaAnzeigeFuer, kapitaenArenaZuschlagFuer, rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { platzBausteine } from "@/lib/lineups/einsatzliste-platzkarte";
import { KAPITAEN_ANZEIGE_TEXT, kapitaenBonusText } from "@/lib/resolve/kapitaen-regel";

/**
 * Chris 16.12., 18.12. und 28.12.: Der Kapitäns-Bonus steht in JEDER Disziplin und an jeder Stelle gleich da („+30 %“). Der Rechenwert je
 * Disziplin (`kapitaen-arena-faktoren-gleich.json`, 0,10 bis 0,50) bleibt im Motor. Zuletzt schlug er am 22.12. wieder durch, weil die
 * Anzeige den gebuchten Wert las; diese Wächter halten beides fest.
 */
const gs = (regel: "an" | "aus") =>
  ({
    players: [{ id: "p1", disciplineRatings: { basketball: 80 } }],
    seasonState: {
      seasonId: "s1",
      kapitaenRegel: { seasonId: "s1", regel, verletzung: "halb" },
      formkartenStaerke: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] },
      injuryEvents: [],
    },
  }) as unknown as GameState;

const disziplinen = Object.keys(faktorenGleich.jeDisziplin);

describe("Kapitän: die Anzeige ist in jeder Disziplin dieselbe", () => {
  it("die Buchung unterscheidet sich je Disziplin, die Anzeige nicht", () => {
    expect(disziplinen).toHaveLength(20);
    const gebucht = new Set<number>();
    for (const disciplineId of disziplinen) {
      const eingabe = { gameState: gs("an"), isCaptain: true, eignung: 80, disciplineId, matchdayId: "md-1" };
      const kapitaen = kapitaenArenaZuschlagFuer(eingabe);
      const kapitaenAnzeige = kapitaenArenaAnzeigeFuer(eingabe);
      gebucht.add(kapitaen);
      const wert = rechneArenaWert({ disciplineId, basis: 80, kapitaen, kapitaenAnzeige, kapitaenGleich: true });
      const schritt = wert.schritte.find((s) => s.art === "kapitaen")!;
      expect(schritt.delta).toBe(24);
      expect(schritt.label).toBe("Kapitän (+30 %)");
      expect(schritt.text).toBe("+30 % auf die Stärke, in jeder Disziplin gleich");
      expect(wert.arenaWert).toBeCloseTo(104);
      expect(wert.formkanal).toBe(kapitaen);
      expect(platzBausteine(wert).find((b) => b.id === "kapitaen")?.anzeige).toBe("+30 %");
    }
    expect(gebucht.size).toBeGreaterThan(5);
  });

  it("Text für Auswahl, Abzeichen und Vorraum; ohne Regel keiner", () => {
    expect(kapitaenBonusText(gs("an"), "md-1")).toBe(KAPITAEN_ANZEIGE_TEXT);
    expect(kapitaenBonusText(gs("aus"), "md-1")).toBeNull();
  });

  it("die Oberfläche liest nie den Rechenwert je Disziplin", () => {
    const verboten = /kapitaenArenaZuschlagFuer|kapitaenZuschlag|kapitaenArenaFaktor|KAPITAEN_ARENA_FAKTOR|kapitaen-arena-faktoren/;
    const dateien: string[] = [];
    const lauf = (ordner: string) => {
      for (const e of readdirSync(ordner, { withFileTypes: true })) {
        const p = join(ordner, e.name);
        if (e.isDirectory()) lauf(p);
        else if (/\.tsx?$/.test(e.name)) dateien.push(p);
      }
    };
    lauf(join(process.cwd(), "app"));
    lauf(join(process.cwd(), "components"));
    expect(dateien.length).toBeGreaterThan(100);
    expect(dateien.filter((p) => verboten.test(readFileSync(p, "utf8")))).toEqual([]);
  });
});

describe("Einsatzliste: Rollenpassung in der Aufschlüsselung (07.12.)", () => {
  it("Eignung im Slot = Arena-Wert + Rollenaufschlag; ohne Rolle null", () => {
    const mit = rechneArenaWert({ disciplineId: "basketball", basis: 52, rolle: { label: "Observer", aufschlag: 6.1 } });
    expect(mit.rolle?.aufschlag).toBe(6.1);
    expect(mit.rolle?.eignungImSlot).toBeCloseTo(mit.arenaWert + 6.1, 5);
    expect(mit.arenaWert).toBe(52);
    expect(rechneArenaWert({ disciplineId: "basketball", basis: 52 }).rolle).toBeNull();
    expect(rechneArenaWert({ disciplineId: "basketball", basis: 52, rolle: { label: "X", aufschlag: null } }).rolle).toBeNull();
  });
});
