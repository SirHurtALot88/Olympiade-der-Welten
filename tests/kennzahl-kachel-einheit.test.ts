/**
 * WÄCHTER (Chris 22.12.): ein offizielles Layout für die Kennzahl-Kacheln oben und ihre Hover-Karten. Wer eine eigene Kachel baut,
 * macht diesen Test rot: die Zeile gehört in `components/foundation/broadcast/Kennzahl.tsx`.
 */
import { promises as fs } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cashGuvAusModell } from "@/lib/foundation/kopf-cash-guv";
import type { FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import type { KontoauszugZeile } from "@/lib/finance/kontoauszug";
import { kaderstaerkeKarte } from "@/lib/foundation/kennzahl-karte";

const wurzel = process.cwd();
const BAUSTEIN = "components/foundation/broadcast/Kennzahl.tsx";

async function tsxDateien(ordner: string): Promise<string[]> {
  const eintraege = await fs.readdir(path.join(wurzel, ordner), { withFileTypes: true });
  const out: string[] = [];
  for (const e of eintraege) {
    const rel = `${ordner}/${e.name}`;
    if (e.isDirectory()) out.push(...(await tsxDateien(rel)));
    else if (e.name.endsWith(".tsx")) out.push(rel);
  }
  return out;
}

describe("Kennzahl-Kacheln oben: ein Baustein", () => {
  it("nur der Baustein zeichnet die Kachel, und alte Eigenbauten sind weg", async () => {
    const dateien = [...(await tsxDateien("app")), ...(await tsxDateien("components"))];
    const eigene: string[] = [];
    for (const datei of dateien) {
      const text = await fs.readFile(path.join(wurzel, datei), "utf8");
      if (datei !== BAUSTEIN && /className=[^\n]*fb-kz-kachel/.test(text)) eigene.push(`${datei}: fb-kz-kachel`);
      if (/className=[^\n]*\b(hm-bk|ibx-bz|drf-kpi)\b/.test(text)) eigene.push(`${datei}: alte Band-Kachel`);
      if (datei !== BAUSTEIN && /function ListenKarte\b/.test(text)) eigene.push(`${datei}: eigene Listen-Karte`);
    }
    expect(eigene).toEqual([]);
  });

  it("jede Kachel im Kopfband kommt aus dem Baustein", async () => {
    for (const datei of ["app/foundation/inbox-v2/PostfachModern.tsx"]) {
      expect(await fs.readFile(path.join(wurzel, datei), "utf8"), datei).toContain("<FoundationSeitenKennzahlen");
    }
    // Der Draft hat seit 02.01. Reiter und Kennzahlen in EINER Zeile (Chris); die Kacheln kommen aus deren Baustein.
    const draft = await fs.readFile(path.join(wurzel, "app/foundation/draft-modern/LigaDraftSeite.tsx"), "utf8");
    expect(draft).toContain("<BcReiterZeile");
    expect(draft).toContain("<BcReiterKachel");
  });

  it("ohne Bewertung steht „?“, nie ein alter Grundwert", () => {
    const karte = kaderstaerkeKarte({ zeilen: [{ id: "a", name: "A", wert: null }], rang: 1, feld: [], feldName: "Liga 1", laedt: true });
    expect(karte.zeilen[0]?.text).toBe("?");
    expect(karte.fuss).toContain("geladen");
  });
});

describe("Mini-GuV der Cash-Kachel", () => {
  const zeile = (art: KontoauszugZeile["art"], betrag: number, quelle = "spieltagFinanzen"): KontoauszugZeile => ({
    seasonId: "season-1", matchdayId: null, phase: "saison", art, quelle, text: art, betrag, zeit: null,
  });
  const modell = (zeilen: KontoauszugZeile[], posten: { key: string; label: string; betrag: number }[], kasse: number, prognoseEnde: number) =>
    ({
      saisonNummer: 1,
      spieltag: 2,
      spieltageGesamt: 20,
      kasse,
      prognoseEnde,
      saisonendeGebucht: false,
      kontoauszug: { zeilen },
      verlauf: [{ prognosePosten: posten }],
    }) as unknown as FinanzSeiteModell;

  it("geht immer auf: Start + bisher = Kasse, Kasse + noch = Prognose, und zieht schon Gebuchtes je Gruppe ab", () => {
    const g = cashGuvAusModell(
      modell(
        [zeile("startkasse", 100, "teams"), zeile("transfer_kauf", -30, "transferHistory"), zeile("sponsor_basis_spieltag", 4), zeile("tv_geld_spieltag", 2), zeile("gehalt_spieltag", -3)],
        [
          { key: "sponsor", label: "Sponsor", betrag: 40 },
          { key: "tvgeld", label: "TV", betrag: 20 },
          { key: "gehaelter", label: "Gehälter", betrag: -30 },
          { key: "spieltag_gebucht", label: "schon gebucht", betrag: -3 },
        ],
        55,
        55 + 27,
      ),
    );
    expect(g.start + g.summeBisher).toBeCloseTo(g.kasse, 2);
    expect(g.kasse + g.zeilen.reduce((s, z) => s + z.noch, 0)).toBeCloseTo(g.prognoseEnde, 2);
    expect(g.zeilen.find((z) => z.gruppe === "sponsor")?.noch).toBeCloseTo(36, 2);
    expect(g.zeilen.find((z) => z.gruppe === "tv")?.noch).toBeCloseTo(18, 2);
    expect(g.zeilen.find((z) => z.gruppe === "gehaelter")?.noch).toBeCloseTo(-27, 2);
    expect(g.zeilen.find((z) => z.gruppe === "transfers")?.bisher).toBeCloseTo(-30, 2);
  });

  it("ohne eigene TV-Zeile steht Sponsor und TV in einer Gruppe", () => {
    const g = cashGuvAusModell(
      modell([zeile("sponsor_basis_spieltag", 6)], [{ key: "sponsor", label: "S", betrag: 40 }, { key: "tvgeld", label: "TV", betrag: 20 }], 6, 60),
    );
    expect(g.zeilen.map((z) => z.name)).toContain("Sponsor und TV");
    expect(g.zeilen.find((z) => z.gruppe === "tv")).toBeUndefined();
    expect(g.kasse + g.zeilen.reduce((s, z) => s + z.noch, 0)).toBeCloseTo(60, 2);
  });
});
