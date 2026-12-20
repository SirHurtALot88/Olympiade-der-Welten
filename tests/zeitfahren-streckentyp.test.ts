/**
 * ZEITFAHREN-STRECKENTYP (14.12., lib/resolve/format-varianten.ts, arena-engine/61-11, docs/design/zeitfahren-streckentypen-14-12.md).
 *
 * Flach, Bergig, Kopfstein und Dirt sind Formate von `time-trial` (Ziehung je Spiel, Stempel `formatVarianten`). Der Kader-Umschlag
 * `formatByDisciplineId.zeitfahrenTyp` kommt nur in einem der vier Typen; Klassik bleibt byte-gleich. Rueckweg `OLY_ZEITFAHREN_TYP=alt`,
 * Notbremse `=aus-sofort`.
 */
import fs from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  FORMAT_VARIANTEN,
  stempleFormatVarianten,
  zeitfahrenTypUmschlag,
  zeitfahrenTypVarianteFuer,
} from "@/lib/resolve/format-varianten";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";

const IDS = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
function spielstand(seasonId: string) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: IDS },
    matchdayState: { matchdayId: IDS[0] },
    seasonState: {
      seasonId,
      matchdayResults: [],
      disciplineSchedule: IDS.map((matchdayId, i) => ({
        seasonId,
        matchdayId,
        matchdayIndex: i,
        discipline1: { disciplineId: "time-trial" },
        discipline2: { disciplineId: "fechten" },
      })),
    },
  } as never;
}
const SCHALTER = ["OLY_ZEITFAHREN_TYP", "NEXT_PUBLIC_OLY_ZEITFAHREN_TYP", "OLY_FORMAT_VARIANTEN", "NEXT_PUBLIC_OLY_FORMAT_VARIANTEN"] as const;
const vorher = Object.fromEntries(SCHALTER.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of SCHALTER) {
    if (vorher[k] === undefined) delete process.env[k];
    else process.env[k] = vorher[k];
  }
});
const lies = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("Zeitfahren-Streckentyp", () => {
  it("Registry: Klassik zuerst, dann Flach, Bergig, Kopfstein, Dirt; freigegeben", () => {
    const e = FORMAT_VARIANTEN["time-trial"]!;
    expect(e.formate.map((f) => f.id)).toEqual(["klassisch", "flach", "bergig", "kopfstein", "dirt"]);
    expect(e.standard).toBe("klassisch");
    expect(e.freigegeben).toBe(true);
  });

  it("alle fuenf Strecken kommen vor, der Umschlag nennt nur die vier neuen Typen", () => {
    const gesehen = new Set<string>();
    for (let s = 1; s <= 40; s += 1) {
      const g = stempleFormatVarianten(spielstand(`season-${s}`));
      for (const md of IDS) {
        const t = zeitfahrenTypVarianteFuer(g, md);
        const u = zeitfahrenTypUmschlag(g, md);
        gesehen.add(t ?? "klassisch");
        if (t) expect(u).toEqual({ zeitfahrenTyp: t });
        else expect(u).toEqual({});
      }
    }
    expect([...gesehen].sort()).toEqual(["bergig", "dirt", "flach", "klassisch", "kopfstein"]);
  });

  it("Bergig (20.12.): die drei Anstiege tragen echte Berghoehen (Anzeige), die Rechnung bleibt bei Art und Lage der Zonen", () => {
    const q = lies("arena-engine/61-11-zeitfahren-streckentyp.js");
    const bergig = q.slice(q.indexOf("bergig:Object.freeze"), q.indexOf("kopfstein:Object.freeze"));
    const steig = [...bergig.matchAll(/art:"steigung",h:(\d+)/g)].map((m) => Number(m[1]));
    expect(steig).toEqual([70, 70, 105]);   // >= 62 Punkte (5 m) = BERG im Profil, Bergwertung und Gipfel werden gesetzt
    expect(bergig).toContain('{von:0.05,bis:0.19,art:"steigung"');   // Lage der Zonen unveraendert (Wertung)
    expect(bergig).toContain("bergKosten:0.36,bergZehr:1.35");
  });

  it("deterministisch je Saison und Spieltag; Anzeige und Umschlag lesen dieselbe Quelle", () => {
    const g = stempleFormatVarianten(spielstand("season-5"));
    for (const md of IDS) {
      expect(zeitfahrenTypVarianteFuer(g, md)).toBe(zeitfahrenTypVarianteFuer(g, md));
      const t = zeitfahrenTypVarianteFuer(g, md);
      const a = formatAnzeigeFuer(g, "time-trial", md);
      expect(a?.formatId ?? "klassisch").toBe(t ?? "klassisch");
    }
  });

  it("Rueckweg OLY_ZEITFAHREN_TYP=alt: neue Saisons nur die Klassik-Strecke", () => {
    process.env.OLY_ZEITFAHREN_TYP = "alt";
    for (let s = 1; s <= 10; s += 1) {
      const g = stempleFormatVarianten(spielstand(`season-${s}`));
      for (const md of IDS) expect(zeitfahrenTypUmschlag(g, md)).toEqual({});
    }
  });

  it("Notbremse OLY_ZEITFAHREN_TYP=aus-sofort: auch schon gezogene Spiele zeigen die Klassik-Strecke", () => {
    const gezogen: string[] = [];
    const gs = Array.from({ length: 20 }, (_, i) => stempleFormatVarianten(spielstand(`season-${i + 1}`)));
    for (const g of gs) for (const md of IDS) gezogen.push(zeitfahrenTypVarianteFuer(g, md) ?? "klassisch");
    expect(gezogen.some((t) => t !== "klassisch")).toBe(true);
    process.env.OLY_ZEITFAHREN_TYP = "aus-sofort";
    for (const g of gs) for (const md of IDS) expect(zeitfahrenTypUmschlag(g, md)).toEqual({});
  });

  it("Bereitstellung: compose, Dockerfile, Workflow und .env.example kennen OLY_ZEITFAHREN_TYP", () => {
    expect(lies("deploy/hetzner/docker-compose.yml")).toContain("OLY_ZEITFAHREN_TYP: ${OLY_ZEITFAHREN_TYP:-}");
    expect(lies("deploy/hetzner/docker-compose.yml")).toContain("NEXT_PUBLIC_OLY_ZEITFAHREN_TYP:");
    expect(lies("Dockerfile")).toContain("ARG NEXT_PUBLIC_OLY_ZEITFAHREN_TYP");
    expect(lies(".github/workflows/oly-image.yml")).toContain("NEXT_PUBLIC_OLY_ZEITFAHREN_TYP=${{ vars.OLY_ZEITFAHREN_TYP }}");
    expect(lies("deploy/hetzner/.env.example")).toContain("OLY_ZEITFAHREN_TYP=");
  });
});
