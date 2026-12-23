/**
 * WO DIE SPRECHBLASE DER TOUR STEHT (reine Rechnung, ohne DOM). Seit 23.12. hält sie die Hauptknöpfe frei (Fund 8 der Bugsuche: im Vorraum
 * lag die Blase über „Zur Arena“): liegt die bevorzugte Stelle auf einem freizuhaltenden Rechteck, rückt sie in die nächste freie Ecke.
 */
export type TourSeite = "rechts" | "links" | "unten" | "oben" | "innen";
export type TourLage = { links: number; oben: number; seite: TourSeite; pfeil: number };
export type TourRechteck = { x: number; y: number; w: number; h: number };

export const TOUR_LUECKE = 18;
export const TOUR_RAND = 12;

/** Knöpfe, über die sich nie eine Sprechblase legen darf. */
export const TOUR_FREI_HALTEN = [
  '[data-testid="arena-vorstellung-start"]',
  '[data-testid="arena-vorstellung-quicksim"]',
  '[data-testid="foundation-global-next-button"]',
] as const;

export function ueberlappt(a: TourRechteck, b: TourRechteck): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function berechneTourLage(
  loch: TourRechteck,
  blase: { w: number; h: number },
  vw: number,
  vh: number,
  frei: readonly TourRechteck[] = [],
): TourLage {
  const passtFrei = (links: number, oben: number) => !frei.some((f) => ueberlappt({ x: links, y: oben, w: blase.w, h: blase.h }, f));
  const raum = {
    rechts: vw - (loch.x + loch.w) - TOUR_LUECKE - TOUR_RAND,
    links: loch.x - TOUR_LUECKE - TOUR_RAND,
    unten: vh - (loch.y + loch.h) - TOUR_LUECKE - TOUR_RAND,
    oben: loch.y - TOUR_LUECKE - TOUR_RAND,
  };
  const passt = (s: keyof typeof raum) => (s === "rechts" || s === "links" ? raum[s] >= blase.w : raum[s] >= blase.h);
  // Ziele im oberen Band (gelber Knopf, Fragezeichen, Saison-Chip): die Blase kommt darunter, nicht davor.
  const imBand = loch.y + loch.h < vh * 0.16;
  const reihenfolge: Array<keyof typeof raum> = imBand ? ["unten", "links", "rechts", "oben"] : ["rechts", "links", "unten", "oben"];
  const cx = loch.x + loch.w / 2;
  const cy = loch.y + loch.h / 2;
  const klemmeX = (x: number) => Math.max(TOUR_RAND, Math.min(vw - blase.w - TOUR_RAND, x));
  const klemmeY = (y: number) => Math.max(TOUR_RAND, Math.min(vh - blase.h - TOUR_RAND, y));

  for (const seite of reihenfolge.filter(passt)) {
    if (seite === "rechts" || seite === "links") {
      const oben = klemmeY(cy - blase.h / 2);
      const links = seite === "rechts" ? loch.x + loch.w + TOUR_LUECKE : loch.x - TOUR_LUECKE - blase.w;
      if (passtFrei(links, oben)) return { links, oben, seite, pfeil: Math.max(18, Math.min(blase.h - 30, cy - oben - 9)) };
    } else {
      const links = klemmeX(cx - blase.w / 2);
      const oben = seite === "unten" ? loch.y + loch.h + TOUR_LUECKE : loch.y - TOUR_LUECKE - blase.h;
      if (passtFrei(links, oben)) return { links, oben, seite, pfeil: Math.max(18, Math.min(blase.w - 30, cx - links - 9)) };
    }
  }

  // Das Ziel füllt fast den Schirm: Blase in die Ecke, die am weitesten vom Ziel liegt, ohne Pfeil; die erste freie Ecke gewinnt.
  const fern = { x: cx > vw / 2 ? TOUR_RAND * 2 : vw - blase.w - TOUR_RAND * 2, y: cy > vh / 2 ? TOUR_RAND * 2 : vh - blase.h - TOUR_RAND * 2 };
  const gegenX = cx > vw / 2 ? vw - blase.w - TOUR_RAND * 2 : TOUR_RAND * 2;
  const gegenY = cy > vh / 2 ? vh - blase.h - TOUR_RAND * 2 : TOUR_RAND * 2;
  const ecken = [
    [fern.x, fern.y],
    [gegenX, fern.y],
    [fern.x, gegenY],
    [gegenX, gegenY],
  ].map(([x, y]) => ({ links: klemmeX(x!), oben: klemmeY(y!) }));
  const ecke = ecken.find((e) => passtFrei(e.links, e.oben)) ?? ecken[0]!;
  return { ...ecke, seite: "innen", pfeil: 0 };
}
