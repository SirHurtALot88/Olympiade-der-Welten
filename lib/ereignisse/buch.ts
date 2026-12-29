/**
 * Lesezugriffe aufs Ereignisbuch. Bewusst ohne Abhaengigkeiten auf Moral, Vorstand oder Arena,
 * damit diese Rechenwege hier lesen duerfen, ohne Import-Ringe zu bilden.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { EreignisBuch, EreignisEintrag } from "@/lib/ereignisse/typen";

/** Nach so vielen Spieltagen ist ein Moral-Ereignis verblasst (linear). */
export const EREIGNIS_MORAL_DAUER = 8;

type Quelle = { seasonState?: { seasonId?: string; ereignisBuch?: EreignisBuch | null } | null; season?: { id?: string; matchdayIds?: string[] } | null; matchdayState?: { matchdayId?: string } | null };

export function ereignisEintraege(gameState: Quelle | null | undefined): EreignisEintrag[] {
  return gameState?.seasonState?.ereignisBuch?.eintraege ?? [];
}

export function aktuelleSaisonId(gameState: Quelle): string {
  return gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
}

/** Laufender Spieltag, 1-basiert (1, wenn unbekannt). */
export function aktuellerSpieltag(gameState: Quelle): number {
  const index = gameState.season?.matchdayIds?.indexOf(gameState.matchdayState?.matchdayId ?? "") ?? -1;
  return index >= 0 ? index + 1 : 1;
}

export function istOffen(eintrag: EreignisEintrag): boolean {
  return eintrag.art !== "bericht" && !eintrag.antwort;
}

/** Offene Pflicht-Briefe der genannten Teams (sperren „Weiter“ fuer deren Manager). */
export function offenePflichtBriefe(gameState: Quelle, teamIds: Iterable<string>): EreignisEintrag[] {
  const teams = new Set(teamIds);
  const saison = aktuelleSaisonId(gameState);
  return ereignisEintraege(gameState).filter((e) => e.pflicht && istOffen(e) && e.seasonId === saison && teams.has(e.teamId));
}

/** Aktuelle Moral-Punkte eines Spielers aus Ereignissen dieser Saison (linear verblassend). */
export function ereignisMoralPunkte(gameState: Quelle, playerId: string): number {
  const eintraege = gameState.seasonState?.ereignisBuch?.eintraege;
  if (!eintraege?.length) return 0;
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  let summe = 0;
  const zaehle = (punkte: number, spieltag: number) => {
    const alter = Math.max(0, heute - spieltag);
    if (alter < EREIGNIS_MORAL_DAUER) summe += punkte * (1 - alter / EREIGNIS_MORAL_DAUER);
  };
  for (const e of eintraege) {
    if (e.seasonId !== saison) continue;
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art === "moral" && f.spielerIds.includes(playerId)) zaehle(f.punkte, e.antwort!.spieltag);
    }
    const z = e.zusage;
    if (z && z.spielerId === playerId && z.geschlossenSpieltag != null) {
      if (z.status === "gehalten") zaehle(z.gehalten, z.geschlossenSpieltag);
      if (z.status === "gebrochen") zaehle(z.gebrochen, z.geschlossenSpieltag);
    }
  }
  return Math.round(summe * 10) / 10;
}

/**
 * Die Merkliste aus einem Kabinen-Brief (S36) ist kein Wort: sie zaehlt nie als gehalten oder gebrochen. Die angekuendigte Moral bleibt.
 * Wird beim Lesen geprueft, gilt also auch fuer schon gespeicherte Zusagen.
 */
export function istMerkliste(zusage: EreignisEintrag["zusage"]): boolean {
  return zusage?.kabine?.art === "holen" && zusage.kabine.ziel === "angebot";
}

/** Davon aus gebrochenen Zusagen (verblasst wie oben): damit die Akte „Wortbruch“ nennen kann. */
export function wortbruchMoralPunkte(gameState: Quelle, playerId: string): number {
  const eintraege = ereignisEintraege(gameState);
  if (!eintraege.length) return 0;
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  const gebrochen = new Set(eintraege.filter((e) => e.zusage?.status === "gebrochen" && !istMerkliste(e.zusage)).map((e) => `${e.id}:nachtrag`));
  let summe = 0;
  const zaehle = (punkte: number, spieltag: number) => {
    const alter = Math.max(0, heute - spieltag);
    if (punkte < 0 && alter < EREIGNIS_MORAL_DAUER) summe += punkte * (1 - alter / EREIGNIS_MORAL_DAUER);
  };
  for (const e of eintraege) {
    if (e.seasonId !== saison) continue;
    // Kabinen-Versprechen buchen den Bruch ueber ihren Nachtrag, alle anderen an der Zusage selbst.
    if (gebrochen.has(e.id)) for (const f of e.antwort?.wirkung ?? []) if (f.art === "moral" && f.spielerIds.includes(playerId)) zaehle(f.punkte, e.antwort!.spieltag);
    const z = e.zusage;
    if (z && z.spielerId === playerId && z.status === "gebrochen" && z.geschlossenSpieltag != null) zaehle(z.gebrochen, z.geschlossenSpieltag);
  }
  return Math.round(summe * 10) / 10;
}

/**
 * Moral-Punkte, die Ereignisse seit der letzten Fortschreibung (also am laufenden Spieltag) gebucht haben, und der Brief mit dem groessten Abzug.
 * Fuer die Meldung „Moral gekippt“: die gespeicherten Gruende kennen diese Antworten noch nicht.
 */
export function ereignisMoralSeitSpieltag(gameState: Quelle, playerId: string): { punkte: number; titel: string | null; marketingAktion: boolean } {
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  let punkte = 0;
  let schlimmster: { punkte: number; titel: string; marketingAktion: boolean } | null = null;
  const zaehle = (p: number, e: { titel: string; katalogNr: string }) => {
    punkte += p;
    if (p < 0 && (!schlimmster || p < schlimmster.punkte)) schlimmster = { punkte: p, titel: e.titel, marketingAktion: e.katalogNr.startsWith("MA-") };
  };
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId !== saison) continue;
    if (e.antwort?.spieltag === heute) for (const f of e.antwort.wirkung) if (f.art === "moral" && f.spielerIds.includes(playerId)) zaehle(f.punkte, e);
    const z = e.zusage;
    if (z && z.spielerId === playerId && z.geschlossenSpieltag === heute && (z.status === "gehalten" || z.status === "gebrochen")) zaehle(z[z.status], e);
  }
  const w = schlimmster as { titel: string; marketingAktion: boolean } | null;
  return { punkte: Math.round(punkte * 10) / 10, titel: w?.titel ?? null, marketingAktion: w?.marketingAktion ?? false };
}

/** Vertrauens-Punkte eines Teams aus Ereignissen dieser Saison. */
export function ereignisVertrauenPunkte(gameState: Quelle, teamId: string): number {
  const saison = aktuelleSaisonId(gameState);
  let summe = 0;
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId !== saison || e.teamId !== teamId) continue;
    for (const f of e.antwort?.wirkung ?? []) if (f.art === "vertrauen") summe += f.punkte;
    if (e.wette?.art === "rang" && e.wette.status !== "offen") summe += e.wette[e.wette.status];
  }
  return Math.round(summe * 100) / 100;
}

/** Vorschuss-Raten dieser Saison, die noch zurueckkommen (`zahleVorschussZurueck` bucht sie je Spieltag). Gleiche Rundung wie dort. */
export function offeneVorschussRaten(gameState: Quelle, teamId: string, seasonId = aktuelleSaisonId(gameState)): Array<{ spieltag: number; betrag: number }> {
  const offen: Array<{ spieltag: number; betrag: number }> = [];
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId !== seasonId || e.teamId !== teamId) continue;
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art !== "vorschuss") continue;
      const bis = (n: number) => Math.round(((f.betrag * n) / f.raten) * 100) / 100;
      for (let n = (e.zurueck ?? 0) + 1; n <= f.raten; n += 1) offen.push({ spieltag: e.antwort!.spieltag + n - 1, betrag: Math.round((bis(n) - bis(n - 1)) * 100) / 100 });
    }
  }
  return offen;
}

/** Kassen-Saldo aus beantworteten Briefen einer Saison je Team (negativ = ausgegeben). Eine Quelle fuer Kontoauszug, GuV und Abstimmung. */
export function ereignisKasseJeTeam(gameState: Quelle, seasonId = aktuelleSaisonId(gameState)): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId !== seasonId) continue;
    for (const f of e.antwort?.wirkung ?? []) {
      if (f.art === "kasse") map.set(e.teamId, Math.round(((map.get(e.teamId) ?? 0) - f.betrag) * 100) / 100);
    }
  }
  return map;
}

export function mitEreignisBuch<T extends GameState>(gameState: T, eintraege: EreignisEintrag[]): T {
  return { ...gameState, seasonState: { ...gameState.seasonState, ereignisBuch: { ...gameState.seasonState.ereignisBuch, version: 1, eintraege } } };
}

/**
 * SAISONWECHSEL: das Buch behaelt nur die ablaufende Saison (Gewoehnung, „So antwortete die Liga“) und merkt sich den alten Weltfaktor.
 * Offene Briefe bleiben stehen und werden beim ersten Spieltag abgeschlossen. Ohne Buch und ohne Faktor bleibt alles, wie es war.
 */
export function ereignisBuchNachSaisonwechsel(
  buch: EreignisBuch | null | undefined,
  alteSaisonId: string,
  neueSaisonId: string,
  alterFaktor: number | null | undefined,
  alterAusblick?: number | null,
): EreignisBuch | null {
  if (!buch && alterFaktor == null) return null;
  return {
    version: 1,
    eintraege: (buch?.eintraege ?? []).filter((e) => e.seasonId === alteSaisonId),
    weltfaktorVorsaison: alterFaktor == null ? null : { seasonId: neueSaisonId, factor: alterFaktor },
    ausblickVorsaison: alterAusblick == null ? null : { seasonId: neueSaisonId, wert: alterAusblick },
  };
}

/** Erste oder zweite Saisonhaelfte. Steht hier, weil die Anzeige sie braucht: `takt.ts` und die Kataloge laufen nur auf dem Server. */
export function halbserieVon(spieltag: number, laenge: number): 1 | 2 {
  return spieltag <= Math.floor(laenge / 2) ? 1 : 2;
}
