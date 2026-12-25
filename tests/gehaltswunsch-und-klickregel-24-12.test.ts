import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { profilMarken } from "@/app/foundation/scouting-plan/profil-marken";
import { wunschAus, type GeldLage } from "@/lib/finance/liga-geld";

const lage = (teil: Partial<GeldLage>) => ({ empfohlen: 45, gehalt: 0, einnahmen: 60, line1: 50, ...teil }) as GeldLage;

describe("Gehaltstopf im Startdraft: Wunsch des Vorstands (Chris, 24.12.)", () => {
  it("unter dem Wunsch: frei, keine Warnung", () => {
    expect(wunschAus(lage({ gehalt: 40 }))).toMatchObject({ wunsch: 45, frei: 5, ueber: 0, warnung: null });
  });

  it("die Warnung nennt nur, was wirklich folgt, und nie eine Sperre", () => {
    expect(wunschAus(lage({ gehalt: 47 })).warnung).toBe("Achtung: 2,0 C über dem Wunsch des Vorstands. Gesperrt ist das nicht.");
    expect(wunschAus(lage({ gehalt: 55 })).warnung).toContain("1. Apron-Linie");
    expect(wunschAus(lage({ gehalt: 70 })).warnung).toContain("trägt sich voraussichtlich nicht");
  });
});

describe("Scout-Mappe: Suchkriterien je Profil", () => {
  it("nur die gesetzten Kriterien", () => {
    expect(profilMarken({ fitAb: 0, art: ["talent"], alter: ["u21", "21-23"], gehaltBis: 3 }, [])).toEqual(["Hohes Potenzial", "U21", "21–23", "Gehalt bis 3 C"]);
    expect(profilMarken({ fitAb: 0 }, [])).toEqual(["alle Spieler, ohne Einschränkung"]);
  });
});

describe("Zeile wählt aus, nur der Name öffnet das Profil (Chris, 24.12.)", () => {
  const quelle = (p: string) => readFileSync(p, "utf8");

  it("Draft-Brett und Scout-Mappe öffnen kein Profil aus der Zeile", () => {
    const draft = quelle("app/foundation/draft-modern/DraftLive.tsx");
    expect(draft).not.toMatch(/className=\{`mz[^\n]*onClick=\{[^\n]*k\.profil\(/);
    expect(quelle("app/foundation/draft-modern/LigaDraftSeite.tsx")).toContain("klick: (id) => setWahl(id),");
    const mappe = quelle("app/foundation/scouting-plan/MappeAnsicht.tsx");
    expect(mappe).toContain("<NoteHover s={s} />");
    expect(mappe).not.toContain('<img src={spielerBild(s)} alt="" loading="lazy" className="sp-link"');
  });
});
