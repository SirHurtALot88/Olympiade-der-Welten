/**
 * GELD_REST: AUS DEM SPIELSTAND RECHNEN UND EINFRIEREN (24.12., Doku `docs/regeln/geld-rest.md`). Die Formel steht in `geld-rest-modell.ts`, gelesen wird nur ueber `geld-rest-stand.ts`.
 *
 *   Vorab-Schaetzung   beim Saisonwechsel und am Ende des Startdrafts (und als Rueckfall beim Laden): Grundlage der Anzeige, des Vorstands und der KI bis zum Stichtag.
 *   Stichtag           direkt vor der Wertung des ersten Spieltags (`sichereSponsorTopf`): neu gerechnet und fuer die Saison fest (TV, fester Sponsor, Vorstandsbasis).
 *
 * Vor und waehrend des Startdrafts gibt es keinen Stand: dann gilt die bisherige Rechnung (halb leere Kader waeren kein Massstab, 21.12.), samt Draft-Geld.
 * Nur die Sponsorangebote vor dem Draft rechnen schon nach der neuen Regel, mit Richtwerten fuer volle Kader und die Kasse nach dem Draft (`geldRestGrundVorDraft`).
 * Unterschriebene Betraege bleiben (`sponsorTopf.zugesagt`): verschiebt sich der Rest danach, faengt das TV-Geld es auf.
 * Liga 1 und Liga 2 sind die unseren; das Ausland liest weiter `LIGAGELD.summeJeKlub` und bleibt unberuehrt.
 */
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { MARKETING_TV_ABZUG, marketingWachstumAktivFuer } from "@/lib/resolve/marketing-wachstum";
import { geldPlanKostenFuer } from "@/lib/resolve/geld-plan-kosten";
import { geldLueckenFuer } from "@/lib/resolve/geld-luecken";
import { geplanteVorstandPraemie } from "@/lib/sponsors/geld-luecken-vorstand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwarteteKiGeldBauten } from "@/lib/ai/ki-geld-bau-aussicht";
import { geldGebaeudeImBau } from "@/lib/facilities/gebaeude-ertrag";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/gebaeude-saisonbetraege";
import { kaderJahresgehaltAmSpieltag, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { eigeneSponsorenAktivFuer } from "@/lib/resolve/eigene-sponsoren";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { lohnWachstumFuer } from "@/lib/resolve/lohn-wachstum";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { sponsorLosFuer, sponsorLosSaat } from "@/lib/resolve/sponsor-los";
import { einnahmenFaktorFuer, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { sponsorTreueAktivFuer } from "@/lib/resolve/sponsor-treue";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { freundschaftsEinnahme } from "@/lib/klub/klub-spiel";
import { markenAnteile } from "@/lib/sponsors/eigene-sponsoren-marke";
import { berechneGeldRest, GELD_REST, kostenMitFehlendenPlaetzen, lohnWachstumFaktor, type GeldRestLiga, type JeLiga } from "@/lib/sponsors/geld-rest-modell";
import type { GeldRestStand } from "@/lib/sponsors/geld-rest-stand";
import { LIGAGELD, ligageldMitte } from "@/lib/sponsors/ligageld-modell";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { erwartetesLosZielMax, losSterne, liga2SockelPlus, SPONSOR_LIGA2, sternfaktor, treueBonusSterne, wagnisFaktor, zielMaxFuer } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorSterne, SponsorVertragsformArt } from "@/lib/sponsors/sponsor-topf-typen";
import type { SponsorTypWerte } from "@/lib/sponsors/sponsor-typen-modell";
import { sponsorTypenAktivFuer } from "@/lib/sponsors/sponsor-typen-spielstand";
import { SPONSOR_VERTRAGSFORM, vertragsformZahlen, vertragsformSternfaktor } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { vertragsformGilt } from "@/lib/sponsors/sponsor-vertragsform-spielstand";
import { markeJeKlub, sponsorFaktor, sponsorFaktorRoh, sponsorLigaVon, teamPlanPosten } from "@/lib/sponsors/sponsor-topf-eingaben";
import { runde1, SPONSOR_TOPF, treueBonus } from "@/lib/sponsors/sponsor-topf-modell";
import { zinsJeSpieltag } from "@/lib/finance/zinsen";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { TV_AUFSCHLAG, tvAufschlagAktivFuer } from "@/lib/resolve/tv-aufschlag";
import { SPONSOR_MIX, sponsorMixAktivFuer } from "@/lib/resolve/sponsor-mix";
import { sponsorSternGewichtFuer } from "@/lib/resolve/sponsor-sterne-gewicht";
import { EINNAHMEN_FANS, einnahmenFansAktivFuer, fanEinnahmenFaktorFuer } from "@/lib/resolve/einnahmen-fans";

function geldRestGilt(gameState: GameState): boolean {
  return geldRestFuer(gameState) === "neu" && ligageldAktiv(gameState) && eigeneSponsorenAktivFuer(gameState);
}

/** Gilt die Regel fuer diesen Stand (Stempel, TV-Geld, feste Sponsoren, keine laufende Draft-Phase, Kader gedraftet)? */
export function geldRestRechenbar(gameState: GameState): boolean {
  if (!geldRestGilt(gameState)) return false;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.status !== "fertig") return false;
  if (gameState.seasonState.leagueSetupStatus === "in_progress") return false;
  return gameState.rosters.length >= gameState.teams.length * GELD_REST.kaderAbDraftJeTeam;
}

type Posten = {
  gehalt: number;
  unterhalt: number;
  kader: number;
  kasse: number;
  /** Plan-Einnahmen, die vom Rest abgehen (mit Vertragsform: mit den Boni der Plan-Tabelle, unabhaengig von der Unterschrift). */
  /** Marketing-Geld im Plan (mit Faktoren, steckt in `eigen`) und ohne Faktoren (Grundlage des Ankers). */
  marketing: number;
  marketingBasis: number;
  eigen: number;
  /** Plan-Einnahmen, mit denen der Vorstand rechnet (mit Vertragsform: die Boni des unterschriebenen Angebots). */
  eigenVorstand: number;
  boni: number;
  farb: number;
  treue: number;
  sockel: number;
  zugesagt: { garantie: number; erwartung: number } | null;
  /** Vertragsform: laufender Vertrag, der in dieser Saison nicht neu unterschrieben ist. */
  /** Sterne des laufenden Vertrags (auch unterschrieben); `null` ohne Sterne-Vertrag. */
  sterne: SponsorSterne | null;
  laufendeForm: { sterne: SponsorSterne; form: SponsorVertragsformArt; typWerte?: SponsorTypWerte } | null;
};

/** GELD_PLAN_KOSTEN: gemessene Vorstandspraemie und Nebenkosten ab Saison 2 (Saison 1 rechnet wie bisher). */
function planKostenGilt(gameState: GameState): boolean {
  return geldPlanKostenFuer(gameState) === "neu" && parseSeasonNumber(gameState.seasonState.seasonId) >= 2;
}

/** Erwarteter Sternfaktor des unterschriebenen Angebots, je Liga gemittelt (1 ohne Sterne). */
function sterneMittelJeLiga(gameState: GameState, ids: Record<GeldRestLiga, string[]>): JeLiga {
  const aus: JeLiga = { 1: 1, 2: 1 };
  if (!sponsorSterneAktiv(gameState)) return aus;
  const ruf = rufFuer(gameState);
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  for (const l of [1, 2] as const) {
    if (ids[l].length === 0) continue;
    const werte = ids[l].map((id) => {
      const stufe = ruf[id]?.stufe ?? 3;
      return ausgelost ? erwartetesLosZielMax(stufe, false, sternfaktor) : sternfaktor(stufe);
    });
    aus[l] = werte.reduce((s, w) => s + w, 0) / werte.length || 1;
  }
  return aus;
}

/** Die Sterne des mittleren der drei Angebote je Klub (ausgelost bzw. die eigene Ruf-Stufe) und ihr Faktor. */
function mittlereSterne(gameState: GameState, ids: Record<GeldRestLiga, string[]>): Record<string, { sterne: SponsorSterne; faktor: number }> {
  const ruf = rufFuer(gameState);
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  const saat = sponsorLosSaat(gameState);
  const aus: Record<string, { sterne: SponsorSterne; faktor: number }> = {};
  const typen = sponsorTypenAktivFuer(gameState);
  for (const id of [...ids[1], ...ids[2]]) {
    const stufe = ruf[id]?.stufe ?? 3;
    const sterne = ausgelost ? losSterne(saat, gameState.season.id, id, stufe)[1] : stufe;
    // `sponsorTypen`: die Faktoren der Typen sind so gesetzt, dass das gewaehlte Angebot im Liga-Schnitt beim Basiswert liegt.
    aus[id] = { sterne, faktor: typen ? 1 : SPONSOR_VERTRAGSFORM.sternfaktor[sterne] };
  }
  return aus;
}

/** Erwarteter fester Sockel-Zuschlag der Liga 2 fuer ein Team dieser Ruf-Stufe, solange noch kein Vertrag unterschrieben ist. */
function liga2SockelErwartet(stufe: SponsorSterne, ausgelost: boolean): number {
  if (!ausgelost) return liga2SockelPlus(stufe);
  return erwartetesLosZielMax(stufe, true, (s) => liga2SockelPlus(s));
}

/** `richtwert`: vor dem Draft zaehlt beim Marketing der Wert eines vollen Kaders (der heutige haengt an den noch fehlenden Spielern und wuerde mit jedem Pick schwanken). */
function postenJeTeam(gameState: GameState, richtwert = false): Record<string, Posten> {
  const faktorArena = fanEinnahmenFaktorFuer(gameState, "arena");
  const faktorMarketing = fanEinnahmenFaktorFuer(gameState, "marketing");
  const faktorSponsor = sponsorFaktor(gameState);
  const kaderJe = new Map<string, number>();
  for (const r of gameState.rosters) kaderJe.set(r.teamId, (kaderJe.get(r.teamId) ?? 0) + 1);
  const ligaVon = new Map(gameState.teams.map((t) => [t.teamId, sponsorLigaVon(gameState, t.teamId)] as const));
  const klubsJeLiga: Record<number, number> = {};
  for (const liga of ligaVon.values()) klubsJeLiga[liga] = (klubsJeLiga[liga] ?? 0) + 1;
  const sterne = sponsorSterneAktiv(gameState);
  const ruf = sterne ? rufFuer(gameState) : null;
  const ohneRang = sponsorOhneRangGilt(gameState);
  const ausgelost = sponsorLosFuer(gameState) === "neu";
  const saison = gameState.seasonState.seasonId;
  const treueRegel = sponsorTreueAktivFuer(gameState);
  const vertragsformen = vertragsformGilt(gameState);
  const saetze = zinsSaetzeFuer(gameState);
  const spieltage = spieltageDerSaison(gameState);
  const aus: Record<string, Posten> = {};
  for (const team of gameState.teams) {
    const id = team.teamId;
    const liga = ligaVon.get(id) as GeldRestLiga;
    const vertrag = getTeamSponsorContract(gameState, id);
    const sp = sterne ? vertrag?.sponsorTopf?.sterne ?? null : null;
    const plan = teamPlanPosten(gameState, id).zeilen;
    // Ohne Vertrag der erwartete Ziel-Hoechstbetrag; unter Sponsor-Treue ist er in Liga 2 kleiner (dafuer steckt ein fester Sockel im Rest).
    const zielMaxVon = (s: SponsorSterne) => (treueRegel && liga === 2 && ohneRang ? SPONSOR_LIGA2.zielMax[s] : zielMaxFuer(s, ohneRang));
    const stufe = ruf?.[id]?.stufe ?? 3;
    const zielMax = sp ? sp.zielMax : ruf ? (ausgelost ? erwartetesLosZielMax(stufe, ohneRang, zielMaxVon) : zielMaxVon(stufe)) : 0;
    // Vertragsform: der Plan rechnet mit der Tabelle (ohne Unterschrift), sonst haengen Sponsorwert und Boni im Kreis aneinander.
    const zielMaxPlan = !vertragsformen ? zielMax : ruf ? (ausgelost ? erwartetesLosZielMax(stufe, ohneRang, zielMaxVon) : zielMaxVon(stufe)) : 0;
    const boni = (vertragsformen ? SPONSOR_VERTRAGSFORM.planQuote : GELD_REST.bonusQuote[liga]) * zielMaxPlan;
    const boniVorstand = vertragsformen && sp?.form ? SPONSOR_VERTRAGSFORM.planQuote * sp.zielMax : boni;
    // Vorstandspraemien: fester Erwartungswert je Liga. Die Ziele selbst taugen am Stichtag nicht: sie sind oft noch nicht angelegt, und eine Belohnung steht erst bei Erfuellung im Ziel.
    const premien = geplanteVorstandPraemie(gameState)[liga];
    const farb = (4 * runde1(SPONSOR_TOPF.farbTopf[liga] * faktorSponsor)) / Math.max(1, klubsJeLiga[liga] ?? 1);
    const zusage = vertrag?.sponsorTopf?.zugesagt?.seasonId === saison ? vertrag.sponsorTopf : null;
    const tickets = (plan.tickets ?? 0) * faktorArena;
    const marketingBasis = richtwert ? GELD_REST.richtwertMarketingJeTeam[liga] : (plan.marketing ?? 0);
    const marketing = marketingBasis * faktorMarketing;
    const treue = sp ? treueBonusSterne(sp, vertrag!.sponsorTopf!.jahr, vertrag!.sponsorTopf!.treueSaisons) : vertrag?.sponsorTopf ? treueBonus(vertrag.sponsorTopf.jahr) : 0;
    // Fanshop und Marketing-Zentrale, die gerade gebaut werden, zahlen schon diese Saison: der Plan rechnet sie anteilig mit.
    const imBau = geldGebaeudeImBau(gameState, id);
    // Und die KI beginnt waehrend der Saison weitere (nach dem Stichtag), ebenfalls anteilig.
    const spaeter = erwarteteKiGeldBauten(gameState, id);
    // Stempel `zinsen`: erwarteter Guthabenzins der Saison (heutige Kasse), damit TV und Sponsor ihn nicht obendrauf zahlen. Strafzinsen plant die
    // Regel nicht: die KI deckt ein Minus mit Krediten; was trotzdem abfliesst, kommt als Nebenkosten der Vorsaison zum Soll.
    const zinsen = saetze ? Math.max(0, zinsJeSpieltag(richtwert ? GELD_REST.richtwertKasseJeTeam[liga] : team.cash, spieltage, saetze)) * spieltage : 0;
    const eigen = tickets + marketing + (plan.gebaeudeEinnahme ?? 0) + imBau.einnahme + spaeter.einnahme + (plan.medaillen ?? 0) + GELD_REST.termineAnteil * (plan.termine ?? 0) + farb + boni + premien + zinsen + freundschaftsEinnahme(gameState, id);
    aus[id] = {
      gehalt: kaderJahresgehaltAmSpieltag(gameState, id, null),
      unterhalt: berechneGebaeudeSaisonbetraege(gameState, id).upkeep + imBau.unterhalt + spaeter.unterhalt,
      kader: kaderJe.get(id) ?? 0,
      kasse: team.cash,
      eigen,
      marketing,
      marketingBasis,
      eigenVorstand: eigen - boni + boniVorstand,
      boni,
      farb,
      treue,
      sockel: vertragsformen ? 0 : sp ? (sp.sockelPlus ?? 0) : treueRegel && liga === 2 && ohneRang && ruf ? liga2SockelErwartet(stufe, ausgelost) : 0,
      sterne: sp?.sterne ?? null,
      laufendeForm: vertragsformen && sp?.form && !zusage ? { sterne: sp.sterne, form: sp.form, typWerte: sp.typWerte } : null,
      zugesagt: zusage
        ? {
            garantie: zusage.zugesagt!.garantie,
            // Was gegen den Rest zaehlt: mit Vertragsform Fest + erwarteter Bonus, abzueglich der Boni, die schon in den Plan-Einnahmen stecken.
            erwartung:
              vertragsformen && sp?.form
                ? zusage.zugesagt!.garantie + SPONSOR_VERTRAGSFORM.planQuote * sp.zielMax - boni
                : zusage.zugesagt!.grund * wagnisFaktor(zusage.vertragsart),
          }
        : null,
    };
  }
  return aus;
}

/** Kadergroessen je Klub. */
export function kaderGroessen(gameState: Pick<GameState, "rosters">): Record<string, number> {
  const aus: Record<string, number> = {};
  for (const r of gameState.rosters) aus[r.teamId] = (aus[r.teamId] ?? 0) + 1;
  return aus;
}

/** Aendert sich Kader, Gehalt, eine Unterschrift oder ein Geldgebaeude im Bau, wird die Vorab-Schaetzung neu gerechnet. */
function signaturVon(gameState: GameState): string {
  const saison = gameState.seasonState.seasonId;
  const gehalt = gameState.rosters.reduce((s, r) => s + (Number(r.salary) || 0), 0);
  const zusagen = Object.values(gameState.seasonState.sponsorContractsByTeamId ?? {}).filter((v) => v.sponsorTopf?.zugesagt?.seasonId === saison).length;
  const imBau = Object.values(gameState.seasonState.gebaeudeBauten ?? {}).reduce((n, b) => n + (b.fan_shop?.zielStufe ?? 0) + (b.marketing_center?.zielStufe ?? 0), 0);
  return `${gameState.rosters.length}|${Math.round(gehalt * 10)}|${zusagen}${imBau ? `|${imBau}` : ""}`;
}

type StandOptionen = {
  stichtag?: string | null;
  kaderVorher?: Record<string, number>;
  /** Zinsen, Wartung, Ereignisse und Behandlung der abgeschlossenen Saison (Saisonwechsel); zaehlt nur unter Stempel `geldPlanKosten`. */
  nebenkostenVorher?: number;
  /** Vorstandsziele-Ausgleich aus der abgeschlossenen Saison (Saisonwechsel); zaehlt nur unter Stempel `geldLuecken`. */
  vorstandAusgleichVorher?: number;
  /** Vor dem Startdraft: Kosten, Kasse und Marketing je Klub aus den Richtwerten statt aus den (noch leeren) Kadern und der vollen Startkasse. */
  richtwert?: boolean;
};

/** `tvAufschlag`: zusaetzliches TV-Geld der Liga, AUF den Rest (Sponsor, Fans und Marketing bleiben). 0 ohne die Regel. */
function tvAufschlagDerLiga(gameState: GameState, liga: GeldRestLiga): number {
  if (!tvAufschlagAktivFuer(gameState)) return 0;
  return TV_AUFSCHLAG.jeKlub[liga] * gameState.teams.filter((t) => sponsorLigaVon(gameState, t.teamId) === liga).length;
}

function rechneStand(gameState: GameState, opts: StandOptionen): GeldRestStand {
  const posten = postenJeTeam(gameState, opts.richtwert);
  const ligaVon = new Map(gameState.teams.map((t) => [t.teamId, sponsorLigaVon(gameState, t.teamId) as GeldRestLiga] as const));
  const ids: Record<GeldRestLiga, string[]> = { 1: [], 2: [] };
  for (const t of gameState.teams) ids[ligaVon.get(t.teamId)!].push(t.teamId);
  const schnitt = (liga: GeldRestLiga): number => {
    const gehalt = ids[liga].reduce((s, id) => s + posten[id]!.gehalt, 0);
    const kader = ids[liga].reduce((s, id) => s + posten[id]!.kader, 0);
    return kader > 0 ? gehalt / kader : 0;
  };

  // Vorsaison: aus dem Aufruf (Saisonwechsel), sonst aus dem Stand (diese Saison) bzw. den Kadern am Stichtag der letzten.
  const da = gameState.seasonState.geldRestStand;
  const dieseSaison = da?.seasonId === gameState.seasonState.seasonId;
  const kaderVorher: Record<string, number> = { ...(dieseSaison ? da!.kaderVorher : (da?.kaderJeTeam ?? {})) };
  for (const [id, n] of Object.entries(opts.kaderVorher ?? {})) kaderVorher[id] = Math.max(kaderVorher[id] ?? 0, n);
  const kostenVon = (id: string, l: GeldRestLiga) =>
    opts.richtwert
      ? GELD_REST.richtwertKostenJeTeam[l]
      : kostenMitFehlendenPlaetzen({
          gehalt: posten[id]!.gehalt,
          unterhalt: posten[id]!.unterhalt,
          kader: posten[id]!.kader,
          schnittGehaltLiga: schnitt(l),
          mindestKader: Math.max(GELD_REST.mindestKader, kaderVorher[id] ?? 0),
        });

  // Der heutige Betrag beider Wege (TV-Geld und fester Sponsor), nur als Verhaeltnis fuer die Aufteilung des Rests.
  const faktor = einnahmenFaktorFuer(gameState);
  const liga2Anteil = geldVerteilungAktivFuer(gameState) ? GELD_VERTEILUNG.liga2Anteil.OLY : undefined;
  // Vor dem Draft zaehlt kein Kader: ein einzelner fest vergebener Spieler (Nula) haette sonst als einziger Starkraft und sein Klub den dreifachen Sponsor.
  const marke = markeJeKlub(opts.richtwert ? { ...gameState, rosters: [] } : gameState);
  const anteil = markenAnteile(
    gameState.teams.map((t) => ({ teamId: t.teamId, liga: ligaVon.get(t.teamId)!, marke: marke[t.teamId]! })),
    liga2Anteil,
  );
  const treueSumme = gameState.teams.reduce((s, t) => s + posten[t.teamId]!.treue, 0);
  const festAlt = ((LIGAGELD.summeJeKlub * LIGAGELD.eigenAnteil) / (1 - LIGAGELD.eigenAnteil)) * gameState.teams.length * sponsorFaktorRoh(gameState);
  const farbGesamt = ([1, 2] as const).reduce((s, l) => s + (ids[l].length > 0 ? 4 * runde1(SPONSOR_TOPF.farbTopf[l] * sponsorFaktor(gameState)) : 0), 0);
  const hauptAlt = Math.max(0, festAlt - farbGesamt - treueSumme);
  const anteilSumme = (liga: GeldRestLiga) => ids[liga].reduce((s, id) => s + (anteil[id] ?? 0), 0);

  // MARKETING OBENDRAUF (Stempel `marketingWachstum`, Chris 01.01.): Marketing je Klub ohne Faktoren am ersten Stichtag mit der Regel; bis dahin der heutige Wert.
  const entkoppelt = marketingAktiv(gameState) && marketingWachstumAktivFuer(gameState);
  const ankerHeute = (l: GeldRestLiga) => runde1(ids[l].reduce((s, id) => s + posten[id]!.marketingBasis, 0) / Math.max(1, ids[l].length));
  const marketingAnker = da?.marketingAnker ?? { 1: ankerHeute(1), 2: ankerHeute(2) };
  const ankerFaktor = (einnahmenFansAktivFuer(gameState) ? EINNAHMEN_FANS.ertragFaktor : 1) * MARKETING_TV_ABZUG;

  const liga = (l: GeldRestLiga) => ({
    klubs: ids[l].length,
    kosten: ids[l].reduce((s, id) => s + kostenVon(id, l), 0),
    kassen: opts.richtwert ? ids[l].length * GELD_REST.richtwertKasseJeTeam[l] : ids[l].reduce((s, id) => s + posten[id]!.kasse, 0),
    // Stempel `marketingWachstum`: statt des echten Marketings zaehlt der feste Anker, mehr oder weniger Marketing verschiebt TV und Sponsor nicht.
    planEigen: ids[l].reduce((s, id) => s + posten[id]!.eigen - (entkoppelt ? posten[id]!.marketing : 0), 0) + (entkoppelt ? ids[l].length * marketingAnker[l] * ankerFaktor : 0),
    tvAlt: ids[l].length * ligageldMitte({ liga: l, n1: ids[1].length, n2: ids[2].length, faktor, liga2Anteil }),
    festAlt: hauptAlt * anteilSumme(l) + ids[l].reduce((s, id) => s + posten[id]!.treue, 0),
  });
  // Anerkannte Kosten der VORSAISON (nur fuer die Gehaltsbremse); die Vorab-Schaetzung der laufenden Saison traegt sie weiter.
  const kostenVorher = !da ? null : !dieseSaison ? da.kostenAnerkannt : da.kostenVorher;
  const ligen = { 1: liga(1), 2: liga(2) };
  // LEICHTES WACHSTUM (Stempel `lohnWachstum`): die Grundlinie sind die Kosten am ersten Stichtag mit der Regel; bis dahin (Schaetzung) gibt es sie nicht.
  const saisonNr = parseSeasonNumber(gameState.seasonState.seasonId);
  const wachstum = lohnWachstumFuer(gameState) === "neu";
  const grundlinie =
    da?.grundlinie ?? (wachstum && opts.stichtag ? { saison: saisonNr, kosten: runde1(ligen[1].kosten + ligen[2].kosten) } : null);
  // NEBENKOSTEN (Stempel `geldPlanKosten`): beim Saisonwechsel aus der alten Saison gerechnet, danach traegt sie der Stand weiter.
  const nebenkosten = planKostenGilt(gameState) ? ((dieseSaison ? da!.nebenkosten : opts.nebenkostenVorher) ?? 0) : 0;
  const vorstandAusgleich = geldLueckenFuer(gameState) === "neu" ? ((dieseSaison ? da!.vorstandAusgleich : opts.vorstandAusgleichVorher) ?? 0) : 0;
  const ergebnis = berechneGeldRest({
    nebenkosten,
    vorstandAusgleich,
    faktor,
    liga: ligen,
    kostenVorher,
    ...(einnahmenFansAktivFuer(gameState) ? { schere: EINNAHMEN_FANS.schere } : {}),
    grundlinie: wachstum && grundlinie ? grundlinie.kosten * lohnWachstumFaktor(saisonNr - grundlinie.saison) : null,
  });

  const eigenJeTeam: Record<string, number> = {};
  const festJeTeam: Record<string, number> = {};
  const grundJeTeam: Record<string, number> = {};
  const sponsorAnteilRest = {} as JeLiga;
  const sponsorTopfGesamt = {} as JeLiga;
  const verschiebung = {} as JeLiga;
  const tvJeLiga = {} as JeLiga;
  // Die Karte zeigt Grundbetrag x Sternfaktor; der Topf normiert die Sterne je Liga. Damit die Summe der gezeigten Betraege beim Rest bleibt, ist der Grundbetrag vorab um den
  // erwarteten mittleren Sternfaktor der Liga geteilt.
  const sternMittel = sterneMittelJeLiga(gameState, ids);
  // Vertragsform: der Sponsorwert wird mit dem mittleren der drei Angebote jedes Klubs normiert (Form „Ausgewogen“).
  const vertragsformen = vertragsformGilt(gameState);
  const mittlere = vertragsformen ? mittlereSterne(gameState, ids) : null;
  const bonusPlanJeLiga = { 1: 0, 2: 0 } as JeLiga;
  for (const l of [1, 2] as const) {
    const treue = ids[l].reduce((s, id) => s + posten[id]!.treue, 0);
    const haupt = Math.max(0, ergebnis.festJeLiga[l] - treue);
    // Der feste Sockel-Zuschlag (Sponsor-Treue, Liga 2) gehoert einzelnen Klubs; verteilt wird nur, was danach uebrig ist.
    const verteilbar = Math.max(0, haupt - ids[l].reduce((s, id) => s + posten[id]!.sockel, 0));
    const summe = anteilSumme(l);
    // `sponsorMix`: innerhalb der Liga Sockel fuer alle plus ein Teil nach Marketing-Wert (Beliebtheit 0..100); die Summe der Liga bleibt.
    const mix = sponsorMixAktivFuer(gameState);
    const sternGewicht = sponsorSternGewichtFuer(gameState);
    const werbeMittel = ids[l].reduce((s, id) => s + marke[id]!.beliebtheit, 0) / Math.max(1, ids[l].length);
    const mixGewicht = (id: string) => 1 - SPONSOR_MIX.marketingAnteil + SPONSOR_MIX.marketingAnteil * (werbeMittel > 0 ? marke[id]!.beliebtheit / werbeMittel : 1);
    const mixSumme = ids[l].reduce((s, id) => s + mixGewicht(id), 0);
    let sponsorSumme = 0;
    const boniPlan = ids[l].reduce((s, id) => s + posten[id]!.boni, 0);
    // Vertragsform: die Markenanteile ruecken zum Liga-Schnitt (der Ruf wirkt schon ueber die Sterne); ihre Summe bleibt.
    const schnittAnteil = summe / Math.max(1, ids[l].length);
    const anteilForm = (id: string) =>
      mix ? (summe * mixGewicht(id)) / Math.max(1e-9, mixSumme) : (1 - SPONSOR_VERTRAGSFORM.markenMittel) * (anteil[id] ?? 0) + SPONSOR_VERTRAGSFORM.markenMittel * schnittAnteil;
    let gewichtet = mittlere ? ids[l].reduce((s, id) => s + anteilForm(id) * mittlere[id]!.faktor, 0) : 0;
    // `sponsorMix` staucht den Sternunterschied; die Sponsorsumme der Liga soll dabei dieselbe bleiben wie ohne die Regel (sonst wanderte der Unterschied in das
    // TV-Geld, das nach Platz verteilt wird). Darum wird mit den Sternen der tatsaechlichen Vertraege gegengerechnet.
    if (mittlere && mix && !sponsorTypenAktivFuer(gameState)) {
      const summeMit = (gestaucht: boolean) => ids[l].reduce((s, id) => s + anteilForm(id) * vertragsformSternfaktor(posten[id]!.sterne ?? mittlere[id]!.sterne, gestaucht, sternGewicht), 0);
      gewichtet *= summeMit(true) / Math.max(1e-9, summeMit(false));
    }
    if (mittlere) bonusPlanJeLiga[l] = runde1(boniPlan);
    for (const id of ids[l]) {
      const p = posten[id]!;
      if (mittlere) {
        // Der Sponsortopf der Liga = Sponsor-Anteil des Rests + die geplanten Boni; verteilt nach Marke, gewichtet mit den Sternen des mittleren Angebots.
        const pool = haupt + boniPlan;
        const basis = gewichtet > 0 ? (pool * anteilForm(id)) / gewichtet : pool / Math.max(1, ids[l].length);
        // Laufender Vertrag ohne Unterschrift in dieser Saison: seine Sterne und Form (so rechnet der Stichtag), sonst das mittlere Angebot.
        const laufend = p.laufendeForm;
        const zahlen = vertragsformZahlen(basis, laufend?.sterne ?? mittlere[id]!.sterne, laufend?.form ?? "ausgewogen", mix, laufend?.typWerte, sternGewicht);
        const bonus = SPONSOR_VERTRAGSFORM.planQuote * (laufend ? runde1(zahlen.bonusMax) : zahlen.bonusMax);
        eigenJeTeam[id] = runde1(p.eigenVorstand);
        grundJeTeam[id] = runde1(basis);
        festJeTeam[id] = runde1((p.zugesagt ? p.zugesagt.garantie : zahlen.fest) + p.treue);
        const erwartung = laufend ? zahlen.fest + bonus : basis * mittlere[id]!.faktor;
        sponsorSumme += (p.zugesagt ? p.zugesagt.erwartung : erwartung - p.boni) + p.treue;
        continue;
      }
      const teil = summe > 0 ? (verteilbar * (anteil[id] ?? 0)) / summe : verteilbar / Math.max(1, ids[l].length);
      eigenJeTeam[id] = runde1(p.eigen);
      grundJeTeam[id] = runde1(teil / sternMittel[l]);
      // Unterschrieben: der gezeigte Betrag bleibt. Sonst der Anteil am Sponsor-Rest.
      festJeTeam[id] = runde1((p.zugesagt ? p.zugesagt.garantie : teil + p.sockel) + p.treue);
      sponsorSumme += (p.zugesagt ? p.zugesagt.erwartung : teil + p.sockel) + p.treue;
    }
    verschiebung[l] = runde1(sponsorSumme - ergebnis.festJeLiga[l]);
    tvJeLiga[l] = runde1(Math.max(0, ergebnis.restJeLiga[l] - sponsorSumme) + tvAufschlagDerLiga(gameState, l));
    sponsorAnteilRest[l] = runde1(haupt);
    sponsorTopfGesamt[l] = runde1(sponsorSumme + ids[l].reduce((s, id) => s + posten[id]!.boni + posten[id]!.farb, 0));
  }
  return {
    ...ergebnis,
    tvJeLiga,
    seasonId: gameState.seasonState.seasonId,
    stichtag: opts.stichtag ?? null,
    kostenVorher,
    grundlinie,
    ...(entkoppelt && (da?.marketingAnker || opts.stichtag) ? { marketingAnker } : {}),
    sponsorAnteilRest,
    sponsorTopfGesamt,
    eigenJeTeam,
    festJeTeam,
    grundJeTeam,
    verschiebung,
    ...(vertragsformen ? { bonusPlanJeLiga } : {}),
    kaderVorher,
    kaderJeTeam: kaderGroessen(gameState),
    signatur: signaturVon(gameState),
  };
}

/** Die ganze Rechnung mit dem heutigen Stand (rein, schreibt nichts); `null`, wenn die Regel nicht rechenbar ist. */
export function berechneGeldRestStand(gameState: GameState, opts: Omit<StandOptionen, "richtwert"> = {}): GeldRestStand | null {
  return geldRestRechenbar(gameState) ? rechneStand(gameState, opts) : null;
}

/** Grundbetraege fuer die Sponsorangebote VOR dem Startdraft (Richtwert fuer volle Kader); `null`, wenn die Regel nicht gilt oder die Kader schon rechenbar sind. */
export function geldRestGrundVorDraft(gameState: GameState): Record<string, number> | null {
  return geldRestSchaetzungVorDraft(gameState)?.grundJeTeam ?? null;
}

/** Die ganze Schaetzung vor bzw. waehrend des Startdrafts (rein, wird nicht gespeichert). */
export function geldRestSchaetzungVorDraft(gameState: GameState): GeldRestStand | null {
  if (!geldRestGilt(gameState) || geldRestRechenbar(gameState)) return null;
  return rechneStand(gameState, { richtwert: true });
}

function schreibe(gameState: GameState, stand: GeldRestStand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, geldRestStand: stand } };
}

/**
 * VORAB-SCHAETZUNG (Saisonwechsel, Ende des Startdrafts, Laden): nur wenn die Regel rechenbar ist. Bis zum Stichtag wird bei jeder Kaderaenderung (und Unterschrift) neu
 * geschaetzt. Ohne Aenderung dieselbe Referenz.
 */
export function stempleGeldRestStandVorab(gameState: GameState, opts: { kaderVorher?: Record<string, number>; nebenkostenVorher?: number; vorstandAusgleichVorher?: number } = {}): GameState {
  if (!gameState?.seasonState || !gameState.teams?.length) return gameState;
  const da = gameState.seasonState.geldRestStand;
  if (da?.seasonId === gameState.seasonState.seasonId && (da.stichtag || da.signatur === signaturVon(gameState))) return gameState;
  const stand = berechneGeldRestStand(gameState, opts);
  return stand ? schreibe(gameState, stand) : gameState;
}

/** STICHTAG: rechnet mit dem Stand direkt vor der ersten Wertung und friert fuer die Saison ein. Ein Stichtags-Stand bleibt. */
export function friereGeldRestStandEin(gameState: GameState, jetzt: string): GameState {
  const da = gameState.seasonState?.geldRestStand;
  if (da && da.seasonId === gameState.seasonState.seasonId && da.stichtag) return gameState;
  const stand = berechneGeldRestStand(gameState, { stichtag: jetzt });
  return stand ? schreibe(gameState, stand) : gameState;
}

/** Nach der Verteilung des Sponsortopfs am Stichtag: das TV-Geld ist der Rest, den die gebuchten festen Sponsoren (Erwartung) uebrig lassen. */
export function setzeTvNachSponsoren(gameState: GameState, sponsorJeLiga: JeLiga): GameState {
  const stand = gameState.seasonState.geldRestStand;
  if (!stand || stand.seasonId !== gameState.seasonState.seasonId) return gameState;
  const tv = (l: GeldRestLiga) => runde1(Math.max(0, stand.restJeLiga[l] - sponsorJeLiga[l]) + tvAufschlagDerLiga(gameState, l));
  const tvJeLiga = { 1: tv(1), 2: tv(2) };
  const verschiebung = { 1: runde1(sponsorJeLiga[1] - stand.festJeLiga[1]), 2: runde1(sponsorJeLiga[2] - stand.festJeLiga[2]) };
  return schreibe(gameState, { ...stand, tvJeLiga, verschiebung });
}
