/**
 * KONTOBUCH UNSERER 40 TEAMS (Scheibe W0, 20.12.2026): dieselbe Sicht wie `kontobuch.ts` für die Auslandsklubs, nur LESEND auf den Ledgern, die unsere
 * Teams schon führen (`lib/finance/kontoauszug.ts`). Nichts wird neu gebucht, nichts im Spielablauf geändert.
 *
 * Aufgaben:
 *  1. Jede Art des Kontoauszugs bekommt eine Klasse (Quelle, Senke, Umlauf, Kredit, Start) und, wo es Geld aus dem Nichts gibt, die Kennzeichnung LOCH.
 *  2. Transfers werden nach der GEGENSEITE aufgeteilt: unter unseren Teams (Umlauf), ins Ausland (Grenze), mit dem freien Markt (Käufe: das Geld
 *     geht an niemanden, Verkäufe und Vertragsende: das Geld kommt von niemandem = Loch).
 *  3. Wächter „Geld bleibt erhalten“ (hart): Kasse = Startkasse + Summe aller Zeilen, je Team (Toleranz wie `tests/kontoauszug-vollstaendig.test.ts`).
 *     Gilt nur für Auszüge über alle Saisons (ohne `seasonId`), sonst fehlt der Anfangsstand.
 */
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { barBezahltBeiKauf } from "@/lib/finance/abloese-raten";
import { buildKontoauszuege, type KontoauszugArt } from "@/lib/finance/kontoauszug";
import { baueBuchungsKontext, bucheTransferEintrag } from "@/lib/season/transferbilanz-buchung";

export type UnsKlasse = "start" | "quelle" | "senke" | "kredit" | "netto" | "umlauf";

/** Zusatzarten für Transfers, aufgeteilt nach Gegenseite. */
export type UnsTransferArt =
  | "kauf_intern"
  | "verkauf_intern"
  | "verkauf_ausland"
  | "kauf_markt"
  | "kauf_ausland"
  | "verkauf_markt"
  | "vertragsende"
  | "kaderaufbau";

export type UnsArt = Exclude<KontoauszugArt, "transfer_kauf" | "transfer_verkauf" | "vertragsende_abloese" | "kaderaufbau"> | UnsTransferArt;

type ArtInfo = { klasse: UnsKlasse; loch: boolean; text: string };

const OHNE_TRANSFER: Record<Exclude<KontoauszugArt, "transfer_kauf" | "transfer_verkauf" | "vertragsende_abloese" | "kaderaufbau">, ArtInfo> = {
  startkasse: { klasse: "start", loch: false, text: "Startkasse" },
  handgeld: { klasse: "senke", loch: false, text: "Handgeld" },
  abloese_rate: { klasse: "umlauf", loch: false, text: "Ablöse-Raten unter unseren Teams (Käufer zahlt, Verkäufer erhält)" },
  abfindung_rate_spieltag: { klasse: "senke", loch: false, text: "Raten für aufgelöste Verträge (ausgezahltes Restgehalt, an niemanden)" },
  leiden_behandlung_spieltag: { klasse: "senke", loch: false, text: "Behandlung chronischer Leiden (an niemanden)" },
  strafzins_spieltag: { klasse: "senke", loch: false, text: "Strafzinsen auf eine Kasse im Minus (an niemanden)" },
  guthabenzins_spieltag: { klasse: "quelle", loch: false, text: "Guthabenzinsen (Geldplan rechnet sie ein)" },
  weiterverkauf_anteil: { klasse: "umlauf", loch: false, text: "Weiterverkaufsanteile unter unseren Teams (vom Gewinn)" },
  einsatz_bonus: { klasse: "umlauf", loch: false, text: "Einsatz-Boni unter unseren Teams" },
  einsatz_praemie: { klasse: "senke", loch: false, text: "Einsatzprämien an Spieler" },
  gehalt_zuschuss: { klasse: "umlauf", loch: false, text: "Gehaltszuschüsse unter unseren Teams" },
  freundschaftsspiel: { klasse: "quelle", loch: false, text: "Eintrittsgeld aus Freundschaftsspielen (in den Plan-Einnahmen der Geldregel)" },
  klubgespraech_geld: { klasse: "umlauf", loch: false, text: "Geld aus Klubgesprächen unter unseren Teams" },
  leihe_geld: { klasse: "umlauf", loch: false, text: "Leihgebühren und Kaufoptionen unter unseren Teams" },
  sponsor: { klasse: "quelle", loch: false, text: "Sponsor" },
  gehalt_und_sponsor_saisonende: { klasse: "netto", loch: false, text: "Gehalt und Sponsor netto (Saisonende)" },
  gehalt_spieltag: { klasse: "senke", loch: false, text: "Gehälter" },
  sponsor_basis_spieltag: { klasse: "quelle", loch: false, text: "Sponsor-Basis" },
  tv_geld_spieltag: { klasse: "quelle", loch: false, text: "TV-Gelder" },
  tv_korrektur_spieltag: { klasse: "quelle", loch: false, text: "TV-Gelder Korrektur" },
  rang_abschlag_spieltag: { klasse: "quelle", loch: false, text: "Rangprämie Abschläge" },
  rang_schlussausgleich: { klasse: "quelle", loch: false, text: "Rangprämie Schlussausgleich" },
  gebaeude_einnahme_spieltag: { klasse: "quelle", loch: false, text: "Gebäude-Einnahmen" },
  gebaeude_unterhalt_spieltag: { klasse: "senke", loch: false, text: "Gebäude-Unterhalt" },
  marketing_spieltag: { klasse: "quelle", loch: false, text: "Marketing" },
  reisekosten: { klasse: "umlauf", loch: false, text: "Auswärtsfahrten in den Reisetopf" },
  reisetopf: { klasse: "umlauf", loch: false, text: "Reisetopf der Liga (ganz zurück)" },
  strafe_karte: { klasse: "umlauf", loch: false, text: "Geldstrafen für Karten in den Liga-Topf" },
  strafe_einbehalt: { klasse: "quelle", loch: false, text: "Strafen aus dem Gehalt einbehalten (sonst an den Spieler)" },
  strafen_topf: { klasse: "umlauf", loch: false, text: "Strafen-Topf der Liga (ganz zurück)" },
  scouting_auftrag_spieltag: { klasse: "senke", loch: false, text: "Scouting-Aufträge" },
  tickets_spieltag: { klasse: "quelle", loch: false, text: "Ticket-Einnahmen" },
  dauerkarten: { klasse: "quelle", loch: false, text: "Dauerkarten" },
  arena_ausbau: { klasse: "senke", loch: false, text: "Arena-Ausbau" },
  medaillen: { klasse: "quelle", loch: false, text: "Medaillen" },
  farb_meister: { klasse: "quelle", loch: false, text: "Farb-Meister" },
  kredit_zins_spieltag: { klasse: "kredit", loch: false, text: "Kreditzins" },
  kredit_tilgung_spieltag: { klasse: "kredit", loch: false, text: "Kredittilgung" },
  kredit_eingang_spieltag: { klasse: "kredit", loch: false, text: "Kreditrückfluss" },
  kredit_aufnahme: { klasse: "kredit", loch: false, text: "Kredit aufgenommen" },
  kredit_vergabe: { klasse: "kredit", loch: false, text: "Kredit vergeben" },
  kredit_rate_saisonende: { klasse: "kredit", loch: false, text: "Kreditrate Saisonende" },
  kredit_abloesung: { klasse: "kredit", loch: false, text: "Kredit abgelöst" },
  gebaeude_bau: { klasse: "senke", loch: false, text: "Gebäudebau" },
  gebaeude_rueckbau: { klasse: "senke", loch: false, text: "Gebäude-Rückbau (Erstattung)" },
  gebaeude_wartung: { klasse: "senke", loch: false, text: "Gebäude-Wartung" },
  gebaeude_unterhalt_saisonende: { klasse: "senke", loch: false, text: "Gebäude-Unterhalt (Saisonende)" },
  gebaeude_einnahme_saisonende: { klasse: "quelle", loch: false, text: "Gebäude-Einnahmen (Saisonende)" },
  sponsor_ereignis: { klasse: "quelle", loch: false, text: "Sponsorentermine" },
  ereignis: { klasse: "senke", loch: false, text: "Ereignis-Briefe" },
  marketing_aktion: { klasse: "senke", loch: false, text: "Marketing-Aktionen" },
  vorschuss_rate: { klasse: "senke", loch: false, text: "Vorschuss-Rückzahlungen" },
  apron: { klasse: "senke", loch: false, text: "Apron" },
  vorstandsziele: { klasse: "quelle", loch: false, text: "Vorstandsziele" },
  vorstand_praemien: { klasse: "quelle", loch: false, text: "Vorstandsprämien" },
  notfall_kasse: { klasse: "quelle", loch: true, text: "Notfall-Kasse der KI (Geld aus dem Nichts)" },
};

export const UNS_ARTEN: Record<UnsArt, ArtInfo> = {
  ...OHNE_TRANSFER,
  kauf_intern: { klasse: "umlauf", loch: false, text: "Ablöse gezahlt an eigenes Team" },
  verkauf_intern: { klasse: "umlauf", loch: false, text: "Ablöse erhalten von eigenem Team (ab W1 ohne Restgehalt, ältere Zeilen nach Restgehalt)" },
  verkauf_ausland: { klasse: "umlauf", loch: false, text: "Verkauf ins Ausland (ab W1 ohne Restgehalt, ältere Zeilen nach Restgehalt)" },
  kauf_ausland: { klasse: "umlauf", loch: false, text: "Ablöse ans Ausland gezahlt" },
  kauf_markt: { klasse: "senke", loch: false, text: "Kauf vom freien Markt: Ablöse an niemanden" },
  verkauf_markt: { klasse: "quelle", loch: true, text: "Verkauf an den freien Markt: Geld von niemandem" },
  vertragsende: { klasse: "quelle", loch: true, text: "Vertragsende-Ablöse: Geld von niemandem (ab W1 nur noch der erste Draft-Vertrag)" },
  kaderaufbau: { klasse: "start", loch: false, text: "Kaderaufbau Saison 1 (aus dem Startbudget)" },
};

const r2 = (v: number): number => Math.round(v * 100) / 100;
/** Rundungsrauschen wie im Test des Kontoauszugs: jede Zeile ist auf 0,01 gerundet, die Kasse bei jeder Buchung einzeln. */
export const UNS_TOLERANZ = 0.15;

export type UnsTeamAuszug = {
  teamId: string;
  startkasse: number;
  kasse: number;
  /** Summe aller Zeilen ohne Startkasse. */
  saldo: number;
  /** kasse − startkasse − saldo (soll 0 sein). Nur bei vollem Auszug gebildet, sonst `null`. */
  abweichung: number | null;
  jeArt: Partial<Record<UnsArt, number>>;
};

export type UnsKontobuch = {
  teams: UnsTeamAuszug[];
  /** Summe je Art über alle Teams. */
  jeArt: Partial<Record<UnsArt, number>>;
  quellen: number;
  senken: number;
  /** Kredite netto (Bank: positiv = Bank gab, negativ = Rückzahlung samt Zins; unter Teams hebt sich der Rest auf). */
  kredite: number;
  netto: number;
  loecher: Partial<Record<UnsArt, number>>;
  loecherSumme: number;
  /** Geld über die Grenze ins Ausland (positiv = das Ausland hat uns bezahlt, nach Restgehalt). */
  grenzeNetto: number;
  /** Restgehalt, das beim Verkauf vom Erlös abgezogen wurde (ohne Kaderaufbau): geht an niemanden, ist also Geld, das die Welt verlässt. */
  restgehalt: number;
  /** Ablösen unter unseren Teams: gezahlt (negativ) und erhalten (positiv), Unterschied = Restgehalt der Verkäufer. */
  internGezahlt: number;
  internErhalten: number;
  verstoesse: string[];
  warnungen: string[];
};

type TransferZeile = { teamId: string; art: UnsTransferArt; betrag: number; /** Art, unter der der Kontoauszug dieselbe Zeile führt (für den Abgleich). */ alt: KontoauszugArt };

function transferZeilen(gs: GameState, seasonId: string | null): { zeilen: TransferZeile[]; restgehalt: number } {
  const eigene = new Set(gs.teams.map((t) => t.teamId));
  const kontext = baueBuchungsKontext(gs.transferHistory ?? [], gs.season?.matchdayIds?.length ?? null);
  const out: TransferZeile[] = [];
  let restgehalt = 0;
  const add = (e: TransferHistoryEntry, teamId: string | null, art: UnsTransferArt, betrag: number, alt: KontoauszugArt) => {
    if (!teamId || !Number.isFinite(betrag) || r2(betrag) === 0) return;
    if (seasonId && e.seasonId !== seasonId) return;
    out.push({ teamId, art, betrag: r2(betrag), alt });
  };
  for (const e of gs.transferHistory ?? []) {
    const aufbau = (e.transferType === "buy" || e.transferType === "sell") && bucheTransferEintrag(e, kontext).art === "kaderaufbau";
    const altArt: KontoauszugArt = aufbau ? "kaderaufbau" : e.transferType === "buy" ? "transfer_kauf" : e.transferType === "sell" ? "transfer_verkauf" : "vertragsende_abloese";
    if (e.transferType === "buy") {
      // Ein Kauf im Kaderaufbau (Saison 1, aus dem Startbudget) bleibt eigene Art; sonst nach Gegenseite.
      add(e, e.toTeamId, aufbau ? "kaderaufbau" : e.fromTeamId && eigene.has(e.fromTeamId) ? "kauf_intern" : istAuslandKlubId(e.fromTeamId) ? "kauf_ausland" : "kauf_markt", -barBezahltBeiKauf(e), altArt);
    } else if (e.transferType === "sell") {
      const betrag = e.netCashImpact ?? e.fee;
      // Ein Auslandsangebot zählt immer als Grenze, auch im Fenster von Saison 1 (der Kontoauszug führt es dort unter `kaderaufbau`).
      const art: UnsTransferArt =
        e.source === "auslandsangebot" ? "verkauf_ausland" : aufbau ? "kaderaufbau" : e.toTeamId && eigene.has(e.toTeamId) ? "verkauf_intern" : "verkauf_markt";
      add(e, e.fromTeamId, art, betrag, altArt);
      if ((!seasonId || e.seasonId === seasonId) && art !== "kaderaufbau") restgehalt += e.buyoutCost ?? 0;
    } else if (e.transferType === "contract_exit") {
      add(e, e.fromTeamId, "vertragsende", e.netCashImpact ?? e.fee, altArt);
    }
  }
  return { zeilen: out, restgehalt: r2(restgehalt) };
}

/**
 * Kontobuch unserer Teams. Ohne `seasonId`: alle Saisons, mit dem Wächter „Kasse = Startkasse + Summe der Zeilen“. Mit `seasonId`: nur die Zeilen
 * dieser Saison (keine Abweichung, denn der Anfangsstand fehlt).
 */
export function kontobuchUns(gs: GameState, seasonId?: string | null): UnsKontobuch {
  const saison = seasonId ?? null;
  const auszuege = buildKontoauszuege(gs, saison);
  const { zeilen: transfers, restgehalt } = transferZeilen(gs, saison);
  const proTeam = new Map<string, Partial<Record<UnsArt, number>>>();
  const gesamt: Partial<Record<UnsArt, number>> = {};
  const buche = (teamId: string, art: UnsArt, betrag: number) => {
    const t = proTeam.get(teamId) ?? proTeam.set(teamId, {}).get(teamId)!;
    t[art] = r2((t[art] ?? 0) + betrag);
    gesamt[art] = r2((gesamt[art] ?? 0) + betrag);
  };
  const verstoesse: string[] = [];
  const warnungen: string[] = [];

  // Alle Arten außer den vier Transfer-Arten kommen aus dem Kontoauszug, die Transfer-Arten aus der Aufteilung nach Gegenseite.
  const transferArten = new Set<KontoauszugArt>(["transfer_kauf", "transfer_verkauf", "vertragsende_abloese", "kaderaufbau"]);
  const ausKonto: Record<string, number> = {};
  for (const [teamId, a] of auszuege) {
    for (const [art, v] of Object.entries(a.jeArt) as Array<[KontoauszugArt, number]>) {
      if (transferArten.has(art)) {
        ausKonto[art] = r2((ausKonto[art] ?? 0) + v);
        continue;
      }
      buche(teamId, art as UnsArt, v);
    }
  }
  const ausSplit: Record<string, number> = {};
  for (const z of transfers) {
    buche(z.teamId, z.art, z.betrag);
    ausSplit[z.alt] = r2((ausSplit[z.alt] ?? 0) + z.betrag);
  }
  // Der Kaderaufbau trägt Käufe und Verkäufe zusammen: im Kontoauszug unter derselben Art `kaderaufbau`.
  for (const art of transferArten) {
    const d = (ausKonto[art] ?? 0) - (ausSplit[art] ?? 0);
    if (Math.abs(d) > UNS_TOLERANZ * Math.max(1, gs.teams.length)) verstoesse.push(`Transfers ${art}: Aufteilung nach Gegenseite ${(ausSplit[art] ?? 0).toFixed(1)} ≠ Kontoauszug ${(ausKonto[art] ?? 0).toFixed(1)}`);
  }

  const teams: UnsTeamAuszug[] = gs.teams.map((t) => {
    const a = auszuege.get(t.teamId);
    const jeArt = proTeam.get(t.teamId) ?? {};
    const volle = saison === null;
    const abweichung = volle && a ? r2(t.cash - a.startkasse - a.saldo) : null;
    if (abweichung !== null && Math.abs(abweichung) > UNS_TOLERANZ) {
      verstoesse.push(`Team ${t.teamId}: Kasse ${t.cash.toFixed(1)} ≠ Startkasse ${a!.startkasse.toFixed(1)} + Zeilen ${a!.saldo.toFixed(1)}, ungebucht ${abweichung.toFixed(2)} C (${abweichung > 0 ? "Geld aus dem Nichts" : "Geld verschwunden"})`);
    }
    return { teamId: t.teamId, startkasse: a?.startkasse ?? 0, kasse: t.cash, saldo: a?.saldo ?? 0, abweichung, jeArt };
  });

  let quellen = 0;
  let senken = 0;
  let kredite = 0;
  let netto = 0;
  let loecherSumme = 0;
  const loecher: Partial<Record<UnsArt, number>> = {};
  for (const [art, v] of Object.entries(gesamt) as Array<[UnsArt, number]>) {
    const info = UNS_ARTEN[art];
    if (info.klasse === "quelle") quellen += v;
    else if (info.klasse === "senke") senken += v;
    else if (info.klasse === "kredit") kredite += v;
    else if (info.klasse === "netto") netto += v;
    if (info.loch) {
      loecher[art] = v;
      loecherSumme += v;
    }
  }
  if (loecherSumme > 0) {
    const teile = (Object.entries(loecher) as Array<[UnsArt, number]>).map(([a, v]) => `${UNS_ARTEN[a].text.split(":")[0]} ${v.toFixed(0)}`).join(", ");
    warnungen.push(`Geld aus dem Nichts bei uns: ${loecherSumme.toFixed(0)} C (${teile})`);
  }
  if (restgehalt > 0) warnungen.push(`Restgehalt beim Verkauf: ${restgehalt.toFixed(0)} C werden vom Erlös abgezogen und gehen an niemanden (Konzept 15.9: der Käufer übernimmt ab dem Wechsel)`);
  const markt = gesamt.kauf_markt ?? 0;
  if (markt < 0) warnungen.push(`Geld verschwindet: ${(-markt).toFixed(0)} C Ablösen an den freien Markt gehen an niemanden`);
  return {
    teams,
    jeArt: gesamt,
    quellen: r2(quellen),
    senken: r2(senken),
    kredite: r2(kredite),
    netto: r2(netto),
    loecher,
    loecherSumme: r2(loecherSumme),
    grenzeNetto: r2(gesamt.verkauf_ausland ?? 0),
    restgehalt,
    internGezahlt: r2(gesamt.kauf_intern ?? 0),
    internErhalten: r2(gesamt.verkauf_intern ?? 0),
    verstoesse,
    warnungen,
  };
}

/** Lesbare Zusammenfassung für das Skript. */
export function kontobuchUnsAlsText(k: UnsKontobuch, titel = "Kontobuch unserer Teams"): string {
  const c = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}`;
  const rows: string[] = [`${titel}: ${k.teams.length} Teams, Kasse ${k.teams.reduce((a, t) => a + t.kasse, 0).toFixed(0)} C`];
  rows.push(`  Quellen ${c(k.quellen)} C (davon Löcher ${c(k.loecherSumme)}), Senken ${c(k.senken)} C, Kredite netto ${c(k.kredite)} C, netto gebucht ${c(k.netto)} C, über die Grenze ${c(k.grenzeNetto)} C`);
  for (const art of Object.keys(UNS_ARTEN) as UnsArt[]) {
    if (k.jeArt[art] === undefined || k.jeArt[art] === 0) continue;
    rows.push(`  ${UNS_ARTEN[art].text.padEnd(60)} ${c(k.jeArt[art]!).padStart(9)} ${UNS_ARTEN[art].loch ? " <- LOCH" : ""}`);
  }
  const ungebucht = k.teams.filter((t) => t.abweichung !== null && Math.abs(t.abweichung) > UNS_TOLERANZ);
  rows.push(k.teams.some((t) => t.abweichung !== null) ? (ungebucht.length === 0 ? "  Geld bleibt erhalten: JA, Kasse = Startkasse + alle Zeilen, je Team" : `  Geld bleibt erhalten: NEIN, ${ungebucht.length} Teams mit ungebuchter Änderung`) : "  (Auszug nur einer Saison: kein Abgleich mit der Kasse)");
  if (k.verstoesse.length > 0) rows.push(`VERSTÖSSE (${k.verstoesse.length}):\n  - ${k.verstoesse.slice(0, 20).join("\n  - ")}`);
  if (k.warnungen.length > 0) rows.push(`Hinweise (${k.warnungen.length}):\n  - ${k.warnungen.slice(0, 20).join("\n  - ")}`);
  return rows.join("\n");
}
