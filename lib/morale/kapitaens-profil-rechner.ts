/**
 * KAPITAENS-PROFIL: DIE EINE RECHENSTELLE (07.12., docs/design/kapitaen-konzept-07-12.md Abschnitt 2, Bau docs/design/kapitaen-bau-07-12.md).
 *
 * Chris am 07.12.: „ich finde beim kapitän sollte je nach stats oder traits des captains andere faktoren mehr oder weniger positiv sein
 * die sich dann aufsummieren.“ Freigabe mit allen Empfehlungen: „ja neues kapitänsmockup viel besser! … übernimm deine vorschläge direkt mit“.
 *
 * Jede der acht Wirkungen ist eine STUFE von −2 bis +5, eine reine Summe aus vier Quellen:
 *
 *   Stufe = (Attribut-Mix − 40) ÷ 12 + Rollen-Bonus + Summe der Trait-Boni/-Mali + Teampassung     begrenzt auf −2 … +5
 *   Wirkung = Stufe × fester Wert je Stufe
 *
 * Deckel: (1) je Wirkung −2 … +5; (2) Gesamtdeckel: Summe der positiven Stufen hoechstens 24, darueber anteilig gekuerzt; (3) Form-Deckel
 * (Spielplan + Nervenstaerke je Spieler und Disziplin −1,4 … +3,0) und (4) „Kapitaen auf dem Platz“ stehen in `kapitaens-wirkung.ts`,
 * weil sie die Aufstellung brauchen. Es wird nur addiert, nie multipliziert.
 *
 * Diese Datei ist REIN (kein Spielstand, keine Regel): sie bekommt einen Spieler und die Teamfarbe und gibt das Profil zurueck. Wer wissen
 * will, ob das Profil in dieser Saison gilt, fragt `kapitaensProfilFuer(gameState)` (`lib/resolve/kapitaens-profil.ts`).
 *
 * Die alte Fuehrungswert-Formel (`fuehrungswertAlt`) steht ebenfalls nur noch hier: sie ist der Rueckweg `OLY_KAPITAENS_PROFIL=alt` und
 * wird in der Wahl als Vergleichsspalte „Führung alt“ gezeigt. Vorher stand sie dreimal im Code (team-captain-service,
 * player-demands-service `selectTeamCaptain`, ai-player-demand-fulfillment-service).
 */
import type { Player, PlayerAttributeSheetStats, TeamCaptainRecord } from "@/lib/data/olyDataTypes";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

export type KapitaensWirkungKey = "rueckhalt" | "aufrichten" | "kabine" | "vorstand" | "strahl" | "plan" | "nerven" | "haerte";
export type KapitaensRolle = TeamCaptainRecord["style"];
export type KapitaensFarbe = "red" | "green" | "blue" | "yellow";

type AttributKey = "charisma" | "spirit" | "will" | "determination" | "awareness" | "intelligence" | "stamina" | "torment";

export type KapitaensWirkungDef = {
  key: KapitaensWirkungKey;
  /** Kurzname (Tabellenkopf). */
  kurz: string;
  /** Langname (Profil, Kachel). */
  name: string;
  /** Gruppe fuer den Tabellenkopf. */
  gruppe: "kabine" | "verein" | "form" | "belastung";
  /** Zaehlt als Form in der Wertung (Gold). */
  wertung: boolean;
  mix: Partial<Record<AttributKey, number>>;
  traits: Record<string, number>;
  /** Fester Wert je Stufe (Einheit siehe `einheit`). */
  jeStufe: number;
  einheit: "moral" | "prozent" | "druck" | "punkte" | "form";
  /** Wo die Wirkung im Spiel ankommt (Klartext). */
  wirktAuf: string;
  gut: string;
  schlecht: string;
};

/** Die acht Wirkungen in fester Reihenfolge (Konzept Abschnitt 2, Tabelle). */
export const KAPITAENS_WIRKUNGEN: readonly KapitaensWirkungDef[] = [
  {
    key: "rueckhalt", kurz: "Rückhalt", name: "Rückhalt", gruppe: "kabine", wertung: false,
    mix: { charisma: 0.5, spirit: 0.3, will: 0.2 },
    traits: { caring: 1, loyal: 1, altruistic: 1, fair: 0.5, coldblooded: -1, egomaniac: -1, cruel: -1, diva: -0.5 },
    jeStufe: 1, einheit: "moral", wirktAuf: "Moral: weniger Verlust je negativem Ereignis eines Mitspielers (Forderung, Bank, Niederlage)",
    gut: "fängt Moralverluste im Kader ab", schlecht: "Moralverluste im Kader fallen größer aus",
  },
  {
    key: "aufrichten", kurz: "Aufrichten", name: "Aufrichten", gruppe: "kabine", wertung: false,
    mix: { determination: 0.4, will: 0.4, spirit: 0.2 },
    traits: { motivated: 1, firedup: 1, fearless: 0.5, ambitious: 0.5, fainthearted: -1, timid: -1, lazy: -0.5 },
    jeStufe: 0.5, einheit: "moral", wirktAuf: "Moral für den ganzen Kader nach einem verlorenen Spieltag",
    gut: "richtet die Kabine nach Niederlagen auf", schlecht: "zieht die Kabine nach Niederlagen mit runter",
  },
  {
    key: "kabine", kurz: "Kabine", name: "Kabinenfrieden", gruppe: "kabine", wertung: false,
    mix: { charisma: 0.4, awareness: 0.35, intelligence: 0.25 },
    traits: { eloquent: 1, fair: 1, relaxed: 0.5, cool: 0.5, caring: 0.5, manipulative: -1, devious: -1, vindictive: -1, diva: -1, feisty: -0.5, paranoid: -0.5 },
    jeStufe: 6, einheit: "prozent", wirktAuf: "Moral: weniger Ärger aus verfehlten Forderungen und Bankfrust",
    gut: "dämpft Ärger um Forderungen und Bankplätze", schlecht: "schürt Ärger um Forderungen und Bankplätze",
  },
  {
    key: "vorstand", kurz: "Vorstand", name: "Draht zum Vorstand", gruppe: "verein", wertung: false,
    mix: { charisma: 0.4, intelligence: 0.3, determination: 0.3 },
    traits: { loyal: 1, disciplined: 1, eloquent: 0.5, ambitious: 0.5, scandalous: -1, renegade: -1, mercenary: -1, cheater: -1 },
    jeStufe: 0.4, einheit: "druck", wirktAuf: "Vorstand: gefühlter Druck (Skala 1 bis 10), keine Geldstrafe, keine Sperre",
    gut: "nimmt Druck vom Vorstand", schlecht: "macht den Vorstand nervöser",
  },
  {
    key: "strahl", kurz: "Strahlkraft", name: "Strahlkraft", gruppe: "verein", wertung: false,
    mix: { charisma: 0.7, spirit: 0.3 },
    traits: { sexy: 1, fanfavorite: 1, eloquent: 0.5, scandalous: -1, cheater: -1, cruel: -0.5, timid: -0.5 },
    jeStufe: 1, einheit: "punkte", wirktAuf: "Marketing: Team-Anteil am Werbegeld (Posten „Kapitän“, innerhalb 15 bis 70 %)",
    gut: "bringt durch den Auftritt für das Team mehr Werbegeld", schlecht: "kostet durch den Auftritt Werbegeld",
  },
  {
    key: "plan", kurz: "Spielplan", name: "Spielplan", gruppe: "form", wertung: true,
    mix: { intelligence: 0.5, awareness: 0.5 },
    traits: { resourceful: 1, flexible: 0.5, diligent: 0.5, lazy: -0.5, obsessive: -0.5, gambler: -0.5 },
    jeStufe: 0.4, einheit: "form", wirktAuf: "Wertung: Form für die Farbträger der Kapitäns-Karte (erste gelegte Pluskarte des Spieltags)",
    gut: "macht eine Formkarte je Spieltag stärker", schlecht: "schwächt eine Formkarte je Spieltag",
  },
  {
    key: "nerven", kurz: "Nerven", name: "Nervenstärke", gruppe: "form", wertung: true,
    mix: { will: 0.5, spirit: 0.25, awareness: 0.25 },
    traits: { fearless: 1, cool: 1, coldblooded: 1, relaxed: 0.5, fainthearted: -1, timid: -1, paranoid: -0.5, feisty: -0.5 },
    jeStufe: 0.3, einheit: "form", wirktAuf: "Wertung: Form für alle Aufgestellten im Duell gegen einen Rivalen",
    gut: "hält das Team gegen Rivalen ruhig", schlecht: "wird gegen Rivalen selbst nervös",
  },
  {
    key: "haerte", kurz: "Härte", name: "Härte", gruppe: "belastung", wertung: false,
    mix: { determination: 0.4, stamina: 0.3, torment: 0.3 },
    traits: { disciplined: 1, diligent: 1, healthy: 0.5, lazy: -1, gambler: -0.5, fainthearted: -0.5 },
    jeStufe: 1.5, einheit: "prozent", wirktAuf: "Belastung: weniger Erschöpfungs-Aufbau im Kader je Einsatz",
    gut: "hält den Kader frischer", schlecht: "lässt den Kader schneller ermüden",
  },
];

export const KAPITAENS_WIRKUNG_VON: Readonly<Record<KapitaensWirkungKey, KapitaensWirkungDef>> = Object.fromEntries(
  KAPITAENS_WIRKUNGEN.map((w) => [w.key, w]),
) as Record<KapitaensWirkungKey, KapitaensWirkungDef>;

export const KAPITAENS_ROLLEN_BONUS: Readonly<Record<KapitaensRolle, Partial<Record<KapitaensWirkungKey, number>>>> = {
  leader: { rueckhalt: 1, vorstand: 1 },
  inspirer: { aufrichten: 1, strahl: 1 },
  operator: { plan: 1, nerven: 1 },
  enforcer: { haerte: 2, rueckhalt: -1 },
  wildcard: { nerven: 1, kabine: -1 },
};

export const KAPITAENS_ROLLEN_NAME: Readonly<Record<KapitaensRolle, string>> = {
  leader: "Anführer",
  inspirer: "Antreiber",
  operator: "Taktiker",
  enforcer: "Zuchtmeister",
  wildcard: "Wildcard",
};

export const KAPITAENS_STUFE_MIN = -2;
export const KAPITAENS_STUFE_MAX = 5;
export const KAPITAENS_GESAMTDECKEL = 24;
/** Form-Deckel je Spieler und Disziplin (Spielplan + Nervenstaerke zusammen). */
export const KAPITAENS_FORM_MAX = 3;
export const KAPITAENS_FORM_MIN = -1.4;
/** Teampassung: Klassenfarbe gleich Hauptfarbe des Teams. */
export const KAPITAENS_TEAMFARBE_BONUS = 0.5;
/** Attribut-Mix 40 ergibt Stufe 0, je 12 Punkte eine Stufe. */
const MIX_NULLPUNKT = 40;
const MIX_JE_STUFE = 12;

/**
 * Trait-Schreibweisen, die im Pool falsch stehen (Konzept 07.12., marketing-daten.ts `TRAIT_ALIAS`). Die Quelle ist korrigiert, alte
 * Spielstaende migriert die Lade-Migration (`korrigiereTraitTippfehler`); der Alias faengt alles Uebrige ab.
 */
const TRAIT_ALIAS: Record<string, string> = { maniupulative: "manipulative" };

export function normalisiereKapitaensTrait(t: string | null | undefined): string {
  const k = String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  return TRAIT_ALIAS[k] ?? k;
}

export type KapitaensSpieler = Pick<Player, "id" | "name" | "className" | "traitsPositive" | "traitsNegative" | "coreStats"> & {
  gender?: string | null;
  attributeSheetStats?: PlayerAttributeSheetStats | null;
  ovr?: number | null;
};

const runde1 = (x: number) => Math.round(x * 10) / 10;
const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

/** Attributwert mit denselben Rueckfaellen wie die alte Fuehrungsformel (Kernwert, wenn das Attributblatt fehlt). */
export function kapitaensAttribut(p: KapitaensSpieler, k: AttributKey): number {
  const s = p.attributeSheetStats ?? null;
  const c = p.coreStats ?? ({} as Player["coreStats"]);
  const v = s?.[k];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  switch (k) {
    case "charisma":
    case "spirit":
      return c.soc ?? 0;
    case "will":
    case "awareness":
    case "intelligence":
      return c.men ?? 0;
    case "determination":
    case "stamina":
    case "torment":
      return c.pow ?? 0;
  }
}

export function kapitaensTraits(p: Pick<KapitaensSpieler, "traitsPositive" | "traitsNegative">): string[] {
  return [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])].map(normalisiereKapitaensTrait).filter(Boolean);
}

/** Rolle wie bisher hergeleitet (Chris 07.12., Empfehlung 5: „heutige Herleitung behalten“). */
export function kapitaensRolleVon(p: KapitaensSpieler): KapitaensRolle {
  const t = kapitaensTraits(p);
  const s = p.attributeSheetStats ?? null;
  if (t.includes("eloquent") || (s?.charisma ?? 0) >= 70) return "inspirer";
  if (t.includes("renegade") || t.includes("scandalous") || (s?.torment ?? 0) >= 65) return "enforcer";
  if ((s?.awareness ?? 0) >= 70 || (s?.intelligence ?? 0) >= 70) return "operator";
  if (t.includes("gambler")) return "wildcard";
  return "leader";
}

const ALTE_POSITIVE_TRAITS = new Set(["eloquent", "motivated", "ambitious", "disciplined", "resourceful", "loyal"]);

/**
 * ALTE FUEHRUNGSFORMEL (Rueckweg `alt`, Vergleichsspalte „Führung alt“). `mvs` ist die Bewertung aus dem Bewertungsvertrag; fehlt sie,
 * zaehlt der OVR.
 */
export function fuehrungswertAlt(p: KapitaensSpieler, mvs?: number | null): number {
  const traits = kapitaensTraits(p);
  const traitBonus = traits.reduce((s, t) => s + (ALTE_POSITIVE_TRAITS.has(t) ? 4 : t === "renegade" || t === "scandalous" ? 1.5 : 0), 0);
  const s = p.attributeSheetStats ?? null;
  const c = p.coreStats ?? ({} as Player["coreStats"]);
  return Number(
    (
      (s?.charisma ?? c.soc ?? 0) * 0.32 +
      (s?.will ?? c.men ?? 0) * 0.2 +
      (s?.determination ?? c.pow ?? 0) * 0.18 +
      (s?.awareness ?? c.men ?? 0) * 0.16 +
      (mvs ?? p.ovr ?? 0) * 0.08 +
      traitBonus
    ).toFixed(1),
  );
}

/** Alte Effekte aus dem Fuehrungswert (nur Rueckweg `alt`). `teamPowerModifierPct` und `conflictSoftenChancePct` bleiben im Datensatz, werden aber nirgends mehr gezeigt. */
export function alteKapitaensEffekte(fuehrung: number): TeamCaptainRecord["effects"] {
  const r = (x: number) => Number(x.toFixed(1));
  return {
    moraleBuffer: r(klemme(fuehrung / 18, 1, 6)),
    rivalryPressureReductionPct: r(klemme(fuehrung / 3.5, 4, 24)),
    teamPowerModifierPct: r(klemme(fuehrung / 9, 1, 8)),
    conflictSoftenChancePct: r(klemme(fuehrung / 2.5, 6, 32)),
  };
}

export type KapitaensTeil = { quelle: "attribute" | "rolle" | "trait" | "teamfarbe" | "vize"; text: string; wert: number };

export type KapitaensWirkungStufe = {
  key: KapitaensWirkungKey;
  /** Ungedeckelte Summe aller Teile. */
  roh: number;
  /** Stufe nach allen Deckeln, eine Nachkommastelle. */
  stufe: number;
  teile: KapitaensTeil[];
  deckel: "max" | "min" | "gesamt" | null;
};

export type KapitaensProfil = {
  playerId: string;
  rolle: KapitaensRolle;
  wirkungen: KapitaensWirkungStufe[];
  stufen: Record<KapitaensWirkungKey, number>;
  /** Summe aller Stufen (eine Nachkommastelle). */
  summe: number;
  /** Summe der positiven Stufen vor dem Gesamtdeckel. */
  positivRoh: number;
};

const ATTRIBUT_NAME: Record<AttributKey, string> = {
  charisma: "Charisma",
  spirit: "Spirit",
  will: "Wille",
  determination: "Entschlossenheit",
  awareness: "Übersicht",
  intelligence: "Intelligenz",
  stamina: "Ausdauer",
  torment: "Torment",
};

function wendeGesamtdeckelAn(wirkungen: KapitaensWirkungStufe[]): { wirkungen: KapitaensWirkungStufe[]; positivRoh: number } {
  const positivRoh = runde1(wirkungen.reduce((s, w) => s + Math.max(0, w.stufe), 0));
  if (positivRoh <= KAPITAENS_GESAMTDECKEL) return { wirkungen, positivRoh };
  const faktor = KAPITAENS_GESAMTDECKEL / positivRoh;
  return { wirkungen: wirkungen.map((w) => (w.stufe > 0 ? { ...w, stufe: runde1(w.stufe * faktor), deckel: "gesamt" as const } : w)), positivRoh };
}

function profilAusWirkungen(playerId: string, rolle: KapitaensRolle, roh: KapitaensWirkungStufe[]): KapitaensProfil {
  const { wirkungen, positivRoh } = wendeGesamtdeckelAn(roh);
  const stufen = Object.fromEntries(wirkungen.map((w) => [w.key, w.stufe])) as Record<KapitaensWirkungKey, number>;
  return { playerId, rolle, wirkungen, stufen, summe: runde1(wirkungen.reduce((s, w) => s + w.stufe, 0)), positivRoh };
}

/**
 * DAS PROFIL EINES SPIELERS als Kapitaen dieses Teams. `teamFarbe` ist die Hauptfarbe des Teams (staerkste Achse der Team-Identitaet),
 * `klassenFarbe` die Klassenfarbe des Spielers (beide in Kartenfarben; Quelle `CLASS_COLOR_MAP`).
 */
export function berechneKapitaensProfil(
  p: KapitaensSpieler,
  opts: { teamFarbe?: KapitaensFarbe | null; klassenFarbe?: KapitaensFarbe | null } = {},
): KapitaensProfil {
  const rolle = kapitaensRolleVon(p);
  const traits = kapitaensTraits(p);
  const gesehen = new Set<string>();
  const traitListe = traits.filter((t) => (gesehen.has(t) ? false : (gesehen.add(t), true)));
  const originalName = new Map<string, string>();
  for (const roh of [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])]) {
    const k = normalisiereKapitaensTrait(roh);
    if (!originalName.has(k)) originalName.set(k, k === "manipulative" ? "Manipulative" : String(roh));
  }
  const teamPasst = Boolean(opts.teamFarbe && opts.klassenFarbe && opts.teamFarbe === opts.klassenFarbe);
  const wirkungen: KapitaensWirkungStufe[] = KAPITAENS_WIRKUNGEN.map((def) => {
    const keys = Object.keys(def.mix) as AttributKey[];
    const mix = keys.reduce((s, k) => s + kapitaensAttribut(p, k) * (def.mix[k] ?? 0), 0);
    const teile: KapitaensTeil[] = [{ quelle: "attribute", text: keys.map((k) => ATTRIBUT_NAME[k]).join(", "), wert: (mix - MIX_NULLPUNKT) / MIX_JE_STUFE }];
    const rb = KAPITAENS_ROLLEN_BONUS[rolle][def.key];
    if (rb) teile.push({ quelle: "rolle", text: KAPITAENS_ROLLEN_NAME[rolle], wert: rb });
    for (const t of traitListe) {
      const v = def.traits[t];
      if (v) teile.push({ quelle: "trait", text: traitAnzeige(originalName.get(t) ?? t), wert: v });
    }
    if (teamPasst && (def.key === "rueckhalt" || def.key === "strahl")) teile.push({ quelle: "teamfarbe", text: "Teamfarbe", wert: KAPITAENS_TEAMFARBE_BONUS });
    const roh = teile.reduce((s, t) => s + t.wert, 0);
    const stufe = runde1(klemme(roh, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX));
    return { key: def.key, roh, stufe, teile, deckel: roh > KAPITAENS_STUFE_MAX ? "max" : roh < KAPITAENS_STUFE_MIN ? "min" : null };
  });
  return profilAusWirkungen(p.id, rolle, wirkungen);
}

/** Stufen je Wirkung VOR dem Gesamtdeckel (fuer den Schnappschuss im Kapitaens-Datensatz). */
export function stufenOhneGesamtdeckel(profil: KapitaensProfil): Record<KapitaensWirkungKey, number> {
  return Object.fromEntries(profil.wirkungen.map((w) => [w.key, runde1(klemme(w.roh, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX))])) as Record<KapitaensWirkungKey, number>;
}

/**
 * Profil aus einem gespeicherten Schnappschuss (`TeamCaptainRecord.profilStand`). Der Schnappschuss traegt die Stufen vor dem Gesamtdeckel;
 * Browser und Server rechnen damit dieselbe Zahl, auch wenn der Browser die Attributblaetter fremder Teams nicht kennt.
 */
export function profilAusStufen(playerId: string, rolle: KapitaensRolle, stufen: Partial<Record<KapitaensWirkungKey, number>>): KapitaensProfil {
  const wirkungen: KapitaensWirkungStufe[] = KAPITAENS_WIRKUNGEN.map((def) => {
    const v = Number(stufen[def.key] ?? 0);
    const stufe = runde1(klemme(v, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX));
    return { key: def.key, roh: stufe, stufe, teile: [{ quelle: "attribute" as const, text: "gespeichertes Profil", wert: stufe }], deckel: null };
  });
  return profilAusWirkungen(playerId, rolle, wirkungen);
}

/** Die beste (hoechste) Wirkung eines Profils; bei Gleichstand die erste in Tabellen-Reihenfolge. */
export function besteKapitaensWirkung(profil: KapitaensProfil): KapitaensWirkungStufe {
  return profil.wirkungen.reduce((best, w) => (w.stufe > best.stufe ? w : best), profil.wirkungen[0]);
}

/**
 * KAPITAEN + VIZE: der Vize gibt die Haelfte seiner besten Wirkung dazu (nur wenn sie positiv ist), innerhalb der Deckel (+5 je Wirkung,
 * Gesamtdeckel 24). Ohne Vize ist das Ergebnis das Profil des Kapitaens.
 */
export function kombiniereMitVize(kapitaen: KapitaensProfil, vize: KapitaensProfil | null, vizeName = "Vize"): KapitaensProfil {
  if (!vize) return kapitaen;
  const beste = besteKapitaensWirkung(vize);
  if (beste.stufe <= 0) return kapitaen;
  const zusatz = beste.stufe / 2;
  const roh = kapitaen.wirkungen.map((w) => {
    if (w.key !== beste.key) return { ...w, deckel: w.deckel === "gesamt" ? null : w.deckel };
    // Vom ungedeckelten Kapitaenswert aus rechnen (der Gesamtdeckel wird danach neu angewendet).
    const basis = klemme(w.roh, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX);
    const neuRoh = basis + zusatz;
    return {
      ...w,
      roh: w.roh + zusatz,
      stufe: runde1(klemme(neuRoh, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX)),
      teile: [...w.teile, { quelle: "vize" as const, text: vizeName, wert: zusatz }],
      deckel: neuRoh > KAPITAENS_STUFE_MAX ? ("max" as const) : w.deckel === "gesamt" ? null : w.deckel,
    };
  });
  // Gesamtdeckel auf den ungedeckelten Stufen neu anwenden.
  const ungedeckelt = roh.map((w) => ({ ...w, stufe: runde1(klemme(w.roh, KAPITAENS_STUFE_MIN, KAPITAENS_STUFE_MAX)) }));
  return profilAusWirkungen(kapitaen.playerId, kapitaen.rolle, ungedeckelt);
}

/** Wirkung einer Stufe in ihrer Einheit (Stufe × Wert je Stufe), ungerundet. */
export function kapitaensWirkungsWert(key: KapitaensWirkungKey, stufe: number): number {
  return stufe * KAPITAENS_WIRKUNG_VON[key].jeStufe;
}

/** Halbierte Stufen (erster Spieltag nach einem Wechsel mitten in der Saison). */
export function halbiereProfil(profil: KapitaensProfil): KapitaensProfil {
  const wirkungen = profil.wirkungen.map((w) => ({ ...w, stufe: runde1(w.stufe / 2) }));
  const stufen = Object.fromEntries(wirkungen.map((w) => [w.key, w.stufe])) as Record<KapitaensWirkungKey, number>;
  return { ...profil, wirkungen, stufen, summe: runde1(wirkungen.reduce((s, w) => s + w.stufe, 0)) };
}

/** Form-Deckel: Spielplan + Nervenstaerke zusammen je Spieler und Disziplin. */
export function deckleKapitaensForm(summe: number): number {
  return runde1(klemme(summe, KAPITAENS_FORM_MIN, KAPITAENS_FORM_MAX));
}

/** Klassenfarbe als Kurzzeichen (POW, SPE, MEN, SOC) fuer Texte. */
export const KAPITAENS_FARB_KUERZEL: Record<KapitaensFarbe, string> = { red: "POW", green: "SPE", blue: "MEN", yellow: "SOC" };

/** Achse der Team-Identitaet → Kartenfarbe. */
export function teamFarbeAusIdentitaet(identity: { pow: number; spe: number; men: number; soc: number } | null | undefined): KapitaensFarbe | null {
  if (!identity) return null;
  const achsen: Array<[keyof typeof identity, KapitaensFarbe]> = [
    ["pow", "red"],
    ["spe", "green"],
    ["men", "blue"],
    ["soc", "yellow"],
  ];
  let best: [number, KapitaensFarbe] | null = null;
  for (const [a, f] of achsen) {
    const v = Number(identity[a] ?? 0);
    if (!best || v > best[0]) best = [v, f];
  }
  return best ? best[1] : null;
}

/**
 * KI-WAHL (Mensch und KI rechnen gleich, Konzept Abschnitt 5): gewichtete Summe der Stufen. Gewichte aus der Lage des Teams:
 * hoher Vorstands-Druck → Draht zum Vorstand doppelt; Rivale im Spielplan → Nervenstaerke doppelt; wenig Kasse → Strahlkraft doppelt.
 */
export type KapitaensLage = { vorstandsDruckHoch?: boolean; rivalImSpielplan?: boolean; kasseKnapp?: boolean };

export function kapitaensGewichte(lage: KapitaensLage = {}): Record<KapitaensWirkungKey, number> {
  return {
    rueckhalt: 1,
    aufrichten: 1,
    kabine: 1,
    vorstand: lage.vorstandsDruckHoch ? 2 : 1,
    strahl: lage.kasseKnapp ? 2 : 1,
    plan: 1,
    nerven: lage.rivalImSpielplan ? 2 : 1,
    haerte: 1,
  };
}

export function gewichteteKapitaensSumme(profil: KapitaensProfil, gewichte: Record<KapitaensWirkungKey, number>): number {
  return profil.wirkungen.reduce((s, w) => s + w.stufe * (gewichte[w.key] ?? 1), 0);
}
