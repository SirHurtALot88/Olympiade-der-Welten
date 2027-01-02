/**
 * FESTE WECHSEL der Saison (02.01., docs/design/arenabote-neu-02-01.md): vereinbart ist schon gedruckt, auch bei Menschen.
 * Oeffentlich ist nur Spieler, von, zu, Abloese und seit wann; Gebote, Raten, Gehalt und offene Verhandlungen bleiben draussen.
 */
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { weltKlub, weltKontinente } from "@/lib/schatten/schatten-anzeige";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import type { Saison } from "@/lib/zeitung/lage";

export type FesterWechsel = {
  spielerId: string;
  /** `null` = ohne Klub. */
  vonId: string | null;
  zuId: string;
  abloese: number;
  /** Nummer des Spieltags, vor/an dem man sich einig wurde. */
  tag: number;
  /** Schon gebucht (nach dem Fenster) oder erst zugesagt. */
  vollzogen: boolean;
};

export type KlubAnzeige = { id: string; name: string; land: string | null; logo: string | null };

/** Klubname und Logo, auch fuer Klubs im Ausland. */
export function klubAnzeige(saison: Saison, id: string): KlubAnzeige {
  const eigen = saison.klubs.get(id) ?? saison.andere.get(id);
  if (eigen) return { id, name: eigen.name, land: null, logo: eigen.bild.src };
  const fremd = weltKlub(id);
  const land = fremd ? (weltKontinente(saison.gameState).find((k) => k.id === fremd.kontinent)?.name ?? null) : null;
  return { id, name: fremd?.name ?? id, land, logo: fremd ? auslandLogoUrl(id) : null };
}

export function spielerBild(saison: Saison, id: string): { src: string | null; initialen: string } {
  const s = saison.spieler(id);
  if (s) return { src: s.bild.src, initialen: s.bild.initialen };
  const p = saison.gameState.players.find((x) => x.id === id);
  if (!p) return { src: null, initialen: "?" };
  const m = getPlayerPortraitMediaModel(p);
  return { src: m.previewSrc ?? m.src, initialen: m.initials };
}

const cache = new WeakMap<Saison, FesterWechsel[]>();

/** Alle Wechsel der Saison, je Spieler und Verkaeufer einmal, groesste Abloese zuerst. */
export function festeWechsel(saison: Saison): FesterWechsel[] {
  const schon = cache.get(saison);
  if (schon) return schon;
  const gs = saison.gameState;
  const seasonId = gs.season.id;
  const nrVon = (matchdayId: string | null | undefined) => {
    const i = gs.season.matchdayIds.indexOf(matchdayId ?? "");
    return i < 0 ? null : i + 1;
  };
  const je = new Map<string, FesterWechsel>();
  const dazu = (w: FesterWechsel) => {
    const schluessel = `${w.spielerId}|${w.vonId ?? ""}`;
    const alt = je.get(schluessel);
    // Der Tag der Einigung bleibt, auch wenn der Wechsel spaeter gebucht wird.
    je.set(schluessel, alt ? { ...w, tag: Math.min(alt.tag, w.tag), vollzogen: alt.vollzogen || w.vollzogen } : w);
  };
  for (const a of gs.seasonState.angebote ?? []) {
    if (a.seasonId !== seasonId || (a.status !== "angenommen" && a.status !== "ausgefuehrt")) continue;
    const tag = nrVon(a.aktualisiertAm ?? a.gestelltAm);
    if (tag == null) continue;
    dazu({ spielerId: a.playerId, vonId: a.verkaeuferTeamId, zuId: a.kaeuferTeamId, abloese: a.preis ?? a.betrag, tag, vollzogen: a.status === "ausgefuehrt" });
  }
  for (const a of gs.seasonState.auslandsAngebotListe ?? []) {
    if (a.seasonId !== seasonId || (a.status !== "angenommen" && a.status !== "vollzogen")) continue;
    dazu({ spielerId: a.playerId, vonId: a.teamId, zuId: a.kaeuferId, abloese: a.betrag, tag: Math.max(1, a.entschiedenSpieltag ?? a.erstelltSpieltag), vollzogen: a.status === "vollzogen" });
  }
  // Was nur in der Historie steht (Vereinslose, Direktkauf im Fenster). Auffuellungen beim Draft und Nachwuchs sind kein Wechsel.
  for (const t of gs.transferHistory ?? []) {
    if (t.seasonId !== seasonId || t.transferType === "contract_exit" || t.aufloesung) continue;
    if (t.source === "ai_roster_fill" || t.source === "ai_nachwuchs") continue;
    const tag = nrVon(t.matchdayId);
    const zuId = t.toTeamId ?? t.zielKlubId ?? null;
    if (tag == null || !zuId) continue;
    // Ohne alten Klub (Nachkauf nach dem Draft, Vereinslose) ist es kein Wechsel von Klub zu Klub.
    const vonId = t.fromTeamId;
    if (!vonId) continue;
    // Kauf und Verkauf desselben Wechsels stehen zweimal in der Historie.
    const doppelt = [...je.values()].some((w) => w.spielerId === t.playerId && (w.zuId === zuId || w.vonId === vonId));
    if (doppelt) {
      for (const [k, w] of je) if (w.spielerId === t.playerId && w.zuId === zuId) je.set(k, { ...w, vollzogen: true });
      continue;
    }
    dazu({ spielerId: t.playerId, vonId, zuId, abloese: t.fee, tag, vollzogen: true });
  }
  const aus = [...je.values()].sort((a, b) => b.abloese - a.abloese || a.tag - b.tag || a.spielerId.localeCompare(b.spielerId));
  cache.set(saison, aus);
  return aus;
}

/** Nur was bis Spieltag `nr` bekannt war. */
export function wechselBis(saison: Saison, nr: number): FesterWechsel[] {
  return festeWechsel(saison).filter((w) => w.tag <= nr);
}
