import { describe, expect, it, vi } from "vitest";
import { beendeEbayAngebot, buildEndRequest } from "./beenden";

vi.mock("./oauth", async () => {
  const actual = await vi.importActual<typeof import("./oauth")>("./oauth");
  return { ...actual, getAccessToken: async () => "tok" };
});

const prismaMit = (art: Record<string, unknown> | null) => {
  const update = vi.fn(async () => ({}));
  return { prisma: { article: { findUnique: async () => art, update } } as never, update };
};
const antwort = (xml: string) => (async () => new Response(xml, { status: 200 })) as unknown as typeof fetch;

describe("eBay-Angebot beenden", () => {
  it("sendet nur EndingReason und ItemID", () => {
    expect(buildEndRequest("123456789012")).toContain("<EndingReason>NotAvailable</EndingReason>");
  });
  it("sendet nichts ohne Markierung", async () => {
    const { prisma, update } = prismaMit({ id: "a", ebayItemId: "123456789012", delistMarkedAt: null, ebayEndedAt: null });
    const f = vi.fn();
    const r = await beendeEbayAngebot(prisma, "a", f as never);
    expect(r.status).toBe("uebersprungen");
    expect(f).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
  it("beendet und merkt das Datum", async () => {
    const { prisma, update } = prismaMit({ id: "a", ebayItemId: "123456789012", delistMarkedAt: new Date(), ebayEndedAt: null });
    const r = await beendeEbayAngebot(prisma, "a", antwort("<Ack>Success</Ack>"));
    expect(r.status).toBe("beendet");
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("schon beendet bei eBay (1047) zählt als erledigt", async () => {
    const { prisma, update } = prismaMit({ id: "a", ebayItemId: "123456789012", delistMarkedAt: new Date(), ebayEndedAt: null });
    const r = await beendeEbayAngebot(prisma, "a", antwort("<Ack>Failure</Ack><Errors><ErrorCode>1047</ErrorCode><LongMessage>Auction closed.</LongMessage><SeverityCode>Error</SeverityCode></Errors>"));
    expect(r.status).toBe("schon_beendet");
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("Fehler von eBay ändert in LEC nichts", async () => {
    const { prisma, update } = prismaMit({ id: "a", ebayItemId: "123456789012", delistMarkedAt: new Date(), ebayEndedAt: null });
    const r = await beendeEbayAngebot(prisma, "a", antwort("<Ack>Failure</Ack><Errors><ErrorCode>240</ErrorCode><LongMessage>Nein</LongMessage><SeverityCode>Error</SeverityCode></Errors>"));
    expect(r.status).toBe("fehler");
    expect(update).not.toHaveBeenCalled();
  });
});
