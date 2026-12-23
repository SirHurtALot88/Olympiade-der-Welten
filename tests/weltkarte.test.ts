import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { FOUNDATION_NAV_GROUPS } from "@/lib/foundation/foundation-nav-config";
import { normalizeFoundationViewParam } from "@/lib/foundation/foundation-view-routing";
import {
  EINTRAEGE,
  GEBIETE,
  KARTE_BREITE,
  KARTE_HOEHE,
  KARTENGRUND,
  ORTE,
  ORT_TYPEN,
  kartenTreffer,
  spielerNachName,
  voelkerZahlen,
} from "@/lib/welt/weltkarte";

describe("Weltkarte: Datendatei", () => {
  it("hat eindeutige Kennungen und Lagen innerhalb der Karte", () => {
    expect(new Set(EINTRAEGE.map((e) => e.id)).size).toBe(EINTRAEGE.length);
    for (const e of EINTRAEGE) {
      expect(e.x, e.name).toBeGreaterThan(0);
      expect(e.x, e.name).toBeLessThan(KARTE_BREITE);
      expect(e.y, e.name).toBeGreaterThan(0);
      expect(e.y, e.name).toBeLessThan(KARTE_HOEHE);
    }
  });

  it("legt jeden Ort in ein vorhandenes Gebiet und kennt sein Zeichen", () => {
    const gebiete = new Set(GEBIETE.map((g) => g.name));
    for (const o of ORTE) {
      if (o.typ !== "traum") expect(gebiete.has(o.gebiet), `${o.name} → ${o.gebiet}`).toBe(true);
      expect(Object.keys(ORT_TYPEN), o.name).toContain(o.typ);
      if (o.bild) expect(existsSync(path.join(process.cwd(), "public", o.bild)), o.bild).toBe(true);
    }
  });

  it("bringt den Kartengrund als Datei mit", () => {
    expect(existsSync(path.join(process.cwd(), "public", KARTENGRUND))).toBe(true);
  });
});

describe("Weltkarte: Filter und Namen", () => {
  it("dunkelt bei „Alles“ nichts ab, ein Volk geht vor dem Filter", () => {
    expect(kartenTreffer("alle", null)).toBeNull();
    expect([...kartenTreffer("hof", null)!].length).toBe(ORTE.filter((o) => o.typ === "hof").length);
    const orks = kartenTreffer("hof", "Orc")!;
    expect([...orks].length).toBe(EINTRAEGE.filter((e) => e.volk.includes("Orc")).length);
  });

  it("zählt die Völker aus dem Spielstand und findet Figuren über den Namen", () => {
    expect(voelkerZahlen([{ race: "Orc" }, { race: "Elf" }, { race: "Orc" }, { race: null }])).toEqual([
      { volk: "Orc", zahl: 2 },
      { volk: "Elf", zahl: 1 },
    ]);
    expect(spielerNachName([{ id: "p1", name: "King Calen" }]).get("king calen")).toBe("p1");
  });
});

describe("Weltkarte: Navigation", () => {
  it("steht im Menü und ist über ihre Adresse erreichbar", () => {
    expect(FOUNDATION_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id))).toContain("weltkarte");
    expect(normalizeFoundationViewParam("weltkarte")).toBe("weltkarte");
    expect(normalizeFoundationViewParam("karte")).toBe("weltkarte");
  });
});
