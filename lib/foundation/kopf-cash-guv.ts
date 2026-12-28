/**
 * MINI-GUV DER CASH-KACHEL (Chris 22.12.): beim Hovern über „Cash“ die Saison als Einnahmen und Ausgaben nach Gruppen,
 * bisher gebucht und noch erwartet bis Saisonende, darunter Kasse heute und Prognose.
 *
 * Rechnet nichts Neues: alles kommt aus dem Modell der Finanzseite (`buildFinanzSeiteModell`: Kontoauszug und Prognose-Posten).
 * Hier wird nur in Gruppen sortiert. Darum gilt immer: Start + bisher = Kasse heute und Kasse heute + noch = Prognose der Finanzseite.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildFinanzSeiteModell, type FinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import type { KontoauszugArt } from "@/lib/finance/kontoauszug";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";

export const CASH_GRUPPEN = [
  "sponsor",
  "tv",
  "zuschauer",
  "dauerkarten",
  "werbung",
  "praemien",
  "transfers",
  "gehaelter",
  "gebaeude",
  "kredite",
  "apron",
  "sonstiges",
] as const;
export type CashGruppe = (typeof CASH_GRUPPEN)[number];

export const CASH_GRUPPEN_NAME: Record<CashGruppe, string> = {
  sponsor: "Sponsoren",
  tv: "TV-Gelder",
  zuschauer: "Tickets Spiele",
  dauerkarten: "Dauerkarten",
  werbung: "Werbung",
  praemien: "Prämien und Ziele",
  transfers: "Transfers",
  gehaelter: "Gehälter",
  gebaeude: "Gebäude",
  kredite: "Kredite",
  apron: "Apron (Gehaltsgrenze)",
  sonstiges: "Sonstiges",
};

const GRUPPE_JE_ART: Partial<Record<KontoauszugArt, CashGruppe>> = {
  sponsor: "sponsor",
  sponsor_basis_spieltag: "sponsor",
  rang_abschlag_spieltag: "sponsor",
  rang_schlussausgleich: "sponsor",
  sponsor_ereignis: "sponsor",
  // Saisonabrechnung ohne Spieltagsbuchung: Sponsor und Gehalt stehen dort in einer Zeile.
  gehalt_und_sponsor_saisonende: "sponsor",
  tv_geld_spieltag: "tv",
  tv_korrektur_spieltag: "tv",
  tickets_spieltag: "zuschauer",
  dauerkarten: "dauerkarten",
  marketing_spieltag: "werbung",
  medaillen: "praemien",
  farb_meister: "praemien",
  vorstandsziele: "praemien",
  vorstand_praemien: "praemien",
  kaderaufbau: "transfers",
  transfer_kauf: "transfers",
  transfer_verkauf: "transfers",
  handgeld: "transfers",
  abloese_rate: "transfers",
  abfindung_rate_spieltag: "transfers",
  leiden_behandlung_spieltag: "gehaelter",
  weiterverkauf_anteil: "transfers",
  einsatz_bonus: "transfers",
  vertragsende_abloese: "transfers",
  klubgespraech_geld: "transfers",
  freundschaftsspiel: "sonstiges",
  leihe_geld: "transfers",
  einsatz_praemie: "gehaelter",
  gehalt_spieltag: "gehaelter",
  gebaeude_einnahme_spieltag: "gebaeude",
  gebaeude_unterhalt_spieltag: "gebaeude",
  gebaeude_bau: "gebaeude",
  gebaeude_rueckbau: "gebaeude",
  gebaeude_wartung: "gebaeude",
  gebaeude_unterhalt_saisonende: "gebaeude",
  gebaeude_einnahme_saisonende: "gebaeude",
  arena_ausbau: "gebaeude",
  kredit_zins_spieltag: "kredite",
  strafzins_spieltag: "kredite",
  guthabenzins_spieltag: "kredite",
  kredit_tilgung_spieltag: "kredite",
  kredit_eingang_spieltag: "kredite",
  kredit_aufnahme: "kredite",
  kredit_vergabe: "kredite",
  kredit_rate_saisonende: "kredite",
  kredit_abloesung: "kredite",
  apron: "apron",
};

/** Schlüssel der Prognose-Posten der Finanzseite (GuV-Posten und ihre Zusatzzeilen). `spieltag_gebucht` wird je Gruppe abgezogen. */
const GRUPPE_JE_POSTEN: Record<string, CashGruppe> = {
  sponsor: "sponsor",
  sponsorereignisse: "sponsor",
  tvgeld: "tv",
  tickets: "zuschauer",
  dauerkarten: "dauerkarten",
  dauerkarten_erhalten: "dauerkarten",
  marketing: "werbung",
  medaillen: "praemien",
  boardziele: "praemien",
  gehaelter: "gehaelter",
  gebaeude_einnahme: "gebaeude",
  gebaeude_unterhalt: "gebaeude",
  kreditzins: "kredite",
  kredittilgung: "kredite",
  apron: "apron",
  abfindungsraten: "transfers",
  vormerk_kauf: "transfers",
  vormerk_verkauf: "transfers",
  einsatz_boni: "transfers",
  abloese_raten: "transfers",
};

export type CashGuvZeile = { gruppe: CashGruppe; name: string; bisher: number; noch: number };

export type CashGuv = {
  saisonNummer: number;
  spieltag: number;
  spieltageGesamt: number;
  /** Kasse vor der ersten Buchung dieser Saison (in Saison 1 die Startkasse). */
  start: number;
  zeilen: CashGuvZeile[];
  summeBisher: number;
  summeNoch: number;
  kasse: number;
  prognoseEnde: number;
  saisonendeGebucht: boolean;
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const zaehlt = (v: number) => Math.abs(v) >= 0.05;

export function cashGuvAusModell(m: FinanzSeiteModell): CashGuv {
  const zeilen = m.kontoauszug.zeilen.filter((z) => z.art !== "startkasse" && (m.saisonendeGebucht || z.phase !== "saisonende"));
  const posten = m.saisonendeGebucht ? [] : (m.verlauf[m.verlauf.length - 1]?.prognosePosten ?? []).filter((p) => p.key !== "spieltag_gebucht");
  // Ohne eigene TV-Zeile steckt das TV-Geld in der Sponsor-Buchung je Spieltag: dann beides als eine Gruppe, sonst wäre die Aufteilung falsch.
  const tvInSponsor = zeilen.some((z) => z.art === "sponsor_basis_spieltag") && !zeilen.some((z) => z.art === "tv_geld_spieltag");
  const umlenken = (g: CashGruppe): CashGruppe => (tvInSponsor && g === "tv" ? "sponsor" : g);

  const bisher = new Map<CashGruppe, number>();
  const gebuchtJeSpieltag = new Map<CashGruppe, number>();
  const noch = new Map<CashGruppe, number>();
  const dazu = (map: Map<CashGruppe, number>, g: CashGruppe, betrag: number) => map.set(g, (map.get(g) ?? 0) + betrag);

  for (const z of zeilen) {
    const g = umlenken(GRUPPE_JE_ART[z.art] ?? "sonstiges");
    dazu(bisher, g, z.betrag);
    if (z.quelle === "spieltagFinanzen") dazu(gebuchtJeSpieltag, g, z.betrag);
  }
  if (!m.saisonendeGebucht) {
    // Prognose-Posten sind die GANZE Saison; was je Spieltag schon gebucht ist, steckt in der Kasse.
    for (const p of posten) dazu(noch, umlenken(GRUPPE_JE_POSTEN[p.key] ?? "sonstiges"), p.betrag);
    for (const [g, betrag] of gebuchtJeSpieltag) dazu(noch, g, -betrag);
  }
  const erwartet = m.prognoseEnde - m.kasse;
  const rest = erwartet - [...noch.values()].reduce((s, v) => s + v, 0);
  if (zaehlt(rest)) dazu(noch, "sonstiges", rest);

  const liste = CASH_GRUPPEN.map((g) => ({ gruppe: g, name: g === "sponsor" && tvInSponsor ? "Sponsor und TV" : CASH_GRUPPEN_NAME[g], bisher: r2(bisher.get(g) ?? 0), noch: r2(noch.get(g) ?? 0) })).filter(
    (z) => zaehlt(z.bisher) || zaehlt(z.noch),
  );
  const summeBisher = r2(zeilen.reduce((s, z) => s + z.betrag, 0));
  return {
    saisonNummer: m.saisonNummer,
    spieltag: m.spieltag,
    spieltageGesamt: m.spieltageGesamt,
    start: r2(m.kasse - summeBisher),
    zeilen: liste,
    summeBisher,
    summeNoch: r2(erwartet),
    kasse: m.kasse,
    prognoseEnde: m.prognoseEnde,
    saisonendeGebucht: m.saisonendeGebucht,
  };
}

export function baueCashGuv(gameState: GameState, teamId: string): CashGuv {
  return cashGuvAusModell(buildFinanzSeiteModell(gameState, teamId, buildFinancesViewModel(gameState, teamId)));
}
