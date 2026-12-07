/**
 * AUSRUESTUNGS-REGEL JE SPIELTAG (22.11., lib/ausruestung/ausruestung-regel.ts). Dasselbe Muster wie tests/breaking-format.test.ts.
 *
 * Gebuchte Spieltage behalten ihre Stufe, der Schalter OLY_AUSRUESTUNG wirkt ab dem naechsten gewerteten Spieltag, die Notbremse
 * sofort, die Lade-Migration ist rein und idempotent, der Manager-Modus bekommt keine Ausruestung.
 */
import { describe, expect, it } from "vitest";

import {
  ausruestungBesitzAktiv,
  ausruestungNotbremse,
  ausruestungRegelFuer,
  ausruestungRegelFuerNeueSaison,
  ausruestungRegelStempelNachLaden,
  ausruestungSchalter,
  regelAusSchalter,
  stempleAusruestungRegel,
} from "@/lib/ausruestung/ausruestung-regel";

const IDS = ["md-1", "md-2", "md-3", "md-4"];

function spielstand(gebucht: string[], ausruestungRegel?: unknown, gameMode = "battle") {
  return {
    scenarioMeta: { gameMode },
    season: { id: "s1", matchdayIds: IDS },
    seasonState: {
      seasonId: "s1",
      matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "s1", matchdayId })),
      ...(ausruestungRegel !== undefined ? { ausruestungRegel } : {}),
    },
  } as never;
}

const AN = regelAusSchalter("attribute");
const BESITZ = regelAusSchalter("besitz");
const AUS = regelAusSchalter("aus");
/** Was ohne gesetzten Schalter gestempelt wird (bis Schritt 2: Besitz ohne Wirkung). */
const VORGABE = regelAusSchalter(ausruestungSchalter({}), {});

describe("Ausruestungs-Regel: Schalter", () => {
  it("Vorgabe ist attribute (seit Schritt 2 mit den Seiten, 06.12.); besitz ist der Rueckweg ohne Wirkung; aus/0/false/off schalten ab", () => {
    expect(ausruestungSchalter({})).toBe("attribute");
    expect(ausruestungSchalter({ OLY_AUSRUESTUNG: "besitz" })).toBe("besitz");
    for (const w of ["aus", "0", "false", "OFF", "nein", "aus-sofort"]) expect(ausruestungSchalter({ OLY_AUSRUESTUNG: w }), w).toBe("aus");
    for (const w of ["attribute", "schmiede", "effekte"]) {
      expect(ausruestungSchalter({ OLY_AUSRUESTUNG: w }), w).toBe(w);
      expect(regelAusSchalter(ausruestungSchalter({ OLY_AUSRUESTUNG: w }), {})).toEqual({ besitz: true, wirkung: "attribute", schmiede: 0, effekte: "aus", deckel: 8, regler: 0.35 });
    }
    expect(BESITZ).toEqual({ besitz: true, wirkung: "keine", schmiede: 0, effekte: "aus", deckel: 8, regler: 0.35 });
    expect(AUS).toEqual({ besitz: false, wirkung: "keine", schmiede: 0, effekte: "aus", deckel: 8, regler: 0.35 });
  });

  it("Deckel und Regler aus der Umgebung (nur gueltige Zahlen), sonst Vorgabe 8 und 1,0", () => {
    expect(regelAusSchalter("attribute", { OLY_AUSRUESTUNG_DECKEL: "6", OLY_AUSRUESTUNG_REGLER: "0,5" })).toMatchObject({ deckel: 6, regler: 0.5 });
    expect(regelAusSchalter("attribute", { OLY_AUSRUESTUNG_DECKEL: "abc", OLY_AUSRUESTUNG_REGLER: "99" })).toMatchObject({ deckel: 8, regler: 0.35 });
  });

  it("Notbremse nur bei aus-sofort", () => {
    expect(ausruestungNotbremse({ OLY_AUSRUESTUNG: "aus-sofort" })).toBe(true);
    expect(ausruestungNotbremse({ OLY_AUSRUESTUNG: "aus" })).toBe(false);
    expect(ausruestungNotbremse({})).toBe(false);
  });
});

describe("Ausruestungs-Regel: Stempel beim Laden", () => {
  it("neue Saison: ganze Saison Besitz", () => {
    const g = stempleAusruestungRegel(spielstand([])) as unknown as { seasonState: { ausruestungRegel: unknown } };
    expect(g.seasonState.ausruestungRegel).toEqual({ seasonId: "s1", wechsel: [{ ab: null, ...VORGABE }] });
    for (const id of IDS) expect(ausruestungRegelFuer(g as never, id, {})).toEqual(VORGABE);
  });

  it("laufende Saison ohne Stempel: gewertete Spieltage bleiben aus, ab dem naechsten Besitz", () => {
    const g = stempleAusruestungRegel(spielstand(["md-1", "md-2"]));
    expect((g as unknown as { seasonState: { ausruestungRegel: unknown } }).seasonState.ausruestungRegel).toEqual({
      seasonId: "s1",
      wechsel: [{ ab: null, ...AUS }, { ab: "md-3", ...VORGABE }],
    });
    expect(ausruestungRegelFuer(g as never, "md-1", {})).toEqual(AUS);
    expect(ausruestungRegelFuer(g as never, "md-2", {})).toEqual(AUS);
    expect(ausruestungRegelFuer(g as never, "md-3", {})).toEqual(VORGABE);
    expect(ausruestungRegelFuer(g as never, "md-4", {})).toEqual(VORGABE);
  });

  it("der Schalter 'aus' wirkt ab dem naechsten gewerteten Spieltag; gebuchte Spieltage behalten ihre Stufe", () => {
    const stempel = { seasonId: "s1", wechsel: [{ ab: null, ...AN }] };
    const g = ausruestungRegelStempelNachLaden(spielstand(["md-1", "md-2"], stempel), "aus");
    expect(g).toEqual({ seasonId: "s1", wechsel: [{ ab: null, ...AN }, { ab: "md-3", ...AUS }] });
    const gs = spielstand(["md-1", "md-2"], g);
    expect(ausruestungRegelFuer(gs, "md-2", {})).toEqual(AN);
    expect(ausruestungRegelFuer(gs, "md-3", {})).toEqual(AUS);
  });

  it("ohne gewerteten Spieltag wird der letzte Wechsel ersetzt statt gestapelt", () => {
    const stempel = { seasonId: "s1", wechsel: [{ ab: null, ...AN }] };
    expect(ausruestungRegelStempelNachLaden(spielstand([], stempel), "aus")).toEqual({ seasonId: "s1", wechsel: [{ ab: null, ...AUS }] });
  });

  it("rein und idempotent: ein zweiter Lauf liefert dasselbe Objekt", () => {
    const einmal = stempleAusruestungRegel(spielstand(["md-1"]));
    expect(stempleAusruestungRegel(einmal)).toBe(einmal);
  });

  it("ein Stempel einer anderen Saison zaehlt nicht; die neue Saison bekommt ihren eigenen", () => {
    const alt = { seasonId: "s0", wechsel: [{ ab: null, ...AUS }] };
    const g = stempleAusruestungRegel(spielstand([], alt)) as unknown as { seasonState: { ausruestungRegel: { seasonId: string } } };
    expect(g.seasonState.ausruestungRegel.seasonId).toBe("s1");
    expect(ausruestungRegelFuerNeueSaison({ scenarioMeta: { gameMode: "battle" } }, "s2")).toEqual({ seasonId: "s2", wechsel: [{ ab: null, ...VORGABE }] });
  });

  it("Manager-Modus: kein Stempel, immer aus", () => {
    const m = spielstand([], undefined, "manager");
    expect(stempleAusruestungRegel(m)).toBe(m);
    expect(ausruestungRegelFuer(m, "md-1", {})).toEqual(AUS);
    expect(ausruestungRegelFuerNeueSaison({ scenarioMeta: { gameMode: "manager" } }, "s2")).toBeNull();
  });

  it("Notbremse: aus fuer jeden Spieltag, auch mit Stempel", () => {
    const g = stempleAusruestungRegel(spielstand([]));
    expect(ausruestungRegelFuer(g, "md-1", { OLY_AUSRUESTUNG: "aus-sofort" })).toEqual(AUS);
    expect(ausruestungBesitzAktiv(g, {})).toBe(true);
    expect(ausruestungBesitzAktiv(g, { OLY_AUSRUESTUNG: "aus-sofort" })).toBe(false);
  });
});

describe("Ausruestungs-Regel: Regler 0,35 (Chris 07.12., Messung #1987)", () => {
  it("neuer Standard 0,35; ein laufender Stempel mit Regler 1,0 bekommt ab dem naechsten offenen Spieltag einen Wechsel, gebuchte behalten 1,0", () => {
    expect(regelAusSchalter("attribute", {}).regler).toBe(0.35);
    const alt = { seasonId: "s1", wechsel: [{ ab: null, ...regelAusSchalter("attribute", { OLY_AUSRUESTUNG_REGLER: "1" }) }] };
    const neu = ausruestungRegelStempelNachLaden(spielstand(["md-1"], alt), "attribute", {});
    const gs = spielstand(["md-1"], neu);
    expect(ausruestungRegelFuer(gs, "md-1", {}).regler).toBe(1);
    expect(ausruestungRegelFuer(gs, "md-2", {}).regler).toBe(0.35);
  });
  it("Wechsel ohne Regler-Feld (vor 07.12.) gelten mit 1,0, nicht mit dem neuen Standard", () => {
    const { regler: _r, ...ohneRegler } = regelAusSchalter("attribute", {});
    const stempel = { seasonId: "s1", wechsel: [{ ab: null, ...ohneRegler }] };
    expect(ausruestungRegelFuer(spielstand(["md-1"], stempel), "md-1", {}).regler).toBe(1);
  });
});
