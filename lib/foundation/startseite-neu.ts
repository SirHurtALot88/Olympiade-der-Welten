/**
 * NEUE STARTSEITE (23.12., Mockup public/mockups/office-neu-22-12/start.html): alle Werte, die die Seite zusätzlich zu
 * `baueStartseiteModern` braucht: Kasse nach jedem Spieltag, Sponsorziel, Verletzte und Belastung, Form der letzten vier
 * Spieltage und des Kaders, die Aufstellung fürs nächste Spiel, die Ausschnitt-Tabelle und die Liste „Was zu tun ist“.
 *
 * Reine Lesefunktionen ohne React. Nichts wird erfunden: jede Zahl kommt aus der Stelle, die sie auch bucht bzw. anderswo
 * zeigt (Finanzseite, Sponsor-Sterne, Team-Seite). Fehlt eine Quelle, ist das Feld `null` und die Seite sagt das.
 */
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { erwarteteSpieltagBuchung } from "@/lib/finance/finanzen-je-spieltag-erwartung";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { minuskartenDringend, minuskartenFristFuer, minuskartenHinweis } from "@/lib/lineups/minuskarten-frist";
import { buildSpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { sponsorWartetAufDraft } from "@/lib/resolve/sponsor-nach-draft";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { spieltagErgebnisse, type StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { AbgeleiteteEntscheidung } from "@/lib/foundation/startseite-modern-zustand";
import { inboxEintragIstDoppelt } from "@/lib/foundation/startseite-modern-zustand";

export type StartSpieler = {
  playerId: string;
  name: string;
  bild: string | null;
  klasse: string | null;
  geschlecht: string | null;
};

export type StartKassenPunkt = { id: string; x: number; kasse: number; bewegung: number; gebucht: boolean; titel: string };

export type StartKasse = {
  punkte: StartKassenPunkt[];
  /** Achse rechts: Spieltage der Saison, danach folgt „Ende“. */
  gesamtSpieltage: number;
  heute: number;
  ende: number;
  delta: number;
  ruecklage: number | null;
  einnahmenJeSpieltag: number | null;
  ausgabenJeSpieltag: number | null;
  saldoJeSpieltag: number | null;
  /** Kasse am Saisonende minus Notrücklage; negativ: darunter. */
  ueberRuecklage: number | null;
  zerlegung: Array<{ label: string; betrag: number }>;
};

/** `naechste`: die erste noch nicht erreichte Stufe, im Entwurf golden umrandet. */
export type StartSponsorBox = { titel: string; wert: string; unter: string; erreicht: boolean; naechste?: boolean };

export type StartSponsor = {
  marke: string;
  art: string;
  aufgabe: string | null;
  wasZaehlt: string | null;
  /** true: Ziel ist ein Platz (kleiner ist besser). */
  platzZiel: boolean;
  stand: number | null;
  ziel: number | null;
  einheit: string | null;
  /** Platzziele: wie viele Plätze es gibt (Spieler der Liga beim PP-Platz); `null` = Teams der Liga. */
  feldGroesse: number | null;
  erfuellung: number | null;
  bringtBis: number | null;
  /** „Heute: …“ unter dem Zielsatz. */
  standSatz: string | null;
  /** Stufen in echten Betraegen (Sponsorenseite und Buchung rechnen gleich). */
  stufen: Array<{ text: string; betrag: number | null }>;
  garantie: number;
  gebucht: number;
  boxen: StartSponsorBox[];
  erwartungsrang: number | null;
  /** Platz der ersten Prämien-Marke („Soll“), für die Tabelle. */
  sollRang: number | null;
};

export type StartErgebnis = { disciplineId: string; name: string; kurz: string; ton: "gut" | "mittel" | "schlecht"; punkte: number; ergebnis: string | null; text: string };

export type StartSpieltag = {
  nummer: number;
  punkte: number;
  moeglich: number;
  heim: boolean;
  vierergruppe: boolean;
  gegnerId: string;
  ergebnisse: StartErgebnis[];
};

export type StartVerletzt = { spieler: StartSpieler; angabe: string };
export type StartBelastet = { spieler: StartSpieler; wert: number };

export type StartseiteNeu = {
  kasse: StartKasse | null;
  sponsor: StartSponsor | null;
  /** Neues Spiel: Die Sponsoren melden sich erst nach dem Draft (Stempel sponsorNachDraft). */
  sponsorNachDraft: boolean;
  kaderGroesse: number;
  verletzte: StartVerletzt[];
  belastet: StartBelastet[];
  /** Die letzten (bis zu vier) gewerteten Spieltage, ältester zuerst. */
  tage: StartSpieltag[];
  /** Wer ist für welche Disziplin des nächsten Spieltags aufgestellt (nach Slot). */
  aufstellung: Record<string, StartSpieler[]>;
  /** Kader nach Formstufe 2..-2 (Hochform bis Formkrise), nur mit gespeicherter Form. */
  formKader: Array<{ stufe: number; spieler: StartSpieler[] }>;
  moralSchnitt: number | null;
  tageSpieler: StartSpieler | null;
  tageSpielerDisziplin: string | null;
  /** Offene Minuskarten mit Folge („3 offen, Pflicht ab Spieltag 17 · liegen gelassen −6 P.“), sonst `null`. */
  minusHinweis: string | null;
  /** Ab jetzt Pflicht: Hinweis in Warnfarbe. */
  minusDringend: boolean;
};

const r2 = (x: number) => Math.round(x * 100) / 100;

function spielerAus(p: Player): StartSpieler {
  return {
    playerId: p.id,
    name: p.name,
    bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath),
    klasse: p.className || null,
    geschlecht: p.gender ?? null,
  };
}

/* ------------------------------------------------------------------ Kasse */

function baueKasse(gameState: GameState, teamId: string): StartKasse | null {
  try {
    const m = buildFinanzSeiteModell(gameState, teamId, buildFinancesViewModel(gameState, teamId));
    const punkte: StartKassenPunkt[] = m.verlauf
      .filter((p) => p.art !== "ende")
      .map((p) => ({
        id: p.id,
        x: p.spieltag ?? 0,
        kasse: p.kasse,
        bewegung: p.bewegung,
        gebucht: p.gebucht,
        titel: p.spieltag == null ? "Saisonstart" : `Nach Spieltag ${p.spieltag}`,
      }));
    punkte.push({ id: "ende", x: m.spieltageGesamt + 1, kasse: m.prognoseEnde, bewegung: r2(m.prognoseEnde - (punkte[punkte.length - 1]?.kasse ?? m.prognoseEnde)), gebucht: m.saisonendeGebucht, titel: "Saisonende" });
    const ruecklage = m.stand.herleitung.ruecklageZiel ?? null;

    let einnahmen: number | null = null;
    let ausgaben: number | null = null;
    let saldo: number | null = null;
    const zerlegung: StartKasse["zerlegung"] = [];
    if (m.jeSpieltag && !m.saisonendeGebucht) {
      const b = erwarteteSpieltagBuchung(gameState, teamId);
      const teile: Array<[string, number]> = [
        ["Gehälter", b.gehalt],
        ["Sponsor und Ligageld", b.sponsorBasis],
        ["Tickets (Mittel)", b.tickets],
        ["Marketing", b.marketing],
        ["Gebäude, Einnahmen", b.gebaeudeEinnahme],
        ["Gebäude, Unterhalt", b.gebaeudeUnterhalt],
        ["Rang-Abschlag", b.rangAbschlag],
        ["Kreditrate", b.kreditRate],
        ["Kredit zurück", b.kreditEingang],
        ["Abfindung", b.abfindungRate],
      ];
      for (const [label, betrag] of teile) if (Math.abs(betrag) >= 0.005) zerlegung.push({ label, betrag });
      einnahmen = r2(zerlegung.filter((z) => z.betrag > 0).reduce((x, z) => x + z.betrag, 0));
      ausgaben = r2(zerlegung.filter((z) => z.betrag < 0).reduce((x, z) => x - z.betrag, 0));
      saldo = r2(b.netto);
    }
    return {
      punkte,
      gesamtSpieltage: m.spieltageGesamt,
      heute: m.kasse,
      ende: m.prognoseEnde,
      delta: r2(m.prognoseEnde - m.kasse),
      ruecklage,
      einnahmenJeSpieltag: einnahmen,
      ausgabenJeSpieltag: ausgaben,
      saldoJeSpieltag: saldo,
      ueberRuecklage: ruecklage == null ? null : r2(m.prognoseEnde - ruecklage),
      zerlegung,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ Sponsorziel */

const de1 = (x: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);

/** Spieler in den Kadern der eigenen Liga (ohne Ligatrennung: aller Kader). */
function spielerDerLiga(gameState: GameState, teamId: string): number {
  const tier = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const liga = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;
  return gameState.rosters.filter((r) => !liga || liga.has(r.teamId)).length;
}

function baueSponsor(gameState: GameState, teamId: string, rang: number | null): StartSponsor | null {
  try {
    const u = baueSterneUebersicht(gameState, teamId);
    const v = u?.vertrag;
    if (!u || !v) return null;
    const z = u.ziel;
    const gebucht = u.hochrechnung?.gebucht ?? 0;
    // Rang-Prämien zahlt nur die Vertragsart "praemie"; bei "fest" kommt obendrauf allein das Sponsorziel.
    const nurFest = v.art === "fest";
    const boxen: StartSponsorBox[] = [
      { titel: nurFest ? "Fest je Saison" : "Garantie", wert: `${de1(v.garantie)} C`, unter: gebucht > 0 ? `${de1(gebucht)} C schon gebucht` : "je Spieltag gezahlt", erreicht: false },
    ];
    if (v.art === "praemie") {
      for (const marke of v.marken.slice(0, 3)) {
        const fehlt = rang == null ? null : rang - marke.rang;
        boxen.push({
          titel: `${marke.name.replace("Ueberraschung", "Überraschung")}: Platz ${marke.rang}`,
          wert: `+${de1(marke.betrag)} C`,
          unter: fehlt == null ? "noch ohne Wertung" : fehlt <= 0 ? "Stand heute erreicht" : fehlt === 1 ? "ein Platz fehlt" : `${fehlt} Plätze fehlen`,
          erreicht: fehlt != null && fehlt <= 0,
        });
      }
      const offen = boxen.slice(1).find((b) => !b.erreicht);
      if (offen) offen.naechste = true;
    } else if (nurFest) {
      if (z && !z.kaderOffen) {
        boxen.push({ titel: "Bei Abrechnung heute", wert: `+${de1(z.bonusHeute)} C`, unter: "vom Sponsorziel", erreicht: z.erfuellung >= 1 });
      }
      if (z) boxen.push({ titel: "Bonus bis zu", wert: `+${de1(z.zielMax)} C`, unter: (z.kaderOffen ? null : z.naechsteStufe) ?? "am Saisonende", erreicht: false });
    } else {
      boxen.push({ titel: "Erwartet", wert: `${de1(v.erwartung)} C`, unter: `bei Platz ${v.erwartungsrang}`, erreicht: false });
      boxen.push({ titel: "Höchstens", wert: `${de1(v.maximum)} C`, unter: "im besten Fall", erreicht: false });
    }
    return {
      marke: v.markeName,
      art: v.art,
      aufgabe: z?.aufgabe ?? null,
      wasZaehlt: z?.wasZaehlt ?? null,
      platzZiel: Boolean(z?.kleinerBesser),
      stand: z && !z.kaderOffen ? z.stand : null,
      ziel: z && !z.kaderOffen ? z.ziel : null,
      einheit: z?.einheit ?? null,
      feldGroesse: z?.einheit === "Platz (PP)" ? spielerDerLiga(gameState, teamId) : null,
      erfuellung: z && !z.kaderOffen ? z.erfuellung : null,
      bringtBis: z ? z.zielMax : null,
      standSatz: z?.standSatz ?? null,
      stufen: z?.leiter ? [...z.leiter.stufen.map((s) => ({ text: s.text, betrag: s.betrag as number | null })), { text: `nichts ${z.leiter.nichts.text}`, betrag: null }] : [],
      garantie: v.garantie,
      gebucht,
      boxen,
      erwartungsrang: v.erwartungsrang ?? null,
      sollRang: v.marken[0]?.rang ?? null,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ Spieltage der Form-Karte */

function baueTage(gameState: GameState, teamId: string, saveId: string | null, gespielt: number): StartSpieltag[] {
  const ids = gameState.season.matchdayIds.slice(0, gespielt).slice(-4);
  const aus: StartSpieltag[] = [];
  for (const id of ids) {
    let t: ReturnType<typeof spieltagErgebnisse> = null;
    try {
      t = spieltagErgebnisse(gameState, teamId, id, buildSpieltagsUebersicht(gameState, id, { saveId }), () => "");
    } catch {
      t = null;
    }
    if (!t || t.meldungen.length === 0) continue;
    aus.push({
      nummer: gameState.season.matchdayIds.indexOf(id) + 1,
      punkte: t.punkte,
      moeglich: t.moeglich,
      heim: t.heim,
      vierergruppe: t.vierergruppe,
      gegnerId: t.gegnerId,
      ergebnisse: t.meldungen.map((m) => {
        const pod = m.id.endsWith("-pod");
        const platz = pod ? /Platz (\d+)/.exec(m.text)?.[1] ?? null : null;
        const kurz = pod ? (platz ? `${platz}.` : "4er") : m.punkte >= 3 ? "S3" : m.punkte >= 2 ? "S" : m.punkte >= 1 ? "U" : "N";
        const ton = m.ton === "plus" ? "gut" : m.ton === "acht" ? "mittel" : "schlecht";
        return { disciplineId: m.disciplineId, name: m.disziplin, kurz, ton, punkte: m.punkte, ergebnis: m.ergebnis, text: pod ? m.text : kurz === "U" ? "Remis" : m.punkte >= 2 ? "Sieg" : "Niederlage" };
      }),
    });
  }
  return aus;
}

/* ------------------------------------------------------------------ Aufstellung */

function baueAufstellung(gameState: GameState, teamId: string, matchdayId: string, karten: ReadonlyArray<{ disciplineId: string }>): Record<string, StartSpieler[]> {
  const draft = (gameState.seasonState.lineupDrafts ?? []).find((d) => d.seasonId === gameState.season.id && d.matchdayId === matchdayId && d.teamId === teamId);
  const aus: Record<string, StartSpieler[]> = {};
  if (!draft) return aus;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  for (const k of karten) {
    aus[k.disciplineId] = draft.entries
      .filter((e) => e.disciplineId === k.disciplineId)
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((e) => spieler.get(e.playerId))
      .filter((p): p is Player => Boolean(p))
      .map(spielerAus);
  }
  return aus;
}

/* ------------------------------------------------------------------ Hauptfunktion */

export function baueStartseiteNeu(eingabe: { gameState: GameState; teamId: string; saveId?: string | null; sd: StartseiteDaten }): StartseiteNeu {
  const { gameState, teamId, saveId = null, sd } = eingabe;
  const spielerById = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => spielerById.get(r.playerId))
    .filter((p): p is Player => Boolean(p));

  const verletzt = verletzteIdsVon(gameState);
  const verletzte: StartVerletzt[] = kader
    .filter((p) => verletzt.has(p.id))
    .map((p) => ({ spieler: spielerAus(p), angabe: verletzungsAngabeFuer(gameState, p.id)?.kurz ?? "verletzt" }));

  const belastet: StartBelastet[] = kader
    .filter((p) => !verletzt.has(p.id) && Number.isFinite(p.fatigue) && Math.round(p.fatigue ?? 0) > 0)
    .sort((a, b) => (b.fatigue ?? 0) - (a.fatigue ?? 0) || a.name.localeCompare(b.name, "de"))
    .map((p) => ({ spieler: spielerAus(p), wert: Math.round(p.fatigue ?? 0) }));

  const formKader: StartseiteNeu["formKader"] = [2, 1, 0, -1, -2].map((stufe) => ({
    stufe,
    spieler: kader.filter((p) => sd.formMoral[p.id]?.formVerfuegbar && sd.formMoral[p.id]!.formStufe === stufe).map(spielerAus),
  }));
  const moralWerte = kader.map((p) => sd.formMoral[p.id]?.moral).filter((m): m is number => m != null);
  const moralSchnitt = moralWerte.length ? moralWerte.reduce((a, b) => a + b, 0) / moralWerte.length : null;

  const naechsteId = sd.naechster ? gameState.season.matchdayIds[sd.naechster.nummer - 1] : null;
  const aufstellung = naechsteId && sd.naechster ? baueAufstellung(gameState, teamId, naechsteId, sd.naechster.karten) : {};

  const sdt = sd.spielerDesTages;
  const tagesSpieler = sdt ? spielerById.get(sdt.playerId) ?? null : null;

  return {
    kasse: baueKasse(gameState, teamId),
    sponsor: baueSponsor(gameState, teamId, sd.eigene?.rang ?? null),
    sponsorNachDraft: sponsorWartetAufDraft(gameState),
    kaderGroesse: kader.length,
    verletzte,
    belastet,
    tage: baueTage(gameState, teamId, saveId, sd.gespielteSpieltage),
    aufstellung,
    formKader,
    moralSchnitt,
    tageSpieler: tagesSpieler ? spielerAus(tagesSpieler) : null,
    tageSpielerDisziplin: sdt ? sdt.text.split(",")[0]!.trim() : null,
    minusHinweis: minuskartenHinweis(minuskartenFristFuer(gameState, teamId)),
    minusDringend: minuskartenDringend(minuskartenFristFuer(gameState, teamId)),
  };
}

/* ------------------------------------------------------------------ Tabellen-Ausschnitt */

export type TabellenZeileAuswahl<Z> = { zeile: Z; luecke: boolean };

/**
 * Ausschnitt „rund um dich“: Tabellenführer, Vorstandsziel, Sponsor-Soll, du und zwei Nachbarn je Seite, nächster Gegner,
 * erster Relegations- und Abstiegsplatz. Vor der ersten Wertung (kein Rang) die ersten Zeilen plus du und der Gegner.
 */
export function waehleTabellenZeilen<Z extends { teamId: string; rang: number | null; zone: string | null; istEigen: boolean; istGegner: boolean }>(
  zeilen: readonly Z[],
  opts: { vorstandRang: number | null; sollRang: number | null; max?: number },
): Array<TabellenZeileAuswahl<Z>> {
  const max = opts.max ?? 11;
  const n = zeilen.length;
  const idx = new Set<number>();
  const nimm = (i: number) => {
    if (i >= 0 && i < n && idx.size < max) idx.add(i);
  };
  const ich = zeilen.findIndex((z) => z.istEigen);
  nimm(0);
  nimm(ich);
  nimm(zeilen.findIndex((z) => z.istGegner));
  const nachRang = (r: number | null) => (r == null ? -1 : zeilen.findIndex((z) => z.rang === r));
  nimm(nachRang(opts.vorstandRang));
  nimm(nachRang(opts.sollRang));
  nimm(zeilen.findIndex((z) => z.zone === "playoff"));
  nimm(zeilen.findIndex((z) => z.zone === "abstieg"));
  // Liga 2: die erste Zeile unter den Aufstiegsrängen, damit die Linie dort stehen kann.
  const letzterAuf = zeilen.reduce((bis, z, i) => (z.zone === "aufstieg" || (z.zone === "playoff" && i < n / 2) ? i : bis), -1);
  if (letzterAuf >= 0) nimm(letzterAuf + 1);
  nimm(ich - 1);
  nimm(ich + 1);
  nimm(ich + 2);
  nimm(ich - 2);
  for (let i = 1; idx.size < Math.min(max, n) && i < n; i += 1) nimm(i);
  const sortiert = [...idx].sort((a, b) => a - b);
  return sortiert.map((i, k) => ({ zeile: zeilen[i]!, luecke: k > 0 && i - sortiert[k - 1]! > 1 }));
}

/* ------------------------------------------------------------------ Was zu tun ist */

export type ZuTunZeile = {
  id: string;
  art: "jetzt" | "warn" | "zeit";
  titel: string;
  detail: string;
  /** Zielansicht (GameFlow-/Postfach-`targetView`) oder `null` (Postfach). */
  ziel: string | null;
  spielerId?: string | null;
};

export type ZuTunEingabe = {
  naechsterSchritt: { titel: string; detail: string; ziel: string | null; blockiert: boolean } | null;
  entscheidungen: readonly AbgeleiteteEntscheidung[];
  inbox: ReadonlyArray<{ id: string; title: string; detail: string; severity: "critical" | "warning" | "info"; targetView?: string | null }>;
  max?: number;
};

const ENTSCHEIDUNG_ZIEL: Record<AbgeleiteteEntscheidung["ziel"]["art"], string> = {
  einsatzliste: "lineup",
  kader: "teams",
  spieler: "spieler",
  markt: "market",
  inbox: "inboxV2",
};

/** Der nächste Spielschritt zuerst (er hält „Weiter“ auf), dann Warnungen, dann Hinweise; gleiche Aussagen nur einmal. */
export function baueZuTun(eingabe: ZuTunEingabe): ZuTunZeile[] {
  const aus: ZuTunZeile[] = [];
  const s = eingabe.naechsterSchritt;
  if (s) aus.push({ id: "naechster-schritt", art: "jetzt", titel: s.titel, detail: s.detail, ziel: s.ziel });
  const rang = { jetzt: 0, warn: 1, zeit: 2 } as const;
  const rest: ZuTunZeile[] = [
    ...eingabe.entscheidungen.map((e): ZuTunZeile => ({
      id: e.id,
      art: e.ton === "grau" ? "zeit" : "warn",
      titel: e.titel,
      detail: e.detail,
      ziel: ENTSCHEIDUNG_ZIEL[e.ziel.art],
      spielerId: e.ziel.art === "spieler" ? e.ziel.playerId : null,
    })),
    ...eingabe.inbox.map((i): ZuTunZeile => ({
      id: `inbox-${i.id}`,
      art: i.severity === "info" ? "zeit" : "warn",
      titel: i.title,
      detail: i.detail,
      ziel: i.targetView ?? null,
    })),
  ];
  rest.sort((a, b) => rang[a.art] - rang[b.art]);
  const gesehen: Array<{ id: string; titel: string }> = [...aus];
  for (const z of rest) {
    if (inboxEintragIstDoppelt(z.titel, gesehen) || gesehen.some((g) => g.titel === z.titel)) continue;
    // Der nächste Schritt „… ansehen“ und der Postfach-Eintrag „… anschauen“ sagen dasselbe.
    if (s && z.ziel === s.ziel && /ergebnis/i.test(z.titel) && /ergebnis/i.test(s.titel)) continue;
    gesehen.push(z);
    aus.push(z);
  }
  return aus.slice(0, eingabe.max ?? 5);
}
