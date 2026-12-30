/**
 * SPONSOREN MIT STERNEN: DIE DREI ANGEBOTE EINES TEAMS UND DIE WAHL DER KI (07.12., Konzept 3.2, 5.3, 8).
 *
 * Mit Stempel `sponsorLos` (23.12.) sind die Sterne aller drei Angebote einzeln ausgelost (`losSterne`, Tabelle `SPONSOR_LOS_CHANCEN`); die Kennungen
 * sicher / eigen / oben bezeichnen dann nur noch den Platz (wenigste bis meiste Sterne). Ein Angebot ueber der Ruf-Stufe sucht wie bisher "oben" nach
 * dem Blick. Ohne den Stempel:
 *
 *   sicher   Marke mit Ruf-Stufe - 1 Sternen (mindestens 1)
 *   eigen    Marke auf der eigenen Ruf-Stufe
 *   oben     Marke mit Ruf-Stufe + 1 (hoechstens 5), deren Blick zur staerksten Seite des Teams passt
 *
 * Marken suchen ihre Farbe: "sicher" und "eigen" bevorzugen eine Hausfarbe unter den zwei staerksten Farben des Teams, die drei Angebote haben nach
 * Moeglichkeit drei verschiedene Hausfarben, keine Marke wird in derselben Runde zweimal angeboten, die Marke des auslaufenden Vertrags kehrt
 * (passt ihre Stufe) als Verlaengerung wieder. Kein Wurf: Gleichstand entscheidet ein fester Hash aus Saison, Team und Marke.
 *
 * Mensch und KI waehlen aus DENSELBEN Angeboten mit denselben Konditionen (`sterneAngebotRechnung`); die KI waehlt nach `kiAngebotWert`.
 */
import type { GameState, SponsorArchetype, SponsorOffer, SponsorRarity, SponsorTermSeasons } from "@/lib/data/olyDataTypes";
import { getSponsorBrandParentById, SPONSOR_BRAND_PARENTS } from "@/lib/sponsor/sponsor-brand-parents";
import { getRecentSponsorParentIds } from "@/lib/sponsor/sponsor-contract-lifecycle";
import { sponsorLosFuer, sponsorLosSaat } from "@/lib/resolve/sponsor-los";
import { sponsorTreueAktivFuer } from "@/lib/resolve/sponsor-treue";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { gueltigerSponsorStempel } from "@/lib/resolve/sponsor-regel";
import { kiBonusGewicht, SPONSOR_VERTRAGSFORM, vertragsformenVerteilen, vertragsformSternfaktor } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { kiTypGewicht, mitBoden, mitLeistung, sponsorTypenVerteilen, sponsorTypWerte } from "@/lib/sponsors/sponsor-typen-modell";
import { sponsorTypenAktivFuer, sponsorTypLage } from "@/lib/sponsors/sponsor-typen-spielstand";
import { sponsorSternGewichtFuer } from "@/lib/resolve/sponsor-sterne-gewicht";
import { profilMitBetraegen, vertragsformBasis, vertragsformGilt } from "@/lib/sponsors/sponsor-vertragsform-spielstand";
import { SPONSOR_MARKEN_STERNE } from "@/lib/sponsors/sponsor-marken-sterne";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import {
  BLICK_LABEL,
  SPONSOR_STERNE,
  angebotsSterne,
  grundMitSockelPlus,
  kiAngebotWert,
  kiLaufzeitSterne,
  kiVertragsartSterne,
  kiZweiteFarbe,
  losSterne,
  r1,
  sterneErwartung,
  sterneGarantie,
  sterneKonditionen,
  sterneMaximum,
  sterneProfil,
  treueBonusSterne,
  vertragsformZielTyp,
  zielTypFuer,
  type SterneKonditionen,
} from "@/lib/sponsors/sponsor-sterne-modell";
import { farbStaerkeAlle, philosophieVon, rufFuer, sponsorRisiko, staerksteSeite } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { berechneErwartungsraenge, istErsteSaison, ligaGroesseVon, treueSaisonsFuerMarke } from "@/lib/sponsors/sponsor-topf-eingaben";
import { SPONSOR_FARBE_LABEL, SPONSOR_TOPF } from "@/lib/sponsors/sponsor-topf-modell";
import type { SponsorAngebotsStufe, SponsorFarbe, SponsorSterne, SponsorSterneProfil, SponsorVertragsart, SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

const RARITY: Record<SponsorSterne, SponsorRarity> = { 1: "gewöhnlich", 2: "gewöhnlich", 3: "magisch", 4: "selten", 5: "legendär" };
const ARCHETYP: Record<SponsorAngebotsStufe, SponsorArchetype> = { sicher: "security", eigen: "identity", oben: "performance" };
export const ANGEBOTS_REIHENFOLGE: readonly SponsorAngebotsStufe[] = ["sicher", "eigen", "oben"];

function warumText(input: {
  stufe: SponsorAngebotsStufe;
  /** Nur bei ausgelosten Angeboten: Sterne der Marke minus Ruf-Stufe des Teams. */
  abstand: number | null;
  hausfarbe: SponsorFarbe;
  blick: SponsorSterneProfil["blick"];
  reihenfolge: readonly SponsorFarbe[];
  philosophieWert: Record<SponsorFarbe, number>;
  ligaGroesse: number;
  farbRang: number;
  verlaengerung: boolean;
}): string {
  if (input.verlaengerung) return "Dein bisheriger Sponsor möchte verlängern: jede weitere Saison zählt als Treue.";
  const platz = input.reihenfolge.indexOf(input.hausfarbe);
  // Ausgeschrieben, damit „POW“ auch im Postfach verständlich ist (23.12.).
  const F = farbName(input.hausfarbe);
  const farbe =
    platz === 0
      ? `${F} ist deine stärkste Farbe (Platz ${Math.round(input.farbRang)} der Liga)`
      : platz === 1
        ? `${F} ist deine zweitstärkste Farbe`
        : `${F} ist eine deiner schwächeren Farben`;
  if (input.abstand != null ? input.abstand > 0 : input.stufe === "oben") return `Kommt wegen deiner Stärke bei ${BLICK_LABEL[input.blick]}. ${farbe}.`;
  if (platz <= 1) return `Passt zu deiner Philosophie: ${farbe}.`;
  if (input.abstand != null && input.abstand < 0) return `Eine kleinere Marke klopft an; ${farbe}.`;
  return `Eine solide Marke deiner Klasse; ${farbe}.`;
}

/** Dieselbe Messgröße = dasselbe Ziel, egal mit welcher Zahl; der Farbplatz zählt je Farbe. */
export function zielSchluessel(zielTyp: SponsorZielTyp, hausfarbe: SponsorFarbe): string {
  return zielTyp === "farbplatz" ? `farbplatz:${hausfarbe}` : zielTyp;
}

/**
 * Welche Angebote ein anderes Ziel bekommen, damit keine zwei dasselbe haben. Getauscht wird nur bei einem Doppel und nur die Messgröße: Marke, Sterne
 * und alle Beträge (auch der Ziel-Höchstbetrag) bleiben. Wer zuerst in der Liste steht, behält sein Ziel. Ohne Ziel (1 Stern) bleibt ohne Ziel.
 */
export function verschiedeneZiele<K>(
  angebote: ReadonlyArray<{ slot: K; zielTyp: SponsorZielTyp | null; hausfarbe: SponsorFarbe; termine: number }>,
  vertragsformen: boolean,
  seed: string,
): Map<K, SponsorZielTyp> {
  const alle: SponsorZielTyp[] = vertragsformen
    ? ["farbplatz", "entwicklung", "aushaengeschild"]
    : ["farbplatz", "entwicklung", "aushaengeschild", "werbegeld", "saisonergebnis", "termine"];
  const belegt = new Set<string>();
  const doppelt: typeof angebote[number][] = [];
  for (const a of angebote) {
    if (!a.zielTyp) continue;
    const key = zielSchluessel(a.zielTyp, a.hausfarbe);
    if (belegt.has(key)) doppelt.push(a);
    else belegt.add(key);
  }
  const tausch = new Map<K, SponsorZielTyp>();
  for (const a of doppelt) {
    const frei = alle
      .filter((t) => (t !== "termine" || a.termine > 0) && !belegt.has(zielSchluessel(t, a.hausfarbe)))
      .sort((x, y) => hash(`ziel:${seed}:${String(a.slot)}:${x}`) - hash(`ziel:${seed}:${String(a.slot)}:${y}`));
    if (!frei.length) continue;
    belegt.add(zielSchluessel(frei[0]!, a.hausfarbe));
    tausch.set(a.slot, frei[0]!);
  }
  return tausch;
}

/**
 * Die drei Angebote eines Teams unter "sterne". `globalUsage` zaehlt, welche Marken die Liga in dieser Runde schon angeboten bekam (der Aufrufer
 * fuehrt sie fort, wie bei den alten Angeboten).
 */
export function baueSterneAngebote(gameState: GameState, teamId: string, globalUsage: Record<string, number> = {}): SponsorOffer[] {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return [];
  const seasonId = gameState.season.id;
  const ohneRang = sponsorOhneRangGilt(gameState);
  const treueRegel = sponsorTreueAktivFuer(gameState) ? { liga2: gameState.seasonState.leagueByTeamId?.[teamId] === "liga2" } : null;
  const ruf = rufFuer(gameState)[teamId];
  const stufe = (ruf?.stufe ?? 3) as SponsorSterne;
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  const zuege = ausgelost ? losSterne(sponsorLosSaat(gameState), seasonId, teamId, stufe) : null;
  const sterne = zuege ? { sicher: zuege[0], eigen: zuege[1], oben: zuege[2] } : angebotsSterne(stufe);
  const farbe = farbStaerkeAlle(gameState)[teamId];
  const top2 = new Set((farbe?.reihenfolge ?? ["pow", "spe"]).slice(0, 2));
  const seite = staerksteSeite(gameState, teamId, ruf);
  const zuletzt = getRecentSponsorParentIds(gameState, teamId);
  const verlaengerung = zuletzt[zuletzt.length - 1] ?? null;
  const vertragsformen = vertragsformGilt(gameState);
  const benutzt = new Set<string>();
  const farbenBenutzt: SponsorFarbe[] = [];
  const zielTypenBenutzt: SponsorZielTyp[] = [];
  const gewaehlt: Partial<Record<SponsorAngebotsStufe, { id: string; verlaengerung: boolean }>> = {};
  // "oben" zuerst (braucht den Blick), dann die eigene Stufe, dann die sichere.
  for (const slot of ["oben", "eigen", "sicher"] as const) {
    const s = sterne[slot];
    let best: { id: string; wert: number } | null = null;
    for (const [id, m] of Object.entries(SPONSOR_MARKEN_STERNE)) {
      if (m.sterne !== s || benutzt.has(id)) continue;
      let wert = hash(`${seasonId}:${teamId}:${slot}:${id}`);
      if (id === verlaengerung) wert += 100;
      if (ausgelost ? s > stufe : slot === "oben") {
        if (m.blick === seite) wert += 10;
        if (top2.has(m.hausfarbe)) wert += 3;
      } else if (top2.has(m.hausfarbe)) wert += 10;
      if (farbenBenutzt.includes(m.hausfarbe)) wert -= 6;
      // Vertragsformen: drei verschiedene Ziel-Typen, soweit die Marken es hergeben (sonst derselbe Typ in einer anderen Farbe).
      const typ = vertragsformen ? vertragsformZielTyp(m.sterne, m.blick) : null;
      if (typ && zielTypenBenutzt.includes(typ)) wert -= 8;
      wert -= 20 * (globalUsage[id] ?? 0);
      if (!best || wert > best.wert) best = { id, wert };
    }
    if (!best) continue;
    benutzt.add(best.id);
    farbenBenutzt.push(SPONSOR_MARKEN_STERNE[best.id]!.hausfarbe);
    const gewaehltTyp = vertragsformZielTyp(SPONSOR_MARKEN_STERNE[best.id]!.sterne, SPONSOR_MARKEN_STERNE[best.id]!.blick);
    if (gewaehltTyp) zielTypenBenutzt.push(gewaehltTyp);
    gewaehlt[slot] = { id: best.id, verlaengerung: best.id === verlaengerung };
  }
  // Vertragsformen: die wenigsten Sterne bekommen "Sicher", die meisten "Risiko"; bei Gleichstand entscheidet der Hash.
  const da = ANGEBOTS_REIHENFOLGE.filter((s) => gewaehlt[s]);
  const formen = vertragsformen
    ? vertragsformenVerteilen(da.map((s) => ({ sterne: SPONSOR_MARKEN_STERNE[gewaehlt[s]!.id]!.sterne, los: hash(`form:${seasonId}:${teamId}:${gewaehlt[s]!.id}`) })))
    : null;
  // Regel `sponsorTypen`: jedes Angebot bekommt einen Charakter mit eigenen Zahlen.
  const lage = vertragsformen && sponsorTypenAktivFuer(gameState) ? sponsorTypLage(gameState, teamId) : null;
  const typen = lage
    ? sponsorTypenVerteilen(
        da.map((s) => {
          const id = gewaehlt[s]!.id;
          return { sterne: SPONSOR_MARKEN_STERNE[id]!.sterne, los: hash(`form:${seasonId}:${teamId}:${id}`), werbeblick: SPONSOR_MARKEN_STERNE[id]!.blick === "werbewert" };
        }),
        lage.schwach,
      )
    : null;
  /** Ziel-Typ unter `sponsorTypen`: nur Zielsponsor und Foerderer haben ein Ziel (der Foerderer immer die Entwicklung). */
  const typZiel = (slot: SponsorAngebotsStufe): SponsorZielTyp | null => {
    const typ = typen![da.indexOf(slot)]!;
    if (typ === "foerderer") return "entwicklung";
    if (typ !== "ziel") return null;
    const m = SPONSOR_MARKEN_STERNE[gewaehlt[slot]!.id]!;
    return vertragsformZielTyp(Math.max(2, m.sterne) as SponsorSterne, m.blick);
  };
  const sternGewicht = sponsorSternGewichtFuer(gameState);
  /** Bestes Angebot ohne Typen (Faktor auf die Basis) fuer den Boden. */
  const bestesOhneTypen = typen
    ? Math.max(...da.map((s, i) => vertragsformSternfaktor(SPONSOR_MARKEN_STERNE[gewaehlt[s]!.id]!.sterne, true, sternGewicht) * SPONSOR_VERTRAGSFORM.formen[formen![i]!].wagnis))
    : 0;
  const liga: 1 | 2 = gameState.seasonState.leagueByTeamId?.[teamId] === "liga2" ? 2 : 1;
  // Spiele mit Saisonkalender (27.12.): nie zweimal dasselbe Ziel auf den drei Karten.
  const zielTausch = kalenderFuer(gameState)
    ? verschiedeneZiele(
        (["oben", "eigen", "sicher"] as const).flatMap((slot) => {
          const id = gewaehlt[slot]?.id;
          if (!id) return [];
          const m = SPONSOR_MARKEN_STERNE[id]!;
          const zielTyp = typen ? typZiel(slot) : vertragsformen ? vertragsformZielTyp(m.sterne, m.blick) : zielTypFuer(m.sterne, m.blick);
          return [{ slot, zielTyp, hausfarbe: m.hausfarbe, termine: SPONSOR_STERNE.stufen[m.sterne].termine }];
        }),
        vertragsformen,
        `${seasonId}:${teamId}`,
      )
    : new Map<SponsorAngebotsStufe, SponsorZielTyp>();
  const aus: SponsorOffer[] = [];
  for (const slot of ANGEBOTS_REIHENFOLGE) {
    const g = gewaehlt[slot];
    if (!g) continue;
    const parent = getSponsorBrandParentById(g.id) ?? SPONSOR_BRAND_PARENTS[0]!;
    const m = SPONSOR_MARKEN_STERNE[g.id]!;
    let profil = sterneProfil(g.id, slot, "", ohneRang, treueRegel, formen ? formen[da.indexOf(slot)]! : null);
    if (ausgelost) profil.los = true;
    profil.warum = warumText({
      stufe: slot,
      abstand: ausgelost ? m.sterne - stufe : null,
      hausfarbe: m.hausfarbe,
      blick: m.blick,
      reihenfolge: farbe?.reihenfolge ?? [],
      philosophieWert: farbe?.philosophieWert ?? { pow: 5, spe: 5, men: 5, soc: 5 },
      ligaGroesse: farbe?.ligaGroesse ?? 16,
      farbRang: farbe?.rang[m.hausfarbe] ?? 8,
      verlaengerung: g.verlaengerung,
    });
    if (typen) {
      const typ = typen[da.indexOf(slot)]!;
      profil.typ = typ;
      profil.typWerte =
        typ === "sicher" || typ === "foerderer"
          ? mitBoden(mitLeistung(sponsorTypWerte(typ, lage!), lage!.leistung), lage!, bestesOhneTypen, vertragsformSternfaktor(m.sterne, true, sternGewicht), SPONSOR_VERTRAGSFORM.erfolgsquote[liga][Math.max(2, m.sterne) as SponsorSterne])
          : mitLeistung(sponsorTypWerte(typ, lage!), lage!.leistung);
      profil.form = typ === "werbe" ? "ausgewogen" : typ === "ziel" ? "risiko" : "sicher";
      profil.zielTyp = typZiel(slot);
      if (typ === "werbe" && lage!.gesichter.length) profil.warum = `Zahlt nach deinen besten Werbegesichtern: ${lage!.gesichter.join(", ")}.`;
      if (typ === "foerderer") profil.warum = "Fördert Klubs der unteren Ligahälfte.";
    }
    const neuesZiel = zielTausch.get(slot);
    if (neuesZiel) profil.zielTyp = neuesZiel;
    profil = profilMitBetraegen(gameState, teamId, profil);
    aus.push({
      offerId: `${seasonId}:${teamId}:sterne:${slot}`,
      seasonId,
      teamId,
      archetype: ARCHETYP[slot],
      curveShape: "stetig",
      rarity: RARITY[profil.sterne],
      name: parent.name,
      flavor: parent.flavorBase,
      components: [
        { componentId: "base-cash", kind: "base", label: "Garantie", targetValue: 0, rewardCash: 0 },
        { componentId: "rank-target", kind: "rank", label: "Leistung nach Endrang", targetValue: 1, rewardCash: 0 },
        ...(profil.zielTyp
          ? [{ componentId: "sterne-ziel", kind: "special" as const, specialKey: `sterne_${profil.zielTyp}`, label: "Sponsorziel", targetValue: 0, rewardCash: 0 }]
          : []),
      ],
      totalUpsideEstimate: 0,
      sponsorBrandId: parent.id,
      sponsorParentBrandId: parent.id,
      variantKey: "sterne",
      termSeasons: profil.laufzeiten[0] as SponsorTermSeasons,
      demandProfile: slot === "sicher" ? "safe" : slot === "oben" ? "ambitious" : "balanced",
      sponsorSterne: profil,
    });
  }
  return aus;
}

/** Hat das Team schon Angebote dieser Saison nach den Sterne-Regeln? */
export function hatSterneAngebote(offers: readonly SponsorOffer[] | undefined, seasonId: string): boolean {
  return (offers ?? []).length > 0 && (offers ?? []).every((o) => o.seasonId === seasonId && o.sponsorSterne != null);
}

// ── Rechnung eines Angebots (Anzeige, KI, Seite) ───────────────────────────────────────────────────

export type SterneAngebotRechnung = {
  grund: number;
  konditionen: SterneKonditionen;
  arten: Array<{ art: SponsorVertragsart; garantie: number; erwartung: number; maximum: number }>;
};

/**
 * Konditionen eines Angebots VOR der Unterschrift: Grundbetrag = vorlaeufiger Grundbetrag des Teams (Vorab-Zusage) x Sternfaktor; Erwartungsrang
 * live (vor dem Draft: Liga-Mitte, Konzept Frage 12: Garantie und Erwartung sind zugesagt, die Marken setzt der Stichtag). Dieselbe Rechnung
 * nutzen Karte, Detail und KI.
 */
export function sterneAngebotRechnung(gameState: GameState, teamId: string, profil: SponsorSterneProfil, grundTeam?: number, erwartungsrang?: number): SterneAngebotRechnung {
  const s = gueltigerSponsorStempel(gameState);
  const n = ligaGroesseVon(gameState, teamId);
  // Ohne Vorab-Zusage (sollte nicht vorkommen: Saisonwechsel und Anlegen stempeln sie vor der Wahl) der Richtwert der Kosten je Team.
  const g0 = grundTeam ?? (profil.form ? vertragsformBasis(gameState, teamId) : s?.vorlaeufig?.grund[teamId]) ?? SPONSOR_TOPF.richtwertKostenSaison1;
  // Mit Vertragsform ungerundet, damit der feste Teil auf den Cent stimmt (gerundet wird in den Konditionen).
  const grund = profil.form ? grundMitSockelPlus(g0, profil) : r1(grundMitSockelPlus(g0, profil));
  const e = erwartungsrang ?? berechneErwartungsraenge(gameState)[teamId] ?? (n + 1) / 2;
  const k = sterneKonditionen(grund, e, n, istErsteSaison(gameState));
  return {
    grund: r1(grund),
    konditionen: k,
    arten: profil.arten.map((art) => ({ art, garantie: sterneGarantie(k, art), erwartung: sterneErwartung(k, art), maximum: sterneMaximum(k, art) })),
  };
}

export type SterneKiWahl = { offerId: string; vertragsart: SponsorVertragsart; laufzeit: 1 | 2 | 3; farben: SponsorFarbe[] };

/**
 * Die Wahl der KI (Mensch und KI nach denselben Regeln; auch fuer delegierte Teams und die Empfehlung der Seite): je Angebot die Art nach
 * Risikobereitschaft, dann das Angebot mit dem hoechsten `kiAngebotWert`; Laufzeit nach Finanzwert, zweite Farbe = staerkste Farbe ausser der
 * Hausfarbe. `vorgabe` (vom Menschen gesetzte Felder) bleibt stehen.
 */
export function kiSterneWahl(
  gameState: GameState,
  teamId: string,
  offers: readonly SponsorOffer[],
  vorgabe: { offerId?: string; vertragsart?: SponsorVertragsart; laufzeit?: 1 | 2 | 3; farben?: SponsorFarbe[] } = {},
  /** Grundbetrag des Teams vor dem Sternfaktor, wenn der Stempel noch keine Vorab-Zusage traegt (Runde der KI vor `stempleVorlaeufig`). */
  grundTeam?: number,
): SterneKiWahl | null {
  const kandidaten = offers.filter((o) => o.sponsorSterne && (!vorgabe.offerId || o.offerId === vorgabe.offerId));
  if (kandidaten.length === 0) return null;
  const risiko = sponsorRisiko(gameState, teamId);
  const farbe = farbStaerkeAlle(gameState)[teamId];
  const top2 = (farbe?.reihenfolge ?? []).slice(0, 2);
  const e = berechneErwartungsraenge(gameState)[teamId];
  let best: { o: SponsorOffer; art: SponsorVertragsart; wert: number } | null = null;
  // Vertragsformen: Klubs mit leerer Kasse nehmen "Sicher"; die anderen rechnen Fest + Gewicht x Erfolgsquote x Bonus.
  const liga: 1 | 2 = gameState.seasonState.leagueByTeamId?.[teamId] === "liga2" ? 2 : 1;
  const klamm = (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) <= 0;
  const gewicht = kiBonusGewicht(risiko, hash(`ki:${gameState.season.id}:${teamId}`));
  for (const o of kandidaten) {
    const p = o.sponsorSterne!.form ? profilMitBetraegen(gameState, teamId, o.sponsorSterne!, grundTeam) : o.sponsorSterne!;
    const art = vorgabe.vertragsart && p.arten.includes(vorgabe.vertragsart) ? vorgabe.vertragsart : kiVertragsartSterne(p.arten, risiko);
    const r = sterneAngebotRechnung(gameState, teamId, p, grundTeam, e);
    const a = r.arten.find((x) => x.art === art)!;
    const lauf = kiLaufzeitSterne(philosophieVon(gameState, teamId)?.finances ?? 5, p.laufzeiten);
    const treueSaisons = treueSaisonsFuerMarke(gameState, teamId, o.sponsorParentBrandId);
    const treueMittel = Array.from({ length: lauf }, (_, i) => treueBonusSterne(p, i + 1, treueSaisons)).reduce((x, y) => x + y, 0) / lauf;
    const hausfarbePasst = top2.includes(p.hausfarbe);
    const wert = p.form
      ? (klamm && p.form === "sicher" ? 1000 : 0) +
        a.garantie +
        (p.typ
          ? kiTypGewicht(risiko, hash(`ki:${gameState.season.id}:${teamId}`)) * SPONSOR_VERTRAGSFORM.erfolgsquote[liga][Math.max(2, p.sterne) as SponsorSterne] * p.zielMax
          : gewicht * SPONSOR_VERTRAGSFORM.erfolgsquote[liga][p.sterne] * p.zielMax) +
        treueMittel +
        (hausfarbePasst ? 1.5 : 0) +
        0.5 * Math.min(3, treueSaisons)
      : kiAngebotWert({ erwartung: a.erwartung, garantie: a.garantie, zielMax: p.zielMax, termine: p.termine, treueMittel, hausfarbePasst, treueSaisons, risiko });
    if (!best || wert > best.wert + 1e-9) best = { o, art, wert };
  }
  const p = best!.o.sponsorSterne!;
  const finanzwert = philosophieVon(gameState, teamId)?.finances ?? 5;
  const laufzeit = vorgabe.laufzeit && p.laufzeiten.includes(vorgabe.laufzeit) ? vorgabe.laufzeit : kiLaufzeitSterne(finanzwert, p.laufzeiten);
  return { offerId: best!.o.offerId, vertragsart: best!.art, laufzeit, farben: farbenMitHausfarbe(p.hausfarbe, vorgabe.farben, farbe?.reihenfolge ?? []) };
}

/** Hausfarbe = erster Farb-Partner; die zweite Farbe ist frei (Vorgabe des Menschen, sonst die staerkste andere Farbe). */
export function farbenMitHausfarbe(hausfarbe: SponsorFarbe, vorgabe: readonly SponsorFarbe[] | undefined, reihenfolge: readonly SponsorFarbe[]): SponsorFarbe[] {
  const frei = (vorgabe ?? []).find((f) => f !== hausfarbe);
  return [hausfarbe, frei ?? kiZweiteFarbe(hausfarbe, reihenfolge)];
}

/** Kurzer Text fuer die Farb-Erklaerung: "SOC (Social)". */
export function farbName(f: SponsorFarbe): string {
  return `${f.toUpperCase()} (${SPONSOR_FARBE_LABEL[f]})`;
}

export { SPONSOR_STERNE };
