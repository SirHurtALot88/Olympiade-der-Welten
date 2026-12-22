import { describe, expect, it } from "vitest";
import { bedarfVon, bedarfWert, ligaMedianKern, type SpielerBild, stammSchutz } from "@/lib/schatten/bedarf";
import { bedarfsRunde } from "@/lib/schatten/bedarf-runde";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

const bild = (id: string, mw = 20, alter = 26, kern: Partial<SpielerBild["kern"]> = {}): SpielerBild => ({ id, mw, alter, kern: { pow: 50, spe: 50, men: 50, soc: 50, ...kern } });
const kader = (vor: string, teil: Partial<SpielerBild["kern"]> = {}, alter = 26): SpielerBild[] => Array.from({ length: 8 }, (_, i) => bild(`${vor}${i}`, 20, alter, teil));

describe("Bedarf eines Klubs", () => {
  const median = { pow: 50, spe: 50, men: 50, soc: 50 };

  it("Luecke in einem Kernwert: Spezialist, die groesste zuerst, hoechstens zwei", () => {
    const eigene = kader("e", { pow: 45, spe: 30, men: 40 });
    const bedarf = bedarfVon(eigene, median, false);
    expect(bedarf.map((b) => (b.art === "spezialist" ? b.kern : b.art))).toEqual(["spe", "men", "talent"]);
  });

  it("alternder Star im Topklub: Nachfolge; ausserhalb der Topklubs nicht; mit Nachfolger im Kader nicht", () => {
    const eigene = [bild("star", 60, 34), ...kader("e")];
    expect(bedarfVon(eigene, median, true)[0]).toEqual({ art: "nachfolge", fuer: "star", mwAb: 48 });
    expect(bedarfVon(eigene, median, false).some((b) => b.art === "nachfolge")).toBe(false);
    const mitNachfolger = [bild("star", 60, 34), ...Array.from({ length: 5 }, (_, i) => bild(`s${i}`, 70, 28)), bild("junger", 50, 22), ...kader("e")];
    expect(bedarfVon(mitNachfolger, median, true).some((b) => b.art === "nachfolge")).toBe(false);
  });

  it("Spezialist zaehlt nur, wenn er die Staerke anhebt; die Bewertung ist der Kernwert, nicht der Marktwert", () => {
    const eigene = kader("e", { spe: 40 });
    const bedarf = { art: "spezialist" as const, kern: "spe" as const, ab: 40, rueckstand: 0.2 };
    expect(bedarfWert(bedarf, eigene, bild("billig", 5, 30, { spe: 90 }))).toBe(90);
    expect(bedarfWert(bedarf, eigene, bild("teuer", 80, 24, { spe: 39 }))).toBeNull();
  });

  it("Talent: jung und nicht schwaecher als der Schwaechste", () => {
    const eigene = kader("e");
    expect(bedarfWert({ art: "talent" }, eigene, bild("j", 25, 21))).toBe(25);
    expect(bedarfWert({ art: "talent" }, eigene, bild("alt", 25, 24))).toBeNull();
    expect(bedarfWert({ art: "talent" }, eigene, bild("schwach", 3, 19))).toBeNull();
  });

  it("Liga-Median je Kernwert", () => {
    expect(ligaMedianKern([kader("a", { pow: 40 }), kader("b", { pow: 60 }), kader("c", { pow: 50 })]).pow).toBe(50);
  });
});

describe("Bedarfsrunde", () => {
  const team = (id: string, kasse: number, spieler: string[]): SchattenTeam => ({ id, k: "BRU", liga: 1, kasse, spieler: spieler.map((p) => ({ p, g: 1, e: 2 })) });

  it("der Reichere fragt zuerst, je Luecke genuegt ein Treffer, ein abgelehnter Versuch geht zum Naechsten", () => {
    const bilder = new Map<string, SpielerBild>();
    const lege = (liste: SpielerBild[]) => liste.map((s) => (bilder.set(s.id, s), s.id));
    const arm = team("arm", 10, lege(kader("a", { spe: 30 })));
    const reich = team("reich", 100, lege(kader("r", { spe: 30 })));
    const dritter = team("dritter", 1, lege(kader("d", { spe: 60 })));
    const vierter = team("vierter", 2, lege(kader("v", { spe: 60 })));
    const ziele = lege([bild("top", 30, 26, { spe: 95 }), bild("zweit", 20, 26, { spe: 80 })]);
    const klubs = new Map([arm, reich, dritter, vierter].map((t) => [t.id, t] as const));
    const anfragen: string[] = [];
    const vergeben = new Set<string>();
    bedarfsRunde({
      teams: [...klubs.values()],
      bild: (_k, id) => bilder.get(id),
      ziele,
      aktuell: (id) => klubs.get(id)!,
      versuche: (t, spielerId) => {
        anfragen.push(`${t.id}:${spielerId}`);
        if (vergeben.has(spielerId)) return false;
        vergeben.add(spielerId);
        return true;
      },
    });
    expect(anfragen.filter((a) => a.startsWith("reich") || a.startsWith("arm"))).toEqual(["reich:top", "arm:top", "arm:zweit"]);
  });
});

describe("kauf-bedarf: Schutz unserer Liga", () => {
  const kader = (teamId: string) => Array.from({ length: 8 }, (_, i) => ({ teamId, playerId: `${teamId}-${i}`, mw: 80 - i * 10 }));

  it("nach einem gefragten Stammspieler ist der Rest des Stamms tabu, die Breite nicht", () => {
    const schutz = stammSchutz([...kader("A"), ...kader("B")], [{ teamId: "A", playerId: "A-0" }]);
    expect(schutz.frei("A", "A-1")).toBe(false);
    expect(schutz.frei("A", "A-7")).toBe(true);
    expect(schutz.frei("B", "B-1")).toBe(true);
    schutz.merke("B", "B-2");
    expect(schutz.frei("B", "B-1")).toBe(false);
  });

  it("ein gefragter Ergaenzungsspieler sperrt nichts", () => {
    const schutz = stammSchutz(kader("A"), [{ teamId: "A", playerId: "A-7" }]);
    expect(schutz.frei("A", "A-0")).toBe(true);
  });
});
