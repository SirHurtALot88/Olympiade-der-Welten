import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadRateHistory, undoLastProposalBatch } from "./rates";
import { loadRegelwerk, regelwerkAktiv, regelwerkZusammenfassung, uebernehmeRunde } from "./regelwerkLoad";
import { weekRange } from "./weeks";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const MONTAG_1 = new Date("2026-12-14T09:00:00Z");
const MONTAG_2 = new Date("2026-12-28T09:00:00Z");

/** Zwei Artikel, die die Runde ändert (A, B), und zehn gleichartige, die unverändert bleiben (Vergleichsgruppe, Satz 5 % in der Spanne seit Oktober). */
async function seed() {
  const mk = async (name: string, i: number) =>
    db.prisma.article.create({
      data: {
        nameNormalized: name,
        nameRaw: name,
        ebayItemId: String(500000000 + i),
        stock: 3,
        currentVk: 20,
        currentEk: 5,
        ebayActive: true,
        createdAt: new Date("2026-06-01T00:00:00Z"),
        trafficAt: new Date("2026-12-10T12:00:00Z"),
        trafficFrom: new Date("2026-09-12T12:00:00Z"),
        trafficImpressions: 9000,
        organicImpressions: 3000,
        organicSold: 6,
        adImpressions: 6000,
        adSold: 4,
      },
    });
  const a = await mk("Karte A", 1);
  const b = await mk("Karte B", 2);
  const gruppe = [];
  for (let i = 0; i < 10; i++) gruppe.push(await mk(`Gruppe ${String(i).padStart(2, "0")}`, 10 + i));
  await db.prisma.adRate.createMany({ data: gruppe.map((g) => ({ articleId: g.id, rate: 5, since: new Date("2026-10-01T10:00:00Z"), reason: "von Hand gesetzt", prevRate: 9, source: "hand" })) });
  return { a, b, gruppe };
}

async function woche(montag: string, rows: { articleId: string; adSold: number; organicSold: number; adRevenue?: number; adImpressions?: number }[], adSold = 80) {
  const r = weekRange(montag);
  const w = await db.prisma.adWeek.create({
    data: { weekStart: r.from, weekEnd: r.to, offers: rows.length, adImpressions: 1000, adClicks: 10, adSold, organicSold: 10, organicImpressions: 100, adRevenue: 100, adFees: 9 },
  });
  await db.prisma.adWeekRow.createMany({
    data: rows.map((x, i) => ({ weekId: w.id, itemId: String(900 + i), articleId: x.articleId, adImpressions: x.adImpressions ?? 100, adClicks: 2, adSold: x.adSold, organicSold: x.organicSold, organicImpressions: 10, adRevenue: x.adRevenue ?? 0, adFees: 0 })),
  });
}

describe("Regelwerk: Runde übernehmen und bewerten", () => {
  it("Vorschau vor dem 14.12. und am Wochenende: kein Übernehmen", async () => {
    await seed();
    const stand = await loadRegelwerk(db.prisma, new Date("2026-12-12T10:00:00Z"));
    expect(stand.vorschau).toBe(true);
    expect(stand.rundenDatum).toBe("2026-12-14");
    expect(stand.aenderungen).toBe(2);
    expect(regelwerkAktiv("2026-12-12")).toBe(false);
    const res = await uebernehmeRunde(db.prisma, new Date("2026-12-12T10:00:00Z"));
    expect(res).toMatchObject({ ok: false, status: 409 });
    expect(await db.prisma.adRate.count({ where: { batch: { startsWith: "runde-" } } })).toBe(0);
    expect(regelwerkZusammenfassung(stand)[0]).toContain("Vorschau");
  });

  it("Montag 14.12.: Charge runde-2026-12-14 mit Grund; zweites Übernehmen und Zurücknehmen", async () => {
    const { a, b, gruppe } = await seed();
    const res = await uebernehmeRunde(db.prisma, MONTAG_1);
    expect(res).toEqual({ ok: true, batch: "runde-2026-12-14", count: 2 });
    const h = await loadRateHistory(db.prisma);
    for (const x of [a, b]) {
      expect(h.get(x.id)).toMatchObject([{ rate: 7, prevRate: 9, source: "regel", batch: "runde-2026-12-14", reason: "Runde 14.12.: organische Impressions 33 %, 3,3 Stück/30 T. → Ziel 4–6 %, −2 Punkte" }]);
    }
    for (const g of gruppe) expect(h.get(g.id)).toHaveLength(1);
    const nochmal = await uebernehmeRunde(db.prisma, MONTAG_1);
    expect(nochmal).toMatchObject({ ok: false, status: 409 });
    expect((await loadRegelwerk(db.prisma, MONTAG_1)).schonUebernommen).toBe(true);
    const undo = await undoLastProposalBatch(db.prisma);
    expect(undo).toEqual({ batch: "runde-2026-12-14", count: 2 });
    expect((await loadRateHistory(db.prisma)).get(a.id)).toBeUndefined();
  });

  it("nach 2 Wochen: A bleibt auf Kurs (weiter), B bricht ein (zurück); Bilanz in Euro", async () => {
    const { a, b, gruppe } = await seed();
    await uebernehmeRunde(db.prisma, MONTAG_1);
    // Wochen: 30.11., 07.12. (davor), 14.12., 21.12. (danach). Gruppe verkauft stabil 1+1 je Woche und Artikel.
    const g = (n: number) => gruppe.map((x) => ({ articleId: x.id, adSold: 1, organicSold: n }));
    const vorher = (extra: number) => [{ articleId: a.id, adSold: 2, organicSold: 2, adRevenue: 20 }, { articleId: b.id, adSold: 2, organicSold: 2, adRevenue: 20 + extra }];
    await woche("2026-11-30", [...vorher(0), ...g(1)]);
    await woche("2026-12-07", [...vorher(0), ...g(1)]);
    await woche("2026-12-14", [{ articleId: a.id, adSold: 2, organicSold: 2, adRevenue: 20 }, { articleId: b.id, adSold: 0, organicSold: 0, adRevenue: 0 }, ...g(1)]);
    await woche("2026-12-21", [{ articleId: a.id, adSold: 2, organicSold: 2, adRevenue: 20 }, { articleId: b.id, adSold: 0, organicSold: 0, adRevenue: 0 }, ...g(1)]);

    const stand = await loadRegelwerk(db.prisma, MONTAG_2);
    expect(stand.vorschau).toBe(false);
    expect(stand.bremse.aktiv).toBe(false);
    expect(stand.laufende).toHaveLength(2);
    const la = stand.laufende.find((l) => l.articleId === a.id)!;
    const lb = stand.laufende.find((l) => l.articleId === b.id)!;
    // A: 2 Punkte × 40 € Umsatz ÷ 2 Wochen = 0,40 €; gleiche Stückzahl wie erwartet → kein Verlust
    expect(la.bewertung).toMatchObject({ ersparnis: 0.4, verlust: 0, netto: 0.4, entscheidung: "weiter" });
    expect(lb.bewertung?.entscheidung).toBe("zurück");
    expect(lb.bewertung!.netto).toBeLessThan(0);
    expect(la.bewertungAbKw).toBe(53);

    const va = stand.vorschlaege.find((v) => v.articleId === a.id)!;
    const vb = stand.vorschlaege.find((v) => v.articleId === b.id)!;
    expect(va).toMatchObject({ aktion: "senken", rate: 7, neuerSatz: 6 });
    expect(vb).toMatchObject({ aktion: "zurück", rate: 7, neuerSatz: 9 });
    expect(vb.grund).toContain("zurück auf 9,0 %");
    expect(stand.bilanz).toMatchObject({ bewertet: 2, gehalten: 1, zurueck: 1, nettoWoche: 0.4 });
    expect(regelwerkZusammenfassung(stand).join(" ")).toContain("Bilanz seit Start");

    // Übernehmen: eigene Charge, B bekommt den alten Satz und 60 Tage Sperre
    const res = await uebernehmeRunde(db.prisma, MONTAG_2);
    expect(res).toEqual({ ok: true, batch: "runde-2026-12-28", count: 2 });
    const h = await loadRateHistory(db.prisma);
    expect(h.get(b.id)!.at(-1)).toMatchObject({ rate: 9, prevRate: 7, batch: "runde-2026-12-28" });
    expect(h.get(a.id)!.at(-1)).toMatchObject({ rate: 6, prevRate: 7 });
    const danach = await loadRegelwerk(db.prisma, MONTAG_2);
    expect(danach.laufende.find((l) => l.articleId === b.id)?.zurueckGebucht).toBe(true);
    expect(danach.bilanz.zurueck).toBe(1);
  });

  it("Gesamtbremse: ist das Anzeigen-Tempo zu niedrig, wird nicht gesenkt", async () => {
    const { a } = await seed();
    await woche("2026-12-07", [{ articleId: a.id, adSold: 1, organicSold: 0 }], 14);
    await woche("2026-12-14", [{ articleId: a.id, adSold: 1, organicSold: 0 }], 14);
    const stand = await loadRegelwerk(db.prisma, new Date("2026-12-21T09:00:00Z"));
    expect(stand.bremse.aktiv).toBe(true);
    expect(stand.vorschlaege.find((v) => v.articleId === a.id)?.aktion).toBe("halten");
  });
});

describe("Regelwerk: Schalter Grundgröße (AppSetting)", () => {
  it("Vorgabe Impressions und Tempo; „verkaeufe“ schaltet auf die alte Stufung nach Verkaufsanteil zurück", async () => {
    await seed();
    const neu = await loadRegelwerk(db.prisma, MONTAG_1);
    expect(neu.grundgroesse).toBe("impressionen");
    expect(neu.vorschlaege[0].grund).toContain("organische Impressions");
    expect(neu.lage.jeStufe.find((s) => s.stufe === "selbstlaeufer")?.label).toContain("Renner");
    await db.prisma.appSetting.create({ data: { key: "ads.regelwerk.grundgroesse", value: "verkaeufe" } });
    const alt = await loadRegelwerk(db.prisma, MONTAG_1);
    expect(alt.grundgroesse).toBe("verkaeufe");
    expect(alt.vorschlaege.find((v) => v.aktion === "senken")?.grund).toContain("organisch 60 %");
    expect(alt.lage.jeStufe.find((s) => s.stufe === "selbstlaeufer")?.label).toContain("organisch ≥ 50 %");
  });
});
