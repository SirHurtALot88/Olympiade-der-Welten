import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleVerletzungsMoment,
  stempleVerletzungsMomentNeuesSpiel,
  verletzungsMomentAktivFuer,
  verletzungsMomentFuer,
  verletzungsMomentSchalter,
} from "@/lib/resolve/verletzungs-moment";

const ENV = ["OLY_VERLETZUNG_MOMENT", "NEXT_PUBLIC_OLY_VERLETZUNG_MOMENT", "OLY_VERLETZUNG_FOLGEN", "NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(extra: Record<string, unknown> = {}, gewertet: string[] = [], gameMode = "battle") {
  return {
    scenarioMeta: { gameMode },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      verletzungsFolgen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ...extra,
    },
  } as never;
}

describe("verletzungs-moment: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(verletzungsMomentSchalter()).toBe("neu");
    process.env.OLY_VERLETZUNG_MOMENT = "alt";
    expect(verletzungsMomentSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, Regel aktiv, idempotent", () => {
    const gs = stempleVerletzungsMomentNeuesSpiel(spielstand());
    expect(gs.seasonState.verletzungsMoment).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerletzungsMoment(gs)).toEqual(gs);
    expect(verletzungsMomentAktivFuer(gs, "md-1")).toBe(true);
  });

  it("laufender Spielstand ohne Stempel bleibt alt, auch beim Laden", () => {
    const gs = stempleVerletzungsMoment(spielstand({}, ["md-1"]));
    expect(verletzungsMomentFuer(gs, "md-2")).toBe("alt");
    expect(verletzungsMomentAktivFuer(gs, "md-2")).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVerletzungsMomentNeuesSpiel(spielstand());
    process.env.OLY_VERLETZUNG_MOMENT = "alt";
    const mitRueckweg = stempleVerletzungsMoment({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verletzungsMomentFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verletzungsMomentFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse, ohne Verletzungsfolgen und ausserhalb der Arena: kein Moment", () => {
    const gs = stempleVerletzungsMomentNeuesSpiel(spielstand());
    process.env.OLY_VERLETZUNG_MOMENT = "alt-sofort";
    expect(verletzungsMomentAktivFuer(gs, "md-1")).toBe(false);
    delete process.env.OLY_VERLETZUNG_MOMENT;
    expect(verletzungsMomentAktivFuer({ ...gs, seasonState: { ...gs.seasonState, verletzungsFolgen: null } } as never, "md-1")).toBe(false);
    expect(verletzungsMomentAktivFuer({ ...gs, scenarioMeta: { gameMode: "manager" } } as never, "md-1")).toBe(false);
  });
});
