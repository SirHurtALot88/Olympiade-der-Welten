import { describe, expect, it } from "vitest";

import { folgeVorab } from "@/app/foundation/gespraech/gespraech-modell";
import type { Player } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag, EreignisOption } from "@/lib/ereignisse/typen";

const spieler = { id: "p1", name: "Testspieler", traitsPositive: [], traitsNegative: [] } as unknown as Player;
const brief = { id: "b1", beschwerde: { grund: "gehalt", vergleichId: "p2", stark: false } } as unknown as EreignisEintrag;
const option = (id: string, folgen: EreignisOption["folgen"] = []): EreignisOption => ({ id, label: id, detail: "", folgen });

describe("Das Gespräch, Folgen vor der Wahl", () => {
  it("nennt beim Gehalt den Mehrpreis, aber keine Moralzahl", () => {
    const folge = folgeVorab(spieler, brief, option("gehalt", [{ art: "gehalt", spielerId: "p1", wer: "Testspieler", alt: 3, neu: 4, satz: "" }]));
    expect(folge.ton).toBe("gut");
    expect(folge.satz).toContain("1 C");
    expect(`${folge.kopf} ${folge.satz}`).not.toMatch(/Moral|[+−]\d/);
  });

  it("warnt bei einem Versprechen vor dem Wortbruch", () => {
    const folge = folgeVorab(spieler, brief, option("einsaetze", [{ art: "versprechen", spielerId: "p1", wer: "Testspieler", versprechen: "einsaetze", satz: "" }]));
    expect(folge).toMatchObject({ ton: "warte", satz: "Brichst du das Wort, will er weg." });
  });
});
