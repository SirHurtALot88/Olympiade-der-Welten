/**
 * KARTEN UND SPERREN NACH DEM SPIEL (16.12., Chris): das Liga-Nachspiel der Schiedsrichter-Karten aus Zeitfahren und TDM.
 *
 * WAS ES TUT: Karten (Gelb, Zeitstrafe, Rot), die der Schiri im Spiel gezeigt hat, werden beim Buchen des Spieltags je Spieler im Spielstand verbucht
 * (`seasonState.kartenKonto`): Karriere, je Saison, offene Gelbe. Daraus folgt die Sperre (Chris 16.12.): ROT = 1 SPIELTAG SPERRE, 5 GELBE = 1 SPIELTAG SPERRE.
 * Eine Zeitstrafe ist die zweite Stufe der Gelben und zaehlt fuer die 5-Gelbe-Regel wie eine Gelbe. Die offenen Gelben verfallen mit dem Saisonwechsel.
 * Ein Spieler hat je Spieltag hoechstens EINE Sperre (Rot und fuenfte Gelbe am selben Tag sind ein Spieltag, nicht zwei).
 *
 * WIRKUNG: gesperrt heisst nicht einsetzbar, genau wie verletzt (Mensch, KI, Auto-Auffuellen, Wertung): `getPlayerAvailabilityView` fragt `sperreFuer`
 * und setzt `isUnavailable`; die Anzeige sagt „Gesperrt“, nicht „Verletzt“. Geldstrafen nur unter der Regel `kartenStrafen` (Chris 29.12., `karten-strafe-buchung.ts`), kein Punktabzug, nichts an der Wertung der Disziplin.
 * Training und Moral laufen weiter (der Spieler ist nicht verletzt).
 *
 * GEZEIGT = GEBUCHT, STEMPEL: gebucht wird nur an Spieltagen, an denen der Stempel `schiriRegel` gilt (`schiriAktivFuer`); ohne Karten im Spielstand gibt es keine Sperre.
 * Rueckweg `OLY_SCHIRI=alt` (neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel). Reine Funktionen, keine Prozessvariable.
 *
 * WEG DER DATEN: Motor (Zeitfahren 61-14, TDM 82-05) liefert als Nachlese `karten` (Namen) -> Headless-Runner loest Namen zu Spieler-IDs auf -> Preview-Zeile
 * `karten` -> `bucheKartenNachSpieltag` in der Apply-Kette (neben der Beziehungs-Buchung). Idempotent je Spieltag und Disziplin.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheKartenStrafen, type StrafenZeile } from "@/lib/resolve/karten-strafe-buchung";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";

export type KartenArt = "gelb" | "zeit" | "rot";

/** Eine Karte, einem Spieler zugeordnet (IDs, nicht Namen). `vorfall` ist die Art des Vergehens (Zeitfahren: raus/sturz/abprall; TDM: camp/heiler/falle). */
export type Karte = {
  art: KartenArt;
  /** KEINE Karte: der Motor meldet, dass im Spiel der Beutel gewandert ist (`beutelAusProtokoll`, Regel `bestechung`). */
  beutel?: boolean;
  /** Aus dem harten Spiel (Dirty Sport), s. `hartKartenAusProtokoll`. */
  hart?: boolean;
  spielerId: string;
  teamId?: string | null;
  gegnerId?: string | null;
  vorfall?: string | null;
};

export type KartenKonto = NonNullable<GameState["seasonState"]["kartenKonto"]>;
export type KartenSperre = KartenKonto["sperren"][number];
export type KartenZaehler = { gelb: number; zeit: number; rot: number };

/** Fuenf Gelbe (Gelb oder Zeitstrafe) sind ein Spieltag Sperre (Chris 16.12.). */
export const GELBE_FUER_SPERRE = 5;

export const leerZaehler = (): KartenZaehler => ({ gelb: 0, zeit: 0, rot: 0 });
export const leeresKartenKonto = (): KartenKonto => ({ version: 1, spieler: {}, sperren: [], gebucht: [] });

/** Schluessel der schon gebuchten Karten: Saison, Spieltag, Disziplin. */
export const kartenGebuchtSchluessel = (seasonId: string, matchdayId: string, disziplinId: string) => `${seasonId}:${matchdayId}:${disziplinId}`;

type RohKarte = { art?: unknown; a?: unknown; b?: unknown; vorfall?: unknown };
const ROH_ART: Record<string, KartenArt> = { gelb: "gelb", zeit: "zeit", rot: "rot" };

/**
 * Wandelt das rohe Protokoll des Motors (Namen) in Karten (IDs). `idVonName` liefert Spieler-ID und Team (oder `null`, wenn der Name nicht eindeutig ist: dann wird nicht geraten,
 * die Karte faellt weg). Unbekannte Arten fallen weg. `a` ist der Bestrafte, `b` das Opfer (darf fehlen).
 */
export function kartenAusProtokoll(
  roh: unknown,
  idVonName: (name: string) => { playerId: string; teamId: string | null } | null,
): Karte[] {
  if (!Array.isArray(roh)) return [];
  const aus: Karte[] = [];
  for (const zeile of roh as Array<RohKarte | null>) {
    if (!zeile || typeof zeile !== "object") continue;
    const art = typeof zeile.art === "string" ? ROH_ART[zeile.art] : undefined;
    if (!art || typeof zeile.a !== "string") continue;
    const taeter = idVonName(zeile.a);
    if (!taeter) continue;
    const opfer = typeof zeile.b === "string" ? idVonName(zeile.b) : null;
    aus.push({
      art,
      spielerId: taeter.playerId,
      teamId: taeter.teamId,
      gegnerId: opfer && opfer.playerId !== taeter.playerId ? opfer.playerId : null,
      vorfall: typeof zeile.vorfall === "string" ? zeile.vorfall : null,
    });
  }
  return aus;
}

/**
 * KARTEN AUS DEM HARTEN SPIEL (29.12., zur Regel `einsatzPp`): die Zaehler je Figur aus dem Dirty-Sport-Kern (`window.__olyDsKartenLesen`) als einzelne Karten.
 * `hart` markiert sie bis zum Vorlauf, der sie nur mit aktiver Regel durchlaesst (`lib/battle/arena-vorlauf-service.ts`).
 */
export function hartKartenAusProtokoll(roh: unknown, idVonName: (name: string) => { playerId: string; teamId: string | null } | null): Karte[] {
  if (!Array.isArray(roh)) return [];
  const zeilen: RohKarte[] = [];
  for (const z of roh as Array<Partial<Record<"name" | KartenArt, unknown>> | null>) {
    if (!z || typeof z.name !== "string") continue;
    for (const art of ["gelb", "zeit", "rot"] as const) for (let i = 0; i < Number(z[art] ?? 0); i += 1) zeilen.push({ art, a: z.name });
  }
  return kartenAusProtokoll(zeilen, idVonName).map((karte) => ({ ...karte, hart: true }));
}

/** Im Spiel bestochen: die Zeilen mit `beutel` aus dem Dirty-Sport-Kern als Merker-Eintraege (keine Karte, nichts im Kartenkonto). */
export function beutelAusProtokoll(roh: unknown, idVonName: (name: string) => { playerId: string; teamId: string | null } | null): Karte[] {
  if (!Array.isArray(roh)) return [];
  const zeilen = (roh as Array<{ name?: unknown; beutel?: unknown } | null>).filter((z) => Boolean(z?.beutel)).map((z) => ({ art: "gelb", a: z!.name }));
  return kartenAusProtokoll(zeilen, idVonName).map((karte) => ({ ...karte, beutel: true }));
}

/** Prueft ein durchgereichtes Feld (Vorlauf-Ablage, Preview) und gibt nur wohlgeformte Karten zurueck. */
export function leseKarten(roh: unknown): Karte[] {
  if (!Array.isArray(roh)) return [];
  const aus: Karte[] = [];
  for (const z of roh as Array<Partial<Karte> | null>) {
    if (!z || typeof z !== "object") continue;
    if (!z.art || !(z.art in ROH_ART) || typeof z.spielerId !== "string") continue;
    aus.push({
      art: z.art,
      spielerId: z.spielerId,
      teamId: typeof z.teamId === "string" ? z.teamId : null,
      gegnerId: typeof z.gegnerId === "string" ? z.gegnerId : null,
      vorfall: typeof z.vorfall === "string" ? z.vorfall : null,
      ...(z.beutel ? { beutel: true } : {}),
    });
  }
  return aus;
}

type SpielerKonto = KartenKonto["spieler"][string];
const leerSpieler = (): SpielerKonto => ({ karriere: leerZaehler(), saisons: {}, gelbOffen: 0, gelbOffenSaisonId: null, sperren: 0 });

export type KartenBuchungsKontext = {
  seasonId: string;
  matchdayId: string;
  disziplinId: string;
  /** Der Spieltag nach dem gebuchten (laut Spielplan der Saison) oder `null` am Saisonende: dann gilt die Sperre am ersten Spieltag der naechsten Saison. */
  naechsterSpieltagId: string | null;
};

/**
 * BUCHT die Karten EINER Disziplin eines Spieltags ins Konto. Rein. Eine Sperre je Spieler und Spieltag (Rot vor fuenfter Gelber).
 * Wer schon eine Sperre fuer denselben Folgespieltag hat, bekommt keine zweite.
 */
export function bucheKartenListe(konto: KartenKonto, karten: readonly Karte[], kontext: KartenBuchungsKontext): { konto: KartenKonto; neueSperren: KartenSperre[] } {
  const spieler: KartenKonto["spieler"] = { ...konto.spieler };
  const sperren: KartenSperre[] = [...konto.sperren];
  const neue: KartenSperre[] = [];
  const sperreSaisonId = kontext.naechsterSpieltagId ? kontext.seasonId : null;
  const sperreAm = (spielerId: string) => sperren.some((s) => s.spielerId === spielerId && s.sperreSaisonId === sperreSaisonId && s.sperreMatchdayId === kontext.naechsterSpieltagId && s.gebuchtSaisonId === kontext.seasonId);
  const neueSperre = (spielerId: string, grund: "rot" | "gelb5") => {
    if (sperreAm(spielerId)) return false;
    const s: KartenSperre = {
      spielerId,
      grund,
      gebuchtSaisonId: kontext.seasonId,
      gebuchtMatchdayId: kontext.matchdayId,
      sperreSaisonId,
      sperreMatchdayId: kontext.naechsterSpieltagId,
    };
    sperren.push(s);
    neue.push(s);
    return true;
  };
  // Erst alle Zaehler, dann die Sperren: Rot hat Vorrang vor der fuenften Gelben, auch wenn die Gelbe in der Liste zuerst steht.
  const gelbeSperrenOffen: string[] = [];
  for (const karte of karten) {
    const alt = spieler[karte.spielerId] ?? leerSpieler();
    const saisonStand = alt.saisons[kontext.seasonId] ?? leerZaehler();
    const karriere = { ...alt.karriere };
    const saison = { ...saisonStand };
    let gelbOffen = alt.gelbOffenSaisonId === kontext.seasonId ? alt.gelbOffen : 0;
    const sperrenAnzahl = alt.sperren;
    if (karte.art === "rot") {
      karriere.rot++;
      saison.rot++;
    } else {
      if (karte.art === "gelb") {
        karriere.gelb++;
        saison.gelb++;
      } else {
        karriere.zeit++;
        saison.zeit++;
      }
      gelbOffen++;
      if (gelbOffen >= GELBE_FUER_SPERRE) {
        gelbOffen -= GELBE_FUER_SPERRE;
        gelbeSperrenOffen.push(karte.spielerId);
      }
    }
    spieler[karte.spielerId] = { karriere, saisons: { ...alt.saisons, [kontext.seasonId]: saison }, gelbOffen, gelbOffenSaisonId: kontext.seasonId, sperren: sperrenAnzahl };
  }
  const zaehle = (spielerId: string) => {
    const s = spieler[spielerId];
    if (s) spieler[spielerId] = { ...s, sperren: s.sperren + 1 };
  };
  for (const karte of karten) if (karte.art === "rot" && neueSperre(karte.spielerId, "rot")) zaehle(karte.spielerId);
  for (const spielerId of gelbeSperrenOffen) if (neueSperre(spielerId, "gelb5")) zaehle(spielerId);
  return { konto: { ...konto, spieler, sperren }, neueSperren: neue };
}

/** Was `bucheKartenNachSpieltag` aus dem gerechneten Spieltag liest (Teilmenge von `LegacyMatchdayResolvePreview`). */
export type KartenSpieltagQuelle = {
  disciplinePreviews: ReadonlyArray<{ disciplineId: string; disciplineSide: "d1" | "d2"; karten?: readonly Karte[] | null }>;
};

type KartenBuchbar = Pick<GameState, "seasonState" | "season" | "teams" | "players" | "rosters"> & { scenarioMeta?: { gameMode?: string | null } | null };

/**
 * SPIELTAG BUCHEN (aus der Apply-Kette in `lib/resolve/legacy-matchday-result-apply-service.ts`): bucht die Karten der NEU geschriebenen Seiten dieses Spieltags.
 * Idempotent (`gebucht`), ohne aktiven Stempel `schiriRegel` dieselbe Referenz zurueck. Raeumt erledigte Sperren und Schluessel aelterer Saisons ab.
 */
export function bucheKartenNachSpieltag<T extends KartenBuchbar>(gameState: T, quelle: KartenSpieltagQuelle, matchdayId: string, seiten: ReadonlyArray<"d1" | "d2">): T {
  const zeilen = quelle.disciplinePreviews.filter((d) => seiten.includes(d.disciplineSide) && (d.karten?.length ?? 0) > 0);
  if (zeilen.length === 0) return gameState;
  if (!schiriAktivFuer(gameState, matchdayId)) return gameState;
  const seasonId = gameState.season.id;
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.indexOf(matchdayId);
  const naechsterSpieltagId = index >= 0 ? (ids[index + 1] ?? null) : null;
  let konto: KartenKonto = gameState.seasonState.kartenKonto ?? leeresKartenKonto();
  const gebucht = new Set((konto.gebucht ?? []).filter((k) => k.startsWith(`${seasonId}:`)));
  let veraendert = false;
  const strafen: StrafenZeile[] = [];
  for (const zeile of zeilen) {
    const schluessel = kartenGebuchtSchluessel(seasonId, matchdayId, zeile.disciplineId);
    if (gebucht.has(schluessel)) continue;
    const karten = leseKarten(zeile.karten).filter((k) => !k.beutel);
    if (karten.length === 0) continue;
    strafen.push({ disziplinId: zeile.disciplineId, karten, kontoVorher: konto });
    konto = bucheKartenListe(konto, karten, { seasonId, matchdayId, disziplinId: zeile.disciplineId, naechsterSpieltagId }).konto;
    gebucht.add(schluessel);
    veraendert = true;
  }
  if (!veraendert) return gameState;
  // Aufraeumen: was schon abgesessen ist (Spieltag liegt vor dem gebuchten) oder aus einer fruehen Saison stammt, fliegt aus der Liste; der Zaehler `sperren` bleibt.
  // Abgesessen ist die Sperre des gebuchten Spieltags erst mit Disziplin 2: nach Disziplin 1 allein laeuft der Spieltag noch, und der Gesperrte
  // waere sonst fuer Disziplin 2 wieder einsetzbar (und der Arena-Vorlauf passte nicht mehr).
  const erledigtBis = seiten.includes("d2") ? index : index - 1;
  const sperren = konto.sperren.filter((s) => {
    if (s.sperreSaisonId === null) return s.gebuchtSaisonId === seasonId;
    if (s.sperreSaisonId !== seasonId) return false;
    const i = ids.indexOf(s.sperreMatchdayId ?? "");
    return i < 0 || i > erledigtBis;
  });
  const mitKonto = { ...gameState, seasonState: { ...gameState.seasonState, kartenKonto: { ...konto, sperren, gebucht: [...gebucht] } } };
  return bucheKartenStrafen(mitKonto, matchdayId, strafen);
}

/**
 * IST DER SPIELER AN DIESEM SPIELTAG GESPERRT? Die Frage der Verfuegbarkeit (`getPlayerAvailabilityView`). Liefert die Sperre oder `null`.
 * Ein Uebertrag vom Saisonende gilt am ERSTEN Spieltag der Folgesaison. Ohne Kartenkonto im Spielstand immer `null` (Stempel aus, kein Eintrag).
 */
export function sperreFuer(gameState: Pick<GameState, "seasonState" | "season">, spielerId: string, matchdayId: string): KartenSperre | null {
  const sperren = gameState.seasonState?.kartenKonto?.sperren;
  if (!sperren || sperren.length === 0) return null;
  const ids = gameState.season?.matchdayIds ?? [];
  for (const s of sperren) {
    if (s.spielerId !== spielerId) continue;
    if (s.sperreSaisonId !== null) {
      if (s.sperreSaisonId === gameState.season.id && s.sperreMatchdayId === matchdayId) return s;
    } else if (s.gebuchtSaisonId !== gameState.season.id && ids[0] === matchdayId) {
      return s;
    }
  }
  return null;
}

/** Karten eines Spielers fuer die Akte und das Rekordbuch (reine Anzeige, liest nur das Konto). `null`, solange er nie eine Karte hatte. */
export type KartenSicht = {
  karriere: KartenZaehler;
  saison: KartenZaehler | null;
  gelbOffen: number;
  sperren: number;
  gesperrtNaechster: boolean;
};

export function kartenSichtVon(gameState: Pick<GameState, "seasonState" | "season">, spielerId: string, naechsterSpieltagId?: string | null): KartenSicht | null {
  const s = gameState.seasonState?.kartenKonto?.spieler?.[spielerId];
  if (!s) return null;
  const k = s.karriere;
  if (k.gelb + k.zeit + k.rot === 0) return null;
  return {
    karriere: { ...k },
    saison: s.saisons[gameState.season.id] ? { ...s.saisons[gameState.season.id] } : null,
    gelbOffen: s.gelbOffenSaisonId === gameState.season.id ? s.gelbOffen : 0,
    sperren: s.sperren,
    gesperrtNaechster: naechsterSpieltagId ? sperreFuer(gameState, spielerId, naechsterSpieltagId) !== null : false,
  };
}
