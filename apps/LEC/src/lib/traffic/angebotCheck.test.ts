import { describe, expect, it } from "vitest";
import { angebotIsTask, assessAngebot, impressions90, kandidatenOhneDeutsch, seitPruefungText, type AngebotInput } from "./angebotCheck";
import { parseAngebotErledigt, withAngebotErledigt } from "./angebotErledigt";
import { assessTraffic } from "./assess";

const now = new Date("2026-12-05T12:00:00Z");
const TITLE = "Yu-Gi-Oh! RA04-DE050 Mulreizendes Fuwalos Ultra Rare NM 1st";

function traffic(views: number, impressions: number, sold = 0, days = 90) {
  const at = new Date("2026-12-01T00:00:00Z");
  const from = new Date(at.getTime() - (days - 1) * 86_400_000);
  return assessTraffic({ views, impressions, sold, at, from, days, now, active: true, stock: 2, listedDays: 400, vk: 5, marketValue: 4 })!;
}

const base = (over: Partial<AngebotInput> = {}): AngebotInput => ({
  active: true,
  stock: 2,
  ebayActive: true,
  ebayEnded: false,
  traffic: traffic(0, 3000),
  vk: 5,
  marketValue: 4,
  title: TITLE,
  titleSource: "ebay",
  erledigt: null,
  now,
  ...over,
});

describe("Gesehen, nie geklickt", () => {
  it("Schwelle 2000 Impressions auf 90 Tage, 0 Klicks", () => {
    expect(assessAngebot(base({ traffic: traffic(0, 2000) }))?.reasons[0]?.kind).toBe("nie_geklickt");
    expect(assessAngebot(base({ traffic: traffic(0, 1999) }))).toBeNull();
    expect(assessAngebot(base({ traffic: traffic(1, 5000) }))).toBeNull();
  });
  it("rechnet kürzere Berichte auf 90 Tage hoch", () => {
    expect(impressions90(1000, 45)).toBe(2000);
    expect(assessAngebot(base({ traffic: traffic(0, 1000, 0, 45) }))?.reasons[0]?.kind).toBe("nie_geklickt");
    expect(assessAngebot(base({ traffic: traffic(0, 999, 0, 45) }))).toBeNull();
  });
  it("nur aktiv bei eBay mit Bestand und aktuellem Bericht", () => {
    expect(assessAngebot(base({ stock: 0 }))).toBeNull();
    expect(assessAngebot(base({ active: false }))).toBeNull();
    expect(assessAngebot(base({ ebayActive: false }))).toBeNull();
    expect(assessAngebot(base({ ebayEnded: true }))).toBeNull();
    expect(assessAngebot(base({ traffic: { ...traffic(0, 3000), stale: true } }))).toBeNull();
    expect(assessAngebot(base({ traffic: null }))).toBeNull();
  });
  it("liefert die Titelprüfung mit fehlendem Merkmal und freien Zeichen", () => {
    const a = assessAngebot(base())!;
    expect(a.title?.check.missing).toEqual(["sprache"]);
    expect(a.title?.check.free).toBe(80 - TITLE.length);
    expect(a.title?.source).toBe("ebay");
  });
});

describe("Geklickt, nicht gekauft und Abgrenzung zu „Preis ändern“", () => {
  it("ab 15 Klicks ohne Verkauf, aber unter der Schwelle von „Preis ändern“ (30 bei 90 Tagen)", () => {
    expect(assessAngebot(base({ traffic: traffic(14, 500) }))).toBeNull();
    const a = assessAngebot(base({ traffic: traffic(15, 500) }))!;
    expect(a.reasons.map((r) => r.kind)).toEqual(["geklickt_nicht_gekauft"]);
    expect(a.reasons[0].text).toContain("Dein Preis 5,00 € liegt 25 % über dem Marktwert 4,00 €");
    expect(assessAngebot(base({ traffic: traffic(29, 500) }))?.reasons[0]?.kind).toBe("geklickt_nicht_gekauft");
  });
  it("ab 30 Klicks gehört die Zeile zu „Preis ändern“ und taucht hier nicht doppelt auf", () => {
    const t = traffic(30, 500);
    expect(t.kind).toBe("angesehen");
    expect(assessAngebot(base({ traffic: t }))).toBeNull();
  });
  it("mit Verkauf kein Grund", () => {
    expect(assessAngebot(base({ traffic: traffic(20, 500, 1) }))).toBeNull();
  });
});

describe("Erledigt-Haken", () => {
  const done = (daysAgo: number, reportAt = "2026-11-01") => ({ at: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(), views: 16, impressions: 600, sold: 0, reportAt });
  it("30 Tage Sperre: abgehakt fällt aus der Aufgabe", () => {
    const a = assessAngebot(base({ traffic: traffic(16, 600), erledigt: done(10) }))!;
    expect(a.reasons).toHaveLength(1);
    expect(a.erledigt?.locked).toBe(true);
    expect(angebotIsTask(a)).toBe(false);
  });
  it("am 29. Tag noch gesperrt, am 30. wieder in der Aufgabe", () => {
    expect(angebotIsTask(assessAngebot(base({ traffic: traffic(16, 600), erledigt: done(29) })))).toBe(false);
    expect(angebotIsTask(assessAngebot(base({ traffic: traffic(16, 600), erledigt: done(30) })))).toBe(true);
  });
  it("nach 30 Tagen und mit neuerem Bericht: seit Prüfung vorher -> nachher", () => {
    const a = assessAngebot(base({ traffic: traffic(22, 900), erledigt: done(35) }))!;
    expect(a.erledigt?.after).toMatchObject({ views: 22, sold: 0 });
    expect(seitPruefungText(a.erledigt)).toBe("seit Prüfung: Klicks 16 → 22, Verkäufe 0 → 0");
  });
  it("kein „nachher“ ohne neueren Bericht oder innerhalb der Sperre", () => {
    expect(assessAngebot(base({ traffic: traffic(22, 900), erledigt: done(35, "2026-12-01") }))?.erledigt?.after).toBeNull();
    expect(assessAngebot(base({ traffic: traffic(22, 900), erledigt: done(5) }))?.erledigt?.after).toBeNull();
  });
  it("auch ohne aktuellen Grund bleibt der Vermerk sichtbar (Vergleich nachher)", () => {
    const a = assessAngebot(base({ traffic: traffic(3, 900, 2), erledigt: done(40) }))!;
    expect(a.reasons).toHaveLength(0);
    expect(a.erledigt?.after?.sold).toBe(2);
    expect(angebotIsTask(a)).toBe(false);
  });
});

describe("Speicherformat", () => {
  it("Parser und Setzen/Löschen", () => {
    expect(parseAngebotErledigt(null)).toEqual({});
    expect(parseAngebotErledigt("kaputt")).toEqual({});
    expect(parseAngebotErledigt('{"a":{"at":"x"},"b":{"at":"2026-12-01T00:00:00.000Z","views":3}}')).toEqual({ b: { at: "2026-12-01T00:00:00.000Z", views: 3, impressions: 0, sold: 0, reportAt: "" } });
    const e = { at: "2026-12-01T00:00:00.000Z", views: 1, impressions: 2, sold: 0, reportAt: "2026-12-01" };
    const m = withAngebotErledigt({}, "a", e);
    expect(m.a).toEqual(e);
    expect(withAngebotErledigt(m, "a", null)).toEqual({});
  });
});

describe("kandidatenOhneDeutsch (Test „Deutsch im Titel“)", () => {
  const art = (articleId: string, title: string | null, over: Record<string, unknown> = {}) => ({ articleId, active: true, stock: 1, title, ...over });
  it("aktive Angebote mit Bestand, ohne „Deutsch“, mit mindestens 8 freien Zeichen, die meisten freien zuerst", () => {
    const r = kandidatenOhneDeutsch([
      art("kurz", "Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM 1st"),
      art("lang", "Yu-Gi-Oh! RA04-DE050 Ein sehr langer Kartenname mit vielen Woertern hier Ultra Rare NM 1st"),
      art("mit", "Yu-Gi-Oh! RA04-DE050 Name Ultra Rare Deutsch NM 1st"),
      art("keinbestand", "Yu-Gi-Oh! Name", { stock: 0 }),
      art("inaktiv", "Yu-Gi-Oh! Name", { active: false }),
      art("beendet", "Yu-Gi-Oh! Name", { ebayEndedAt: new Date() }),
      art("ebayaus", "Yu-Gi-Oh! Name", { ebayActive: false }),
      art("versteckt", "Yu-Gi-Oh! Name", { hidden: true }),
      art("notitel", null),
    ]);
    expect(r.map((x) => x.articleId)).toEqual(["kurz"]);
    expect(r[0].free).toBe(80 - "Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM 1st".length);
  });
  it("Grenze: genau 8 freie Zeichen zählt", () => {
    const t = "x".repeat(72);
    expect(kandidatenOhneDeutsch([art("a", t)])).toHaveLength(1);
    expect(kandidatenOhneDeutsch([art("a", t + "y")])).toHaveLength(0);
  });
});
