import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eingriffeRegelFuer, eingriffeUmschlag, stempleEingriffeRegel, stempleEingriffeRegelNeuesSpiel } from "@/lib/resolve/eingriffe-regel";
import { zurufAnhaengen, zurufeSignatur, zurufeUmschlag } from "@/lib/resolve/eingriffe-zurufe";

const ENV = ["OLY_EINGRIFFE", "NEXT_PUBLIC_OLY_EINGRIFFE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}
const ruf = (t: number, extra: object = {}) => ({ e: 1, t, art: "zuruf", befehl: "angriff", n: "A", ...extra });
const ziel = { matchdayId: "md-1", disziplin: "time-trial" };

describe("eingriffe-regel: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("neues Spiel bekommt die Regel, Umschlag nur fuer Zeitfahren und alle", () => {
    const gs = stempleEingriffeRegelNeuesSpiel(spielstand());
    expect(eingriffeRegelFuer(gs, "md-1")).toBe("neu");
    for (const d of ["time-trial", "alle"]) expect(eingriffeUmschlag(gs, d, "md-1")).toEqual({ eingriffe: "neu", zurufWirkung: "neu" });
    expect(eingriffeUmschlag(gs, "hockey", "md-1")).toEqual({});
  });

  it("laufender Spielstand bleibt alt, auch nach dem Laden, und nimmt keine Rufe an", () => {
    const gs = stempleEingriffeRegel(spielstand(["md-1"]));
    expect(eingriffeRegelFuer(gs, "md-2")).toBe("alt");
    expect(zurufAnhaengen(gs, { ...ziel, teamId: "T1", ruf: ruf(5) })).toEqual({ ok: false, grund: "regel_aus" });
  });

  it("Rueckweg wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; Notbremse sofort", () => {
    const gs = stempleEingriffeRegelNeuesSpiel(spielstand());
    process.env.OLY_EINGRIFFE = "alt";
    const zurueck = stempleEingriffeRegel({ ...(gs as object), seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(eingriffeRegelFuer(zurueck, "md-1")).toBe("neu");
    expect(eingriffeRegelFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_EINGRIFFE = "alt-sofort";
    expect(eingriffeRegelFuer(gs, "md-1")).toBe("alt");
  });

  it("Rufe: je Team getrennt, Heim = Seite 0, nur vorwaerts, nach dem Ansehen keiner mehr", () => {
    let gs = stempleEingriffeRegelNeuesSpiel(spielstand());
    expect(zurufeUmschlag(gs, "time-trial", "md-1", "T1", "T2")).toEqual({});
    expect(zurufeSignatur(gs, "md-1")).toBeNull();
    const an = (teamId: string, inhalt: { ruf?: unknown; fertig?: boolean }) => {
      const r = zurufAnhaengen(gs, { ...ziel, teamId, ...inhalt });
      if (r.ok) gs = r.gameState as typeof gs;
      return r.ok ? "ok" : r.grund;
    };
    expect(an("T2", { ruf: ruf(20) })).toBe("ok");
    expect(an("T1", { ruf: ruf(10) })).toBe("ok");
    expect(an("T1", { ruf: ruf(9) })).toBe("zu_spaet");
    expect(an("T1", { ruf: { art: "zuruf" } })).toBe("ungueltig");
    expect(zurufeUmschlag(gs, "time-trial", "md-1", "T1", "T2").zurufeByDisciplineId!["time-trial"]!.map((r) => [r.seite, r.t])).toEqual([[0, 10], [1, 20]]);
    const vorher = zurufeSignatur(gs, "md-1");
    expect(an("T1", { fertig: true })).toBe("ok");
    expect(zurufeSignatur(gs, "md-1")).toBe(vorher);
    expect(an("T1", { ruf: ruf(99) })).toBe("schon_gesehen");
    expect(an("T2", { ruf: ruf(99) })).toBe("ok");
    expect(zurufAnhaengen(gs, { ...ziel, disziplin: "hockey", teamId: "T1", ruf: ruf(1) })).toEqual({ ok: false, grund: "disziplin" });
  });
});
