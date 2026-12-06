import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, type TestDb } from "@/lib/pipeline/testDb";

const holder = vi.hoisted(() => ({ prisma: null as unknown as PrismaClient }));
vi.mock("@/lib/db/client", () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { GET, POST } from "./route";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
  holder.prisma = db.prisma;
});
afterEach(async () => {
  await db.cleanup();
});

const HEAD = "Startdatum;Enddatum;Name der Kampagne;Kampagnen-ID;Startdatum der Kampagne;Enddatum der Kampagne;Status  ;Artikelnr.;Titel;Angebotsformat;Preis (aktueller oder zuletzt angegebener);Verfügbare Stückzahl;Angebotsstart;Angebotsende;Anzeigen-Impressions (über Platzierungen bei eBay);Anzeigen-Klicks insgesamt;Verkauft mit Anzeigen - Gesamtstückzahl;Organisch verkauft - Stückzahl;Anzeigen-Konversionsrate (x);Anzeigen-Verteilung (x);Gesamtumsatz mit Anzeigen;Anzeigengebühren (ohne MwSt.);Rentabilität;Durchschn. Kosten pro Verkauf;Organische Klicks;Organische Impressions";
const row = (id: string, o: { from?: string; to?: string; price?: string; rev?: string; fee?: string } = {}) =>
  `${o.from ?? "04. Sep 2026"};${o.to ?? "02. Dec 2026"};Kampagne für Alle;1;17. Feb 2022;;Aktiv;${id};Yu-Gi-Oh! Karte ${id};Festpreis;${o.price ?? "5.99 €"};1;24. Feb 2025;24. Dec 2026;100;2;1;1;0.00%;0.00%;${o.rev ?? "5.99 €"};${o.fee ?? "0.50 €"};0.00;0.00 €;3;50`;
const csv = (rows: string[]) => ["", HEAD, ...rows].join("\n");
const many = (o: Parameters<typeof row>[1] = {}) => Array.from({ length: 120 }, (_, i) => row(String(300000000 + i), o));
const post = (step: string, body: string) => POST(new Request(`http://x/api/traffic-import?step=${step}`, { method: "POST", body }));

async function seed(n: number) {
  for (let i = 0; i < n; i++) await db.prisma.article.create({ data: { nameNormalized: `karte-${i}`, nameRaw: `Karte ${i}`, ebayItemId: String(300000000 + i) } });
}

describe("POST /api/traffic-import", () => {
  it("Vorschau schreibt nichts, Übernehmen schreibt, GET meldet Zeitraum und Protokoll, Rückgängig nimmt zurück", async () => {
    await seed(120);
    const pv = await (await post("preview", csv(many()))).json();
    expect(pv).toMatchObject({ format: "kampagne", step: "preview", days: 90, total: 120, activeRows: 120 });
    expect((await GET().then((r) => r.json())).at).toBeNull();

    const ap = await (await post("apply", csv(many()))).json();
    expect(ap).toMatchObject({ step: "apply", matched: 120 });
    const state = await GET().then((r) => r.json());
    expect(state).toMatchObject({ days: 90, articles: 120, adPercent: 9.2 });
    expect(state.at.slice(0, 10)).toBe("2026-12-02");
    expect(state.lastImport).toMatchObject({ undone: false });

    const undo = await (await post("undo", "")).json();
    expect(undo).toMatchObject({ ok: true });
    expect((await post("undo", "")).status).toBe(404);
  });
  it("Kurzbericht (unter 60 Tagen) schreibt nichts und meldet nur die Anzeigen-Kennzahlen (T5)", async () => {
    await seed(120);
    const res = await post("apply", csv(many({ from: "05. Nov 2026" })));
    const body = await res.json();
    expect(body).toMatchObject({ format: "kampagne", short: true, days: 28 });
    expect(body.message).toContain("Kurzbericht");
    expect(body.summary.adFees).toBe(60);
    expect(await db.prisma.article.count({ where: { trafficAt: { not: null } } })).toBe(0);
    expect(await db.prisma.appSetting.count()).toBe(0);
  });
  it("Gebühren über 50 % des Anzeigenumsatzes brechen ab, nichts wird gespeichert (T10)", async () => {
    await seed(120);
    const res = await post("apply", csv(many({ fee: "4,00 €" }).map((l, i) => (i === 0 ? l.replace("5.99 €;0.50 €", "5.99 €;599.00 €") : l))));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toContain("Import abgebrochen");
    expect(await db.prisma.article.count({ where: { trafficAt: { not: null } } })).toBe(0);
  });
  it("deutsches Zahlenformat im Bericht wird gelesen statt verhundertfacht (T10)", async () => {
    await seed(120);
    const body = await (await post("preview", csv(many({ price: "4,99 €", rev: "4,99 €", fee: "0,50 €" })))).json();
    expect(body.adFees).toBe(60);
    expect(body.measuredAdRate).toBeCloseTo(0.5 / (4.99 + 4.99), 3);
  });
});
