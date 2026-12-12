/**
 * Nur für Tests: ein zustandsbehafteter Ersatz für die Marketing-API (Kampagnen und Anzeigen), damit „Rücklesen“ wirklich liest, was geschrieben wurde.
 * Fehler lassen sich je Aktion und Angebot einspielen (`fehler["delete:123"] = "Meldung"`).
 */
export interface FakeKampagne {
  id: string;
  name: string;
  status?: string;
  regelbasiert?: boolean;
  dynamisch?: boolean;
  satz?: number;
  ads: Map<string, number | null>;
}

export function fakeEbay(start: FakeKampagne[]) {
  const kampagnen: FakeKampagne[] = start.map((k) => ({ status: "RUNNING", ...k }));
  const aufrufe: { methode: string; pfad: string; body: unknown }[] = [];
  const fehler: Record<string, string> = {};
  /** Wie viele Anlege-Aufrufe je Angebot noch scheitern sollen (Verzögerung nach dem Beenden). */
  const anlegenScheitertNoch: Record<string, number> = {};
  let zaehler = 1000;
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    ({ ok: status < 300, status, headers: { get: (k: string) => headers[k] ?? null }, text: async () => (body === undefined ? "" : JSON.stringify(body)), json: async () => body }) as unknown as Response;

  const roh = (k: FakeKampagne) => ({
    campaignId: k.id,
    campaignName: k.name,
    campaignStatus: k.status,
    marketplaceId: "EBAY_DE",
    fundingStrategy: k.dynamisch
      ? { fundingModel: "COST_PER_SALE", adRateStrategy: "DYNAMIC", dynamicAdRatePreferences: [{ adRateCapPercent: String(k.satz ?? 11) }] }
      : { fundingModel: "COST_PER_SALE", adRateStrategy: "FIXED", bidPercentage: String(k.satz ?? 9) },
    ...(k.regelbasiert ? { campaignCriterion: { autoSelectFutureInventory: true, criterionType: "INVENTORY_PARTITION", selectionRules: [{}] } } : {}),
  });

  const fetchFn = (async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    const pfad = u.pathname.replace("/sell/marketing/v1", "");
    const methode = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    aufrufe.push({ methode, pfad, body });
    if (pfad === "/ad_campaign" && methode === "GET") {
      const off = Number(u.searchParams.get("offset") ?? 0);
      const lim = Number(u.searchParams.get("limit") ?? 100);
      return json(200, { campaigns: kampagnen.slice(off, off + lim).map(roh), total: kampagnen.length });
    }
    if (pfad === "/ad_campaign" && methode === "POST") {
      const id = `C${++zaehler}`;
      kampagnen.push({ id, name: body.campaignName, status: "RUNNING", satz: Number(body.fundingStrategy.bidPercentage), ads: new Map() });
      return json(201, undefined, { Location: `https://api.ebay.com/sell/marketing/v1/ad_campaign/${id}` });
    }
    const m = pfad.match(/^\/ad_campaign\/([^/]+)\/(.+)$/);
    if (!m) return json(404, { errors: [{ message: "unbekannt" }] });
    const k = kampagnen.find((x) => x.id === m[1]);
    if (!k) return json(404, { errors: [{ message: "Kampagne unbekannt" }] });
    if (m[2] === "ad" && methode === "GET") {
      const off = Number(u.searchParams.get("offset") ?? 0);
      const lim = Number(u.searchParams.get("limit") ?? 200);
      const alle = [...k.ads].map(([listingId, bid]) => ({ adId: `A${listingId}`, listingId, bidPercentage: bid == null ? undefined : bid.toFixed(1), adStatus: "ACTIVE" }));
      return json(200, { ads: alle.slice(off, off + lim), total: alle.length });
    }
    if (m[2] === "end") {
      k.status = "ENDED";
      return json(204, undefined);
    }
    const aktion = m[2].startsWith("bulk_create") ? "create" : m[2].startsWith("bulk_update") ? "update" : m[2].startsWith("bulk_delete") ? "delete" : null;
    if (!aktion) return json(404, { errors: [{ message: "unbekannt" }] });
    const responses = (body.requests as { listingId: string; bidPercentage?: string }[]).map((r) => {
      const f = fehler[`${aktion}:${r.listingId}`];
      if (f) return { listingId: r.listingId, statusCode: 400, errors: [{ message: f }] };
      if (aktion === "create") {
        if ((anlegenScheitertNoch[r.listingId] ?? 0) > 0) {
          anlegenScheitertNoch[r.listingId]--;
          return { listingId: r.listingId, statusCode: 400, errors: [{ message: "Angebot steckt noch in einer anderen Kampagne" }] };
        }
        if (kampagnen.some((x) => x.status === "RUNNING" && x.id !== k.id && !x.regelbasiert && x.ads.has(r.listingId)) || k.ads.has(r.listingId)) return { listingId: r.listingId, statusCode: 400, errors: [{ message: "Angebot hat schon eine Anzeige" }] };
        k.ads.set(r.listingId, r.bidPercentage != null ? Number(r.bidPercentage) : null);
        return { listingId: r.listingId, statusCode: 201 };
      }
      if (!k.ads.has(r.listingId)) return { listingId: r.listingId, statusCode: 404, errors: [{ message: "keine Anzeige" }] };
      if (aktion === "update") k.ads.set(r.listingId, Number(r.bidPercentage));
      else k.ads.delete(r.listingId);
      return { listingId: r.listingId, statusCode: 200 };
    });
    return json(200, { responses });
  }) as unknown as typeof fetch;

  return { fetchFn, kampagnen, aufrufe, fehler, anlegenScheitertNoch };
}
