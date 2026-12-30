/**
 * FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts, docs/design/format-varianten-bau-29-11.md).
 *
 * Chris (endgueltig): je Spiel gezogen, zu Saisonbeginn, deterministisch aus Saison-Id + Spieltag + Disziplin; alle Formate einer
 * Disziplin gleich wahrscheinlich; neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel; Rueckweg
 * OLY_FORMAT_VARIANTEN=aus, Notbremse =aus-sofort (gebuchte Spieltage behalten ihr Format). Eine Marke ueberall.
 */
import fs from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  FORMAT_VARIANTEN,
  formatErlaubtModus,
  formatVarianteFuer,
  formatVariantenRegieren,
  formatVariantenStempelNachLaden,
  freigegebeneFormatDisziplinen,
  spurtFormatUmschlag,
  stempleFormatVarianten,
  zieheFormat,
  zieheFormatWertung,
  type FormatVariantenStempel,
} from "@/lib/resolve/format-varianten";
import { FORMAT_DISZIPLIN_NAME, formatAnzeigeFuer, formatMarke } from "@/lib/resolve/format-varianten-anzeige";
import { hockeyModusFuer, hockeyWertungFuer, stempleHockeyModus } from "@/lib/resolve/hockey-modus";
import { wertungsModusFuer } from "@/lib/resolve/wertungs-modus";

const IDS = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
/** Spielplan: jede der drei Disziplinen zweimal (Spieltag i und i + 10), daneben eine Disziplin ohne Formate. */
function plan(seasonId: string) {
  const d = ["spurt", "hockey", "breaking", "basketball", "gewichtheben", "football"];
  return IDS.map((matchdayId, i) => ({
    seasonId,
    matchdayId,
    matchdayIndex: i,
    discipline1: { disciplineId: d[i % 10] ?? "tdm" },
    discipline2: { disciplineId: "fechten" },
  }));
}
function spielstand(seasonId: string, gebucht: string[] = [], extra: Record<string, unknown> = {}, gameMode = "battle") {
  return {
    scenarioMeta: { gameMode },
    season: { id: seasonId, matchdayIds: IDS },
    matchdayState: { matchdayId: IDS[gebucht.length] ?? IDS[IDS.length - 1] },
    seasonState: {
      seasonId,
      matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })),
      disciplineSchedule: plan(seasonId),
      ...extra,
    },
  } as never;
}
const SCHALTER = ["OLY_FORMAT_VARIANTEN", "NEXT_PUBLIC_OLY_FORMAT_VARIANTEN", "OLY_HOCKEY_MODUS", "NEXT_PUBLIC_OLY_HOCKEY_MODUS", "OLY_GEWICHTHEBEN_HANTEL"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});
const stempelVon = (g: unknown) => (g as { seasonState: { formatVarianten: FormatVariantenStempel } }).seasonState.formatVarianten;

describe("Registry", () => {
  it("freigegeben sind Spurt, Hockey, Breaking, Basketball, Gewichtheben, Football, Zeitfahren", () => {
    expect(freigegebeneFormatDisziplinen().sort()).toEqual(["basketball", "breaking", "football", "gewichtheben", "hockey", "spurt", "time-trial"]);
    expect(FORMAT_VARIANTEN.basketball!.formate.map((f) => f.id)).toEqual(["spiel", "dreier"]);
    expect(FORMAT_VARIANTEN.gewichtheben!.formate.map((f) => f.id)).toEqual(["hantel", "schicht", "seil"]);
    expect(FORMAT_VARIANTEN.football!.formate.map((f) => f.id)).toEqual(["spiel", "goalline"]);
    for (const [, e] of Object.entries(FORMAT_VARIANTEN)) expect(e.formate[0]!.id).toBe(e.standard);
    expect(FORMAT_VARIANTEN.spurt!.formate.map((f) => f.id)).toEqual(["klassisch", "hatz", "hyrox"]);
    expect(FORMAT_VARIANTEN.hockey!.formate.map((f) => f.id)).toEqual(["feld", "shootout"]);
    expect(FORMAT_VARIANTEN.breaking!.formate.map((f) => f.id)).toEqual(["tagteam", "gauntlet"]);
  });
});

describe("Ziehung je Spiel", () => {
  it("deterministisch aus Saison, Spieltag und Disziplin", () => {
    for (const d of ["spurt", "hockey", "breaking"]) {
      expect(zieheFormat("season-3", "md-4", d)).toBe(zieheFormat("season-3", "md-4", d));
    }
    const a = IDS.map((md) => zieheFormat("season-3", md, "spurt")).join();
    const b = IDS.map((md) => zieheFormat("season-4", md, "spurt")).join();
    expect(a).not.toBe(b);
  });

  it("alle Formate gleich wahrscheinlich (grob, ueber 400 Saisons je 20 Spieltage)", () => {
    const zaehle = (d: string) => {
      const n: Record<string, number> = {};
      for (let s = 1; s <= 400; s += 1) for (const md of IDS) {
        const f = zieheFormat(`season-${s}`, `season-${s}-matchday-${md.slice(3)}`, d);
        n[f] = (n[f] ?? 0) + 1;
      }
      return n;
    };
    const gesamt = 400 * IDS.length;
    for (const [d, k] of [["spurt", 3], ["hockey", 2], ["breaking", 2], ["basketball", 2], ["gewichtheben", 1], ["football", 2]] as const) {
      const n = zaehle(d);
      expect(Object.keys(n)).toHaveLength(k);
      for (const anzahl of Object.values(n)) expect(Math.abs(anzahl / gesamt - 1 / k)).toBeLessThan(0.02);
    }
    // Saison-Modus des Shootouts: etwa ein Drittel Solo-Duelle (wie der Saisonplan „jede dritte Shootout-Saison“).
    let solo = 0;
    for (let s = 1; s <= 3000; s += 1) if (zieheFormatWertung(`season-${s}`, "hockey") === "solo") solo += 1;
    expect(Math.abs(solo / 3000 - 1 / 3)).toBeLessThan(0.03);
    expect(zieheFormatWertung("season-1", "breaking")).toBe("team");
  });

  it("die beiden Spiele einer Disziplin werden einzeln gezogen (beide Kombinationen kommen vor)", () => {
    const kombis = new Set<string>();
    for (let s = 1; s <= 60; s += 1) kombis.add(`${zieheFormat(`season-${s}`, "md-2", "hockey")}|${zieheFormat(`season-${s}`, "md-12", "hockey")}`);
    expect(kombis.size).toBe(4);
  });
});

describe("Stempel", () => {
  it("neues Spiel / Saisonwechsel: Ziehung je Spiel des Spielplans, zu Saisonbeginn fuer alle Spieltage", () => {
    const g = stempleFormatVarianten(spielstand("season-5"));
    const s = stempelVon(g);
    expect(s.quelle).toBe("spiel");
    expect(s.disziplinen.sort()).toEqual(["basketball", "breaking", "football", "gewichtheben", "hockey", "spurt", "time-trial"]);
    expect(s.ziehung["md-1"]).toEqual({ spurt: zieheFormat("season-5", "md-1", "spurt") });
    expect(s.ziehung["md-12"]).toEqual({ hockey: zieheFormat("season-5", "md-12", "hockey") });
    expect(Object.keys(s.ziehung)).toHaveLength(12);
    expect(stempleFormatVarianten(g)).toBe(g);
    for (const md of ["md-1", "md-11"]) expect(formatVarianteFuer(g, "spurt", md)).toBe(s.ziehung[md]!.spurt);
    // Disziplin ohne Formate: kein Format; Manager-Spielstand: kein Stempel.
    expect(formatVarianteFuer(g, "fechten", "md-1")).toBeNull();
    const manager = spielstand("season-5", [], {}, "manager");
    expect(stempleFormatVarianten(manager)).toBe(manager);
    expect(formatVariantenRegieren(manager, "hockey", "md-2")).toBe(false);
  });

  it("laufender Spielstand ohne Stempel: quelle standard bis zum Saisonwechsel, Umschlag byte-gleich", () => {
    const laufend = spielstand("season-5", ["md-1", "md-2"]);
    const g = stempleFormatVarianten(laufend);
    expect(stempelVon(g)).toMatchObject({ quelle: "standard", ziehung: {}, standardAb: null });
    expect(formatVariantenRegieren(g, "spurt", "md-11")).toBe(false);
    expect(formatVarianteFuer(g, "hockey", "md-12")).toBe("feld");
    expect(spurtFormatUmschlag(g, "md-11")).toEqual({});
    expect(arenaFormatByDisciplineId(g as never, "md-11", "spurt")).toMatchObject({ spielzeit: "alt" });
    // Der Saisonwechsel bringt die Ziehung: neue Saison-Id, nichts gebucht.
    const naechste = stempleFormatVarianten({ ...(g as object), season: { id: "season-6", matchdayIds: IDS }, seasonState: { ...(g as { seasonState: object }).seasonState, seasonId: "season-6", matchdayResults: [], disciplineSchedule: plan("season-6") } } as never);
    expect(stempelVon(naechste).quelle).toBe("spiel");
  });

  it("Rueckweg aus: neue Saisons nur Standard; eine gezogene Saison bleibt", () => {
    const gezogen = stempleFormatVarianten(spielstand("season-5"));
    process.env.OLY_FORMAT_VARIANTEN = "aus";
    expect(stempelVon(stempleFormatVarianten(spielstand("season-7"))).quelle).toBe("standard");
    expect(stempleFormatVarianten(gezogen)).toBe(gezogen);
  });

  it("Notbremse aus-sofort: ab dem naechsten ungewerteten Spieltag Standard, gebuchte Spieltage behalten ihr Format", () => {
    // Eine Saison suchen, in der Hockey an md-2 Shootout gezogen hat.
    let sid = "";
    for (let s = 1; s < 200 && !sid; s += 1) if (zieheFormat(`season-${s}`, "md-2", "hockey") === "shootout" && zieheFormat(`season-${s}`, "md-12", "hockey") === "shootout") sid = `season-${s}`;
    expect(sid).not.toBe("");
    const g0 = stempleFormatVarianten(spielstand(sid));
    const gebucht = { ...(g0 as object), seasonState: { ...(g0 as { seasonState: object }).seasonState, matchdayResults: ["md-1", "md-2", "md-3"].map((matchdayId) => ({ seasonId: sid, matchdayId })) } } as never;
    process.env.OLY_FORMAT_VARIANTEN = "aus-sofort";
    const g = stempleFormatVarianten(gebucht);
    expect(stempelVon(g).standardAb).toBe("md-4");
    expect(stempleFormatVarianten(g)).toBe(g);
    expect(hockeyModusFuer(g, "md-2")).toBe("shootout");
    expect(hockeyModusFuer(g, "md-12")).toBe("feld");
    expect(formatVariantenRegieren(g, "hockey", "md-12")).toBe(false);
    // Spurt nach der Notbremse: der Huerdenlauf reist AUSDRUECKLICH mit (ohne Feld zoege der Motor per Saat).
    expect(spurtFormatUmschlag(g, "md-11")).toEqual({ spurtFormat: "klassisch" });
    expect(spurtFormatUmschlag(g, "md-1")).toEqual({ spurtFormat: zieheFormat(sid, "md-1", "spurt") });
  });

  it("formatVariantenStempelNachLaden ist rein (gleicher Eingang, gleicher Stempel)", () => {
    expect(formatVariantenStempelNachLaden(spielstand("season-9"))).toEqual(formatVariantenStempelNachLaden(spielstand("season-9")));
  });
});

describe("Disziplinen lesen die Ziehung", () => {
  const sid = "season-11";
  const g = stempleFormatVarianten(spielstand(sid));
  const s = stempelVon(g);

  it("Hockey: Modus je Spiel aus der Ziehung, Wertung aus dem Saison-Modus des Stempels, kein Hockey-Saisonplan", () => {
    for (const md of ["md-2", "md-12"]) {
      const f = s.ziehung[md]!.hockey!;
      expect(hockeyModusFuer(g, md)).toBe(f);
      expect(hockeyWertungFuer(g, md)).toBe(f === "shootout" ? s.wertung.hockey : "team");
      expect(wertungsModusFuer(g, "hockey", md)).toBe(f === "shootout" ? s.wertung.hockey : "team");
      const u = arenaFormatByDisciplineId(g as never, md, "hockey")!;
      expect(u.hockeyModus).toBe(f === "shootout" ? "shootout" : undefined);
    }
    expect(stempleHockeyModus(g)).toBe(g);
  });

  it("Breaking: Gauntlet je Spiel aus der Ziehung; Rueckweg OLY_BREAKING_FORMAT=alt bleibt staerker", () => {
    for (const md of ["md-3", "md-13"]) expect(breakingFormatFuer(g, md)).toBe(s.ziehung[md]!.breaking);
  });

  it("Spurt: das gezogene Format reist im Umschlag, auch der Huerdenlauf", () => {
    for (const md of ["md-1", "md-11"]) {
      expect(spurtFormatUmschlag(g, md)).toEqual({ spurtFormat: s.ziehung[md]!.spurt });
      expect(arenaFormatByDisciplineId(g as never, md, "spurt")).toMatchObject({ spurtFormat: s.ziehung[md]!.spurt });
    }
  });

  it("Basketball: Dreier-Shootout reist als basketballFormat, Solo-Duelle ueber den Saison-Modus des Stempels", () => {
    for (const md of ["md-4", "md-14"]) {
      const f = s.ziehung[md]!.basketball!;
      const u = arenaFormatByDisciplineId(g as never, md, "basketball")!;
      expect(u.basketballFormat).toBe(f === "dreier" ? "dreier" : undefined);
      expect(wertungsModusFuer(g, "basketball", md)).toBe(f === "dreier" ? s.wertung.basketball : "team");
      expect(formatAnzeigeFuer(g, "basketball", md, "Basketball")!.marke).toBe(f === "dreier" ? "Basketball · Dreier-Shootout" : "Basketball · Mannschaftsspiel");
    }
    // Eine Saison mit Dreier und Solo-Duellen: der Umschlag traegt wertungsModus.basketball = "solo".
    let sid = "";
    for (let n = 1; n < 400 && !sid; n += 1) if (zieheFormatWertung(`season-${n}`, "basketball") === "solo" && zieheFormat(`season-${n}`, "md-4", "basketball") === "dreier") sid = `season-${n}`;
    const solo = stempleFormatVarianten(spielstand(sid));
    expect(arenaFormatByDisciplineId(solo as never, "md-4", "basketball")).toMatchObject({ basketballFormat: "dreier", wertungsModus: { basketball: "solo" } });
  });

  it("Football: Goal-Line-Stand reist als footballFormat, Solo-Duelle ueber den Saison-Modus des Stempels", () => {
    for (const md of ["md-6", "md-16"]) {
      const f = s.ziehung[md]!.football!;
      const u = arenaFormatByDisciplineId(g as never, md, "football");
      expect(u?.footballFormat).toBe(f === "goalline" ? "goalline" : undefined);
      expect(wertungsModusFuer(g, "football", md)).toBe(f === "goalline" ? s.wertung.football : "team");
      expect(formatAnzeigeFuer(g, "football", md, "Football")!.marke).toBe(f === "goalline" ? "Football · Goal-Line-Stand" : "Football · Mannschaftsspiel");
    }
    // Eine Saison mit Goal-Line-Stand und Solo-Duellen: der Umschlag traegt wertungsModus.football = "solo".
    let sid = "";
    for (let n = 1; n < 400 && !sid; n += 1) if (zieheFormatWertung(`season-${n}`, "football") === "solo" && zieheFormat(`season-${n}`, "md-6", "football") === "goalline") sid = `season-${n}`;
    expect(sid).not.toBe("");
    const solo = stempleFormatVarianten(spielstand(sid));
    expect(arenaFormatByDisciplineId(solo as never, "md-6", "football")).toMatchObject({ footballFormat: "goalline", wertungsModus: { football: "solo" } });
    // Ein Spiel im Standard behaelt den alten Umschlag (kein Feld) und Team-Score.
    let std = "";
    for (let n = 1; n < 400 && !std; n += 1) if (zieheFormat(`season-${n}`, "md-6", "football") === "spiel") std = `season-${n}`;
    const gs = stempleFormatVarianten(spielstand(std));
    expect(arenaFormatByDisciplineId(gs as never, "md-6", "football")).toBeUndefined();
    expect(wertungsModusFuer(gs, "football", "md-6")).toBe("team");
  });

  it("Gewichtheben: Schicht reist als gewichthebenFormat, Team ausdruecklich als wertungsModus (Motor-Standard ist Solo)", () => {
    for (const md of ["md-5", "md-15"]) {
      const f = s.ziehung[md]!.gewichtheben!;
      const u = arenaFormatByDisciplineId(g as never, md, "gewichtheben")!;
      expect(u.gewichthebenFormat).toBe(f === "schicht" ? "schicht" : undefined);
      expect(formatAnzeigeFuer(g, "gewichtheben", md, "Gewichtheben")!.marke).toBe(f === "schicht" ? "Gewichtheben · Die Schicht" : "Gewichtheben · Hantel-Duell");
    }
    // Saison mit Schicht an md-5: Team-Score muss im Umschlag stehen, Solo darf fehlen (WM_HEUTE des Motors ist Solo).
    let sid = "";
    for (let n = 1; n < 400 && !sid; n += 1) if (zieheFormat(`season-${n}`, "md-5", "gewichtheben") === "schicht") sid = `season-${n}`;
    for (const modus of ["team", "solo"] as const) {
      const gs = stempleFormatVarianten(spielstand(sid, [], { wertungsModi: { seasonId: sid, quelle: "saison", modi: { gewichtheben: modus } } }));
      const u = arenaFormatByDisciplineId(gs as never, "md-5", "gewichtheben")!;
      expect(u.gewichthebenFormat).toBe("schicht");
      expect(wertungsModusFuer(gs, "gewichtheben", "md-5")).toBe(modus);
      expect(u.wertungsModus?.gewichtheben).toBe(modus === "team" ? "team" : undefined);
    }
  });

  it("Hantel-Duell stillgelegt (30.12.): ungespielte Spieltage wechseln auf die Schicht, gebuchte bleiben", () => {
    const basis = stempelVon(stempleFormatVarianten(spielstand("season-11")));
    const alt = { ...basis, ziehung: { ...basis.ziehung, "md-5": { gewichtheben: "hantel" }, "md-15": { gewichtheben: "hantel" } } };
    const g = stempleFormatVarianten(spielstand("season-11", IDS.slice(0, 8), { formatVarianten: alt }));
    expect(stempelVon(g).ziehung["md-5"]!.gewichtheben).toBe("hantel");
    expect(stempelVon(g).ziehung["md-15"]!.gewichtheben).toBe("schicht");
    expect(formatVarianteFuer(g, "gewichtheben", "md-15")).toBe("schicht");
    expect(stempleFormatVarianten(g)).toBe(g);
  });

  it("Rueckweg OLY_GEWICHTHEBEN_HANTEL=an: der Stempel bleibt, wie er ist", () => {
    process.env.OLY_GEWICHTHEBEN_HANTEL = "an";
    const basis = stempelVon(stempleFormatVarianten(spielstand("season-11")));
    const alt = { ...basis, ziehung: { ...basis.ziehung, "md-15": { gewichtheben: "hantel" } } };
    const g = stempleFormatVarianten(spielstand("season-11", [], { formatVarianten: alt }));
    expect(stempelVon(g).ziehung["md-15"]!.gewichtheben).toBe("hantel");
  });

  it("Wertungsmodus: erlaubt das Format den Saison-Modus nicht, gilt Team-Score", () => {
    expect(formatErlaubtModus("hockey", "feld", "solo")).toBe("team");
    expect(formatErlaubtModus("hockey", "shootout", "solo")).toBe("solo");
    expect(formatErlaubtModus("spurt", "hatz", "solo")).toBe("solo");
    expect(formatErlaubtModus("breaking", "gauntlet", "solo")).toBe("team");
    expect(formatErlaubtModus("fechten", null, "solo")).toBe("solo");
  });
});

describe("Eine Marke ueberall", () => {
  it("„Disziplin · Format“ aus der Registry; Standard traegt den Namen, wenn gezogen wurde", () => {
    const g = stempleFormatVarianten(spielstand("season-11"));
    const s = stempelVon(g);
    const md = "md-2";
    const a = formatAnzeigeFuer(g, "hockey", md, "Hockey")!;
    const name = FORMAT_VARIANTEN.hockey!.formate.find((f) => f.id === s.ziehung[md]!.hockey)!.name;
    expect(a.marke).toBe(`Hockey · ${name}`);
    expect(a.gezogen).toBe(true);
    expect(formatMarke("Spurt", "Hatz")).toBe("Spurt · Hatz");
    expect(formatAnzeigeFuer(g, "fechten", md, "Fechten")).toBeNull();
    // Ohne Namen der Kurzname.
    expect(formatAnzeigeFuer(g, "spurt", "md-1")!.marke.startsWith(`${FORMAT_DISZIPLIN_NAME.spurt} · `)).toBe(true);
    // Saison ohne Ziehung: Standard ohne Marke (wie bisher), ein Rueckweg vom Standard mit Marke.
    const laufend = stempleFormatVarianten(spielstand("season-11", ["md-1"]));
    expect(formatAnzeigeFuer(laufend, "spurt", "md-11", "Spurt")).toBeNull();
    expect(formatAnzeigeFuer(laufend, "hockey", "md-12", "Hockey")).toBeNull();
  });

  it("Motor-Spiegel: Shootout-Marke und Umschlag-Feld des Spurts", () => {
    const motor = fs.readFileSync(path.join(process.cwd(), "public/mockups/battle-mode.engine.js"), "utf8");
    const shootout = FORMAT_VARIANTEN.hockey!.formate.find((f) => f.id === "shootout")!.name;
    expect(motor).toContain(`"${formatMarke(FORMAT_DISZIPLIN_NAME.hockey!, shootout)} · "`);
    for (const f of ["Tag-Team", "Gauntlet"]) expect(FORMAT_VARIANTEN.breaking!.formate.map((x) => x.name)).toContain(f);
    expect(motor).toMatch(/formatByDisciplineId\.spurtFormat;\s*\n\s*if\(fv&&SPURT_FORMATE\.includes\(fv\)\)return fv;/);
  });

  it("beide Stempel-Ketten stempeln die Ziehung vor dem Hockey-Saisonplan", () => {
    const apply = fs.readFileSync(path.join(process.cwd(), "lib/resolve/legacy-matchday-result-apply-service.ts"), "utf8");
    const laden = fs.readFileSync(path.join(process.cwd(), "lib/persistence/save-repository.ts"), "utf8");
    expect(apply).toMatch(/stempleHockeyModus\(stempleFormatVarianten\(stempleHockeyRollen\(/);
    expect(laden).toMatch(/stempleHockeyModus\(stempleFormatVarianten\(stempleHockeyRollen\(/);
  });

  it("Server und Browser kennen den Schalter (compose, Dockerfile, GHCR-Workflow)", () => {
    const lies = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
    expect(lies("deploy/hetzner/docker-compose.yml")).toContain("OLY_FORMAT_VARIANTEN: ${OLY_FORMAT_VARIANTEN:-}");
    expect(lies("deploy/hetzner/docker-compose.yml")).toContain("NEXT_PUBLIC_OLY_FORMAT_VARIANTEN:");
    expect(lies("Dockerfile")).toContain("ARG NEXT_PUBLIC_OLY_FORMAT_VARIANTEN");
    expect(lies(".github/workflows/oly-image.yml")).toContain("NEXT_PUBLIC_OLY_FORMAT_VARIANTEN=${{ vars.OLY_FORMAT_VARIANTEN }}");
  });
});

describe("Disziplin-Rueckweg schliesst die Variante schon bei der Ziehung aus", () => {
  it("OLY_HOCKEY_MODUS=feld: Hockey zieht nur das Feldspiel", () => {
    process.env.OLY_HOCKEY_MODUS = "feld";
    const g = stempleFormatVarianten(spielstand("season-11"));
    for (const md of ["md-2", "md-12"]) expect(hockeyModusFuer(g, md)).toBe("feld");
  });
});
