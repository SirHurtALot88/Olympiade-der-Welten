/**
 * TRANSFERMARKT: GELD & FREIGABE (Chris, 28.11., Auftrag 0g).
 *
 * Chris: „ich hab noch 45,9 cash aber kann keinen spieler mehr kaufen … es lag an der Freigabe vom Vorstand … im Transfermarkt
 * nicht sichtbar, und muss direkt auswählbar und verschiebbar sein, oder wie im FM27 ein Button für Budget angleichen.“
 *
 * Diese Datei ist KEINE zweite Rechenstelle. Sie liest den Vorstands-Budgetstand (`kaufRahmen`, `berechneVorstandBudgetStand`) und
 * prüft jeden Kauf mit derselben Funktion wie der Kaufweg (`pruefeKaufGegenRahmen`); das Verschieben prüft sie mit
 * `setzeUmschichtung`, derselben Funktion, die der Schreibweg `POST /api/finance/vorstand` ausführt. Sie übersetzt nur in
 * Anzeige: aus welchem Topf wird bezahlt, passt es, was fehlt, welche Verschiebung löst es.
 *
 * Zwei Töpfe (CLAUDE.md, Finanzen): die Ablöse zahlt der Transfertopf, das Jahresgehalt der Gehaltstopf; 1 C Transfer = 1 C
 * Jahresgehalt beim Verschieben. Rein, ohne Server-Importe: läuft im Browser.
 */

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { ENTWICKLUNGS_ALTER_MAX, entwicklungsplaetzeAnzahl, istEntwicklungsAlter, kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import { kaderMitZusagen, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { mindestkaderAusnahmeGilt, vereinslosMarktwertFuer } from "@/lib/resolve/mindestkader-ausnahme";
import type { GameState } from "@/lib/data/olyDataTypes";
import { apronAnzeige, type ApronAnzeige } from "@/lib/market/apron-anzeige";
import { apronKaufWarnung, type ApronWarnung, type ApronZugang } from "@/lib/market/apron-warnung";
import { setzeUmschichtung } from "@/lib/finance/vorstand-budget-aktionen";
import { anzeigeBudgetStand, draftKasseAus, type DraftKasse } from "@/lib/finance/draft-kassen-anzeige";
import { transferFreiAufteilung } from "@/lib/finance/transfer-frei";
import { gehaltFreizumachen, gehaltsgeldAusStand, type Gehaltsgeld } from "@/lib/finance/gehaltsgeld";
import { gehaltsWunschFuer } from "@/lib/finance/liga-geld";
import { abloeseGrenze, kaufRahmen, pruefeKaufGegenRahmen, type KaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { kaderSicherungAktivFuer, vertragsloseOhneRuecklageSperre } from "@/lib/resolve/kader-sicherung";

export type GeldTopf = { gesamt: number; ausgegeben: number; frei: number; gesperrt: number };

export type GeldDaten = {
  /** Greift die harte Sperre? Nein in Saison 1 (alles frei) und bei abgeschalteter Freigabe. */
  /** Kadergroesse nach dem naechsten Wechsel (Zusagen und sichere Abgaenge eingerechnet). */
  kaderErwartet?: number;
  gedeckelt: boolean;
  kasse: number;
  /** `transfer.frei` ist, was für Ablösen frei ist (dieselbe Zahl wie in der Kopfzeile). */
  transfer: GeldTopf;
  /** Zusätzlich frei, aber fest für Arena und Gebäude (Budget-Gespräch); 0, wenn nichts gebunden ist. */
  transferNurBau: number;
  gehalt: GeldTopf;
  /** Wirksame Quote des Transfertopfs und Quote des Gehaltstopfs (Vorstand gibt X % frei). */
  transferQuote: number;
  gehaltQuote: number;
  grund: string;
  gehaltGrund: string;
  kaderpflicht: string | null;
  /** Freies Gehalt, Budget und Erklaerung wie in Kopfzeile und Finanzen (`gehaltsgeld.ts`). */
  gehaltsgeld: Gehaltsgeld;
  /** Umschichtung: + = Transfer -> Gehalt (C Jahresgehalt); `von`/`bis` ist der erlaubte Bereich des ABSOLUTEN Werts. */
  umschichtung: { aktuell: number; von: number; bis: number; grenze: number; /** C Transfer je 1 C Jahresgehalt (Stempel `vorstandRegler`: 2, sonst 1). */ verhaeltnis: number };
  /** Apron-Balken des Verhandlungstischs (Verlängerung): Gehaltssumme gegen die Linien, Zone; `null`, wenn keine Linien vorliegen. */
  apron?: ApronAnzeige | null;
  /** STARTDRAFT: Ablöse und hohe Gehälter aus einer Kasse (`draft-kassen-anzeige.ts`); sonst `null`. */
  draft?: { kasse: DraftKasse; gehaltFrei: number; gehaltBisher: number; /** Wunsch des Vorstands je Saison (`gehaltsWunschFuer`), ersetzt in der Anzeige den Gehaltstopf. */ wunsch?: number | null } | null;
  /** FESTE VERKÄUFE (22.12.): mit diesen sicheren Verkäufen ist die Freigabe gerechnet (nur bei Einigungen fürs Fenster). */
  festeVerkaeufe?: { namen: string[]; erloes: number } | null;
};

export type KaufEingabe = { fee: number | null | undefined; salary: number | null | undefined; /** KAUF HALTBAR: Vertragslaufzeit; ohne sie prueft die Anzeige nur das erste Jahr. */ laufzeit?: number | null; /** MINDESTKADER-AUSNAHME: Marktwert eines Vereinslosen (nur dann kann die Ausnahme greifen). */ vereinslosMarktwert?: number | null; /** Vertragsloser ohne Marktwert-Angabe: kein Kauf mit Abloese (GEHALT_PUFFER zieht dann nichts ab). */ vereinslos?: boolean; /** Der Spieler: dann bestimmt `pruefe` selbst wie der Kaufweg, ob er vereinslos ist (`vereinslosMarktwertFuer`). */ playerId?: string | null; /** Verlaengerung eines eigenen Spielers: `salary` ist dann nur die Gehaltserhoehung. */ verlaengerung?: boolean };

export type KaufArt = "passt" | "kasse" | "transfer" | "gehalt";

export type KaufPruefung = {
  passt: boolean;
  art: KaufArt;
  /** Wie viel nach dem Kauf im jeweiligen Topf frei bliebe (kann bei der Kaderpflicht-Freigabe unter 0 liegen). */
  transferNach: number;
  gehaltNach: number;
  /** Was im Topf fehlt (0, wenn es reicht). */
  fehltKasse: number;
  fehltTransfer: number;
  fehltGehalt: number;
  /** Ein Satz Klartext zur Vorschau (passt oder was fehlt). */
  text: string;
  /** Der Server-Schlüssel dazu (für Tests und Vergleich mit dem Kaufweg), sonst `null`. */
  grundSchluessel: string | null;
  /** KADER_SICHERUNG: erlaubt, obwohl die Gehälter danach über dem Budget liegen; ein Satz dazu, sonst `null`. */
  hinweis?: string | null;
};

export type AngleichArt = "zum_transfer" | "zum_gehalt" | "zurueck";

export type AngleichPlan = {
  moeglich: boolean;
  /** Neuer ABSOLUTER Umschichtungswert für `POST /api/finance/vorstand` (`aktion: "umschichten"`). */
  betrag: number;
  /** Verschiebung gegenüber heute (+ = Transfer -> Gehalt). */
  delta: number;
  art: AngleichArt | null;
  /** Klartext: was der Knopf tut, bzw. warum es nicht geht. */
  text: string;
};

export type GeldFreigabe = {
  daten: GeldDaten;
  pruefe: (eingabe: KaufEingabe) => KaufPruefung;
  /** Warnung, wenn der Kauf die Gehälter über einen Apron hebt (Hinweis, keine Sperre). */
  apronWarnung: (zugang: ApronZugang) => ApronWarnung | null;
  /** Verschiebung, mit der der Kauf passt; `null`, wenn er schon passt. */
  plane: (eingabe: KaufEingabe) => AngleichPlan | null;
  /** Ohne Ziel: die Verschiebung zurücknehmen (`null`, wenn nichts verschoben ist). */
  ausgleich: () => AngleichPlan | null;
  /**
   * KADER VOLL: dieselbe Frage wie der Kaufweg (`roster_limit_reached`): Zusagen, feste Verkäufe und Entwicklungsplätze mitgerechnet.
   * Ein Satz, wenn für diesen Spieler kein Platz ist, sonst `null`. Getrennt von `pruefe`, weil Geld und Platz verschiedene Gründe sind.
   */
  kaderSperre: (playerId: string) => string | null;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const text1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
const c = (v: number) => `${text1(v)} C`;

function aufrunden(wert: number, schritt: number, richtung: 1 | -1): number {
  // Weg von null in Richtung der Verschiebung, mit Toleranz gegen Gleitkomma-Reste (3,0000000004 -> 3,0).
  const q = wert / schritt;
  const n = richtung > 0 ? Math.ceil(q - 1e-9) : Math.floor(q + 1e-9);
  return Math.round(n * schritt * 100) / 100;
}

/** Baut die Tafel „Geld & Freigabe“ für EIN Team aus dem Spielstand. Das Team kommt vom Aufrufer (aktiver Manager), nie geraten. */
export function baueGeldFreigabe(gameState: GameState, teamId: string, optionen?: { mitFestenVerkaeufen?: boolean }): GeldFreigabe {
  // FESTE VERKÄUFE: geprüft wird wie im Kaufweg gegen den Stand nach den sicheren Verkäufen; `daten.kasse` bleibt die echte Kasse.
  const rechnen = (stand: GameState) => (optionen?.mitFestenVerkaeufen ? standMitFestenVerkaeufen(stand, teamId) : { gameState: stand, verkaeufe: [] });
  const { gameState: rechen, verkaeufe } = rechnen(gameState);
  const rahmen: KaufRahmen = kaufRahmen(rechen, teamId);
  const stand = rahmen.stand;
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  // KAUF_ZUSAGE: was für zugesagte Neuzugänge festgehalten ist, ist nicht mehr frei (dieselbe Rechnung wie der Kaufweg).
  const gebunden = zusagenReserviert(gameState, teamId);
  const ohneGebunden = (frei: number, betrag: number) => (betrag > 0 && Number.isFinite(frei) ? Math.max(0, Math.round((frei - betrag) * 100) / 100) : frei);
  const topf = (t: { gesamt: number; ausgegeben: number; frei: number; gesperrt: number }): GeldTopf => ({
    gesamt: t.gesamt,
    ausgegeben: t.ausgegeben,
    frei: t.frei,
    gesperrt: t.gesperrt,
  });
  const draftKasse = draftKasseAus(gameState, stand);
  const daten: GeldDaten = {
    draft: draftKasse
      ? {
          kasse: draftKasse,
          gehaltFrei: anzeigeBudgetStand(gameState, stand).gehalt.frei,
          gehaltBisher: stand.gehalt.ausgegeben,
          wunsch: gehaltsWunschFuer(gameState, teamId, anzeigeBudgetStand(gameState, stand))?.wunsch ?? null,
        }
      : null,
    gedeckelt: rahmen.gedeckelt,
    kasse,
    // BUDGET JE SPIELER (23.12.): Kader, wie er nach dem Wechsel steht (Zusagen dazu, sichere Abgaenge weg), dieselbe Zaehlung wie im Kaufweg.
    kaderErwartet: kaderMitZusagen(rechen, teamId, rechen.rosters.filter((r) => r.teamId === teamId).length, "", true),
    transfer: { ...topf(stand.investition), frei: ohneGebunden(transferFreiAufteilung(stand.investition).abloese, gebunden.abloese) },
    transferNurBau: rahmen.gedeckelt ? transferFreiAufteilung(stand.investition).nurBau : 0,
    gehalt: { ...topf(stand.gehalt), frei: ohneGebunden(stand.gehalt.frei, gebunden.gehalt) },
    transferQuote: stand.investition.quote,
    gehaltQuote: stand.gehalt.quote,
    grund: stand.grund,
    gehaltGrund: stand.gehalt.grund,
    kaderpflicht: stand.kaderpflicht.zuschlagAbloese > 0.004 ? `Kaderplätze: ${c(stand.kaderpflicht.zuschlagAbloese)} Ablöse zusätzlich frei.` : null,
    gehaltsgeld: gehaltsgeldAusStand(stand, rahmen.pflichtKader),
    umschichtung: {
      aktuell: stand.umschichten.aktuell,
      von: stand.umschichten.moeglichVon,
      bis: stand.umschichten.moeglichBis,
      grenze: stand.umschichten.grenze,
      verhaeltnis: stand.umschichten.verhaeltnis,
    },
    apron: apronAnzeige(gameState, teamId),
    festeVerkaeufe: verkaeufe.length > 0 ? { namen: verkaeufe.map((v) => v.name), erloes: Math.round(verkaeufe.reduce((summe, v) => summe + v.erloes, 0) * 100) / 100 } : null,
  };
  function pruefeRahmen(r: KaufRahmen, eingabe: KaufEingabe): KaufPruefung {
    const kaderIst = r.stand.kaderpflicht.kaderIst + gebunden.kader;
    const kasseJetzt = (rechen.teams.find((t) => t.teamId === teamId)?.cash ?? 0) - gebunden.kasse;
    const fee = Math.max(0, eingabe.fee ?? 0);
    const salary = Math.max(0, eingabe.salary ?? 0);
    // Vereinslos oder nicht, bestimmt dieselbe Funktion wie im Kaufweg; der Marktwert eines Klubspielers darf nie als „vereinslos“ zählen.
    const vereinslosMarktwert = eingabe.playerId != null ? (fee > 0 ? null : vereinslosMarktwertFuer(gameState, eingabe.playerId)) : (eingabe.vereinslosMarktwert ?? null);
    const ueberNachher = () => {
      const gg = gehaltsgeldAusStand(r.stand, r.pflichtKader);
      return gg.gedeckelt ? Math.max(0, Math.round((gg.gebunden + gebunden.gehalt + salary - gg.budget) * 100) / 100) : 0;
    };
    // KADER_SICHERUNG (22.12.): eigene Spieler verlängern scheitert nie am Budget, wie `pruefeVerlaengerungGegenVorstandFreigabe`.
    if (eingabe.verlaengerung && kaderSicherungAktivFuer(gameState)) {
      const ueber = ueberNachher();
      const hinweis = salary > 0 && ueber > 0.004 ? `Die Gehälter liegen danach ${c(ueber)} über dem Budget. Verlängern darfst du trotzdem.` : null;
      return { passt: true, art: "passt", transferNach: transferFreiAufteilung(r.stand.investition).abloese, gehaltNach: Math.max(0, r.gehaltFrei - gebunden.gehalt - salary), fehltKasse: 0, fehltTransfer: 0, fehltGehalt: 0, text: hinweis ?? "Passt: eigene Spieler darfst du immer verlängern.", grundSchluessel: null, hinweis };
    }
    // MINDESTKADER-AUSNAHME (Stempel `mindestkaderAusnahme`): dieselbe Frage wie im Kaufweg (`pruefeKaufGegenVorstandFreigabe`), damit gezeigt = gebucht bleibt.
    const ausnahme =
      mindestkaderAusnahmeGilt(gameState, teamId, { fee, salary, rosterBefore: kaderIst, vereinslosMarktwert }) ||
      // KADER_SICHERUNG (22.12.): Vertragslose scheitern nie am Budget, wie im Kaufweg.
      vertragsloseOhneRuecklageSperre(gameState, vereinslosMarktwert);
    const mitAbloese = fee > 0 && vereinslosMarktwert == null && !eingabe.vereinslos;
    const server = pruefeKaufGegenRahmen(r, teamId, { fee: fee + gebunden.abloese, salary: salary + gebunden.gehalt, rosterBefore: kaderIst, laufzeit: eingabe.laufzeit ?? null, vereinslos: !mitAbloese, ...(ausnahme ? { mindestkaderAusnahme: true } : {}) });
    const grenze = r.gedeckelt ? r.grenzeFuer(kaderIst, 0, 0) : { fee: Infinity, salary: Infinity };
    const feeFrei = ohneGebunden(abloeseGrenze(r, kaderIst, mitAbloese), gebunden.abloese);
    const salFrei = r.gedeckelt ? ohneGebunden(Math.max(r.gehaltFrei, grenze.salary), gebunden.gehalt) : Infinity;
    // Beide Töpfe einzeln, nicht nur der erste Grund des Kaufwegs: so sieht man, ob EIN Verschieben reicht oder beide zu klein sind.
    const pflichtkader = kaderIst < r.pflichtKader || ausnahme;
    const fehltKasse = Math.max(0, fee - kasseJetzt);
    const fehltTransfer = r.gedeckelt && !pflichtkader ? Math.max(0, fee - feeFrei) : 0;
    // Nicht `salary - salFrei`: „frei“ ist bei 0 abgeschnitten, ueber dem Budget fehlt der Ueberhang dazu (`gehaltFreizumachen`).
    const fehltGehalt = r.gedeckelt && !pflichtkader && salary > salFrei + 1e-9 ? gehaltFreizumachen(r.stand, r.pflichtKader, salary) : 0;
    const transferNach = Number.isFinite(feeFrei) ? feeFrei - fee : kasseJetzt - fee;
    const gehaltNach = Number.isFinite(salFrei) ? salFrei - salary : Infinity;
    const basis = { transferNach, gehaltNach, fehltKasse, fehltTransfer, fehltGehalt };

    if (fehltKasse > 1e-9) {
      // Gezeigt = gebucht: bindend ist der Topf-Fehlbetrag (derselbe wie im Kassenblock rechts); die Kasse kommt klein dazu.
      const topf = fehltTransfer > 1e-9 ? `Der Transfertopf reicht nicht: Ablöse ${c(fee)}, frei sind ${c(Math.max(0, feeFrei))}, es fehlen ${c(fehltTransfer)}. ` : "";
      const kasseText = topf
        ? `Auch mit Umschichten fehlen ${c(fehltKasse)}: die Kasse (${c(kasseJetzt)}) reicht nicht. Erst verkaufen.`
        : `Die Kasse reicht nicht: es fehlen ${c(fehltKasse)} für die Ablöse. Erst verkaufen, dann verhandeln.`;
      return { ...basis, passt: false, art: "kasse", text: topf + kasseText, grundSchluessel: "insufficient_cash" };
    }
    if (fehltTransfer > 1e-9 || server.reason === "vorstand_transferbudget_nicht_freigegeben") {
      const beide = fehltGehalt > 1e-9 ? ` Auch der Gehaltstopf reicht nicht (Gehalt ${c(salary)}, frei ${c(Math.max(0, salFrei))}).` : "";
      return {
        ...basis,
        passt: false,
        art: "transfer",
        text: `Der Transfertopf reicht nicht: Ablöse ${c(fee)}, frei sind ${c(Math.max(0, feeFrei))}, es fehlen ${c(fehltTransfer)}.${beide}`,
        grundSchluessel: "vorstand_transferbudget_nicht_freigegeben",
      };
    }
    if (fehltGehalt > 1e-9 || server.reason === "vorstand_gehaltsbudget_nicht_freigegeben") {
      return {
        ...basis,
        passt: false,
        art: "gehalt",
        text: `Der Gehaltstopf reicht nicht: Gehalt ${c(salary)} je Saison, ${salFrei <= 0.004 && r.stand.gehalt.ausgegeben > r.stand.gehalt.gesamt + 0.005 ? `der Kader liegt schon ${c(r.stand.gehalt.ausgegeben - r.stand.gehalt.gesamt)} darüber` : `frei sind ${c(Math.max(0, salFrei))}`}. Du musst ${c(fehltGehalt)} Gehalt freimachen.`,
        grundSchluessel: "vorstand_gehaltsbudget_nicht_freigegeben",
      };
    }
    const ueber = vertragsloseOhneRuecklageSperre(gameState, vereinslosMarktwert) ? ueberNachher() : 0;
    const hinweis = ueber > 0.004 ? `Die Gehälter liegen danach ${c(ueber)} über dem Budget. Vertragslose darfst du trotzdem holen.` : null;
    return {
      ...basis,
      passt: true,
      art: "passt",
      hinweis,
      text: hinweis ?? (r.gedeckelt
        ? `Passt: Ablöse ${c(fee)} aus dem Transfertopf (danach frei ${c(Math.max(0, transferNach))}), Gehalt ${c(salary)} aus dem Gehaltstopf (danach frei ${c(Math.max(0, gehaltNach))}).`
        : `Passt: Ablöse ${c(fee)} aus der Kasse (Saison 1, alles freigegeben), Gehalt ${c(salary)} je Saison.`),
      grundSchluessel: null,
    };
  }

  function kaderSperre(playerId: string): string | null {
    const team = gameState.teams.find((t) => t.teamId === teamId);
    if (!team) return null;
    const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId) ?? null;
    const max = getTeamPlayerMax(team, identitaet);
    const bestand = gameState.rosters.filter((r) => r.teamId === teamId).length;
    const kader = kaderMitZusagen(rechen, teamId, Math.max(0, bestand - verkaeufe.length), playerId, optionen?.mitFestenVerkaeufen === true);
    if (!kaderVollFuerKauf(gameState, teamId, playerId, kader, max)) return null;
    const plaetze = entwicklungsplaetzeAnzahl(gameState);
    const platzSatz =
      plaetze > 0 && kader < max + plaetze
        ? istEntwicklungsAlter(alterVonSpieler(gameState, playerId))
          ? " Auch die Entwicklungsplätze sind nicht frei."
          : ` Entwicklungsplätze sind nur für Spieler bis ${ENTWICKLUNGS_ALTER_MAX}.`
        : "";
    const belegt =
      plaetze > 0
        ? `${Math.min(kader, max)} von ${max} Stammplätzen, ${Math.max(0, kader - max)} von ${plaetze} Entwicklungsplätzen belegt`
        : `${kader} von ${max} Plätzen belegt`;
    return `Kader voll: ${belegt}${kader !== bestand ? " (Zusagen und feste Verkäufe mitgerechnet)" : ""}.${platzSatz} Erst einen Spieler verkaufen.`;
  }

  const pruefe = (eingabe: KaufEingabe): KaufPruefung => pruefeRahmen(rahmen, eingabe);

  function plane(eingabe: KaufEingabe): AngleichPlan | null {
    const p = pruefe(eingabe);
    if (p.passt) return null;
    const keine = (text: string): AngleichPlan => ({ moeglich: false, betrag: daten.umschichtung.aktuell, delta: 0, art: null, text });
    if (!rahmen.gedeckelt) return keine("Saison 1: alles ist freigegeben, es gibt nichts anzugleichen.");
    if (p.art === "kasse") return keine("Das Geld fehlt auf dem Konto, nicht im Topf: Verschieben hilft hier nicht. Erst verkaufen.");
    if (p.fehltTransfer > 1e-9 && p.fehltGehalt > 1e-9) return keine("Transfer- und Gehaltstopf reichen beide nicht. Erst verkaufen oder ein günstigeres Angebot wählen.");
    const u0 = daten.umschichtung.aktuell;
    const ver = daten.umschichtung.verhaeltnis;
    const richtung: 1 | -1 = p.art === "gehalt" ? 1 : -1;
    const art: AngleichArt = richtung > 0 ? "zum_gehalt" : "zum_transfer";
    const grenzText = () =>
      richtung > 0
        ? `Auch mit der größten erlaubten Verschiebung ins Gehalt (${c(Math.max(0, daten.umschichtung.bis))}) reicht es nicht. Erst verkaufen oder ein niedrigeres Gehalt bieten.`
        : `Auch mit der größten erlaubten Verschiebung in den Transfer (${c(Math.max(0, -daten.umschichtung.von))}) reicht es nicht. Erst verkaufen oder einen günstigeren Spieler wählen.`;
    // Das Gehalts-/Transfer-Frei der Anzeige ist bei 0 abgeschnitten (liegt ein Topf schon über seinem Budget, fehlt mehr als „frei 0“
    // vermuten lässt). Deshalb: verschieben, neu rechnen, den Rest nachlegen, bis es passt oder die Vorstandsgrenze greift.
    let ziel = aufrunden(u0 + richtung * (richtung > 0 ? p.fehltGehalt : p.fehltTransfer / ver), 0.1, richtung);
    for (let runde = 0; runde < 8; runde += 1) {
      const r = setzeUmschichtung(gameState, teamId, ziel);
      if (!r.ok) return keine(r.reason === "ueber_der_grenze" ? grenzText() : r.meldung);
      const p2 = pruefeRahmen(kaufRahmen(rechnen(r.gameState).gameState, teamId), eingabe);
      if (p2.passt) {
        const delta = r1(ziel - u0);
        const von = richtung > 0 ? "dem Transfertopf in den Gehaltstopf" : "dem Gehaltstopf in den Transfertopf";
        return { moeglich: true, betrag: ziel, delta, art, text: ver > 1 ? `${c(Math.abs(delta) * ver)} Transfer gegen ${c(Math.abs(delta))} Gehalt je Saison tauschen (aus ${von}), dann passt der Kauf.` : `${c(Math.abs(delta))} aus ${von} schieben, dann passt der Kauf.` };
      }
      const rest = richtung > 0 ? p2.fehltGehalt : p2.fehltTransfer;
      if (p2.art === "kasse" || rest <= 1e-9 || (richtung > 0 ? p2.fehltTransfer : p2.fehltGehalt) > 1e-9) {
        return keine("Mit dieser Verschiebung ginge der andere Topf aus. Erst verkaufen oder ein günstigeres Angebot wählen.");
      }
      ziel = aufrunden(ziel + richtung * (richtung > 0 ? rest : rest / ver), 0.1, richtung);
    }
    return keine(grenzText());
  }

  function ausgleich(): AngleichPlan | null {
    const u0 = daten.umschichtung.aktuell;
    if (!rahmen.gedeckelt || Math.abs(u0) < 0.004) return null;
    const r = setzeUmschichtung(gameState, teamId, 0);
    if (!r.ok) return { moeglich: false, betrag: u0, delta: 0, art: null, text: r.meldung };
    return {
      moeglich: true,
      betrag: 0,
      delta: -u0,
      art: "zurueck",
      text: `Die Verschiebung von ${c(Math.abs(u0))} ${u0 > 0 ? "ins Gehalt" : "in den Transfer"} zurücknehmen: Aufteilung wie vom Vorstand vorgegeben.`,
    };
  }

  const apronWarnung = (zugang: ApronZugang) => apronKaufWarnung(gameState, teamId, zugang);
  return { daten, pruefe, apronWarnung, plane, ausgleich, kaderSperre };
}
