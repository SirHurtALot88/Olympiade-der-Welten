"use client";

import { frischVerlaengertGrund, frischVerlaengertText } from "@/lib/market/verlaengert-sperre";
import { AbschlussKarteLaden } from "@/app/foundation/abschluss/AbschlussKarte";
import { angebotBestaetigungFehlt } from "@/lib/market/abschluss-bestaetigung";
import { jahresplan } from "@/lib/contracts/vertragswert";
import { istUnverkaeuflich, unverkaeuflichText } from "@/lib/market/unverkaeuflich";
import { pronomen } from "@/lib/text/pronomen";
import { useEffect, useMemo, useState } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { AngebotKlauseln, ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { ANGEBOT_STATUS_TEXT, angebotGrundText, angebotLebt, angeboteVonKaeufer, gebotText, gegenText, gegenZahlweise, zahlweiseText } from "@/lib/market/angebot-lesen";
import { REGLER, VERHANDLUNG, aufRaster, verhandlungsAbstand, type VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";
import { verkaeuferSpruch } from "@/lib/market/angebot-verhandlung-text";
import { verhandlungGeduldAktivFuer } from "@/lib/resolve/verhandlung-geduld";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { einsatzBoniAktivFuer } from "@/lib/resolve/einsatz-boni";
import { KLAUSELN, KLAUSEL_WORT_TEXT, klauselSaetze } from "@/lib/market/klauseln";
import { NEIN_TEXT } from "@/lib/market/spieler-gespraech-text";
import { SpielerGespraech } from "./SpielerGespraech";
import { ZahlungsplanWahl } from "./ZahlungsplanWahl";
import type { VertragsEntwurf, VertragsKontext } from "./verhandlung-entwurf";
import { EinsatzBonusRegler } from "./EinsatzBonusRegler";
import { KonkurrenzBeimAngebot } from "@/app/foundation/shared/KonkurrenzKasten";
import { ABLOESE_RATEN_MAX, abloeseRatenBegrenzen, ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";
import { angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { vormerkGrundText } from "@/lib/market/vormerk-regel";
import { geld } from "./bausteine";
import type { AngebotWeg } from "./TabVertrag";
import { GeduldPunkte, ReglerZeile } from "./VerhandlungRegler";
import { laufzeitAuswahlText } from "@/lib/contracts/vertragsende";

/** Gruende, die der Server beim Anlegen nennt, in einem Satz (sonst `vormerkGrundText`). */
const ANLEGEN_GRUND: Record<string, string> = {
  regel_aus: "Angebote an andere Teams gibt es in diesem Spielstand nicht.",
  kein_fenster: "In dieser Saison kommt kein Transferfenster mehr.",
  eigenes_team: "Das ist dein eigener Spieler.",
  spieler_nicht_im_kader: "Der Spieler gehört keinem Team mehr.",
  betrag_ungueltig: "Gib einen Betrag über 0 ein.",
  betrag_zu_hoch: "Das Gebot liegt weit über dem Marktwert. Bitte prüfen.",
  vertrag_endet: "Der Vertrag läuft aus, der Spieler wird ablösefrei. Warte aufs Fenster.",
  schon_offen_fuer_spieler: "Du hast für den Spieler schon ein Angebot laufen.",
  zu_viele_offene: "Höchstens drei Angebote gleichzeitig.",
  budget_reicht_nicht: "Das Budget reicht nicht (abzüglich Zusagen, Pläne und anderer Angebote).",
  vorstand_budget: "Der Vorstand gibt dafür nicht genug Transferbudget frei.",
  unverkaeuflich: "Der Spieler ist unverkäuflich.",
  player_sold_this_season_unavailable: "Der Spieler ist nach dem Abgang noch gesperrt, bis zum Fenster der nächsten Saison.",
  nicht_dein_angebot: "Das ist nicht dein Angebot.",
  zwei_ja_spieler_nein: "Er will nicht zu euch: Er sieht bei euch keinen Grund zu wechseln.",
  zwei_ja_klub_nein: "Der Klub will ihn nicht.",
  verhandlung_gesperrt: "Das Team spricht gerade nicht mit dir. Warte ein paar Spieltage.",
  letztes_angebot: "Das war das letzte Angebot: annehmen oder ablehnen.",
  nicht_mehr_offen: "Das Angebot ist inzwischen verfallen oder zurückgenommen.",
};

/**
 * ANGEBOT AN EIN ANDERES TEAM (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`): im Profil eines Spielers, den ein anderes Team hat. Das Gebot
 * wird im Budget reserviert; die Verkaeufer-KI antwortet im Spieltagsabschluss (Annahme, Gegenforderung, Absage), ein Wechsel laeuft nur im
 * Transferfenster. Den verlangten Preis (Richtpreis) zeigt das Profil nicht: er bleibt verdeckt, bis das Team antwortet.
 */
/** Betrag ohne Einheit (Zahlweise-Texte haengen „C“ selbst an). */
const ohneC = (wert: number) => geld(wert, 1).replace(/\s*C$/, "");

/** Ein lebendes Gebot, das im Fenster am Gehaltsbudget scheitern wuerde: dieser Satz steht beim Paket, beim Gebot und im Verlauf. */
export const VORSTAND_SCHEITERT_TEXT = "Der Vorstand gibt nicht genug frei, der Wechsel scheitert im Fenster.";

export function AngebotMachen({
  data,
  gameState,
  weg,
  zahlungsplan = null,
  onZahlungsplan,
  onKontext,
  onVorstandScheitert,
}: {
  data: PlayerDetailDrawerData;
  gameState: GameState;
  weg: AngebotWeg;
  /** Gewählter Zahlungsplan (`null` = sein Wunsch) und der Meldeweg für „Das kostet dein Team“. */
  zahlungsplan?: ContractShape | null;
  onZahlungsplan?: (neu: ContractShape) => void;
  onKontext?: (kontext: VertragsKontext) => void;
  onVorstandScheitert?: (scheitert: boolean) => void;
}) {
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const aktiv = angebotVorgangFuer(gameState, matchdayId) === "neu";
  // VERHANDLUNG-GEDULD (21.12.): mehrere Runden mit Wunschvorschlag, Geduld, „letztem Angebot“ und Scheitern; ohne den Stempel bleibt es bei einer Runde.
  const verhandlung = verhandlungGeduldAktivFuer(gameState, matchdayId);
  const marktwert = data.marketValue ?? 0;
  // ABLOESE-RATEN (21.12., Football-Manager-Logik): Raten sind ein Baustein im Gebot. Frei sind der Sofortbetrag (auch 0) und 1 bis 5 jaehrliche Raten; nur mit Stempel `abloeseRaten`.
  const ratenAktiv = abloeseRatenAktivFuer(gameState, matchdayId);
  const [gesamt, setGesamt] = useState<number>(marktwert > 0 ? aufRaster(marktwert) : 0);
  const [raten, setRaten] = useState(0);
  const [sofort, setSofort] = useState<number>(0);
  // KLAUSELN (S7, Stempel `verhandlungKlauseln`): Weiterverkaufsanteil in 5-%-Schritten (nur vom Gewinn) und Einsatz-Bonus (nach X Einsaetzen, Betrag in 0,5er-Schritten).
  const klauselnAktiv = verhandlungKlauselnAktivFuer(gameState, matchdayId);
  const [weiterverkauf, setWeiterverkauf] = useState(0);
  const [bonusEinsaetze, setBonusEinsaetze] = useState(0);
  const [bonusBetrag, setBonusBetrag] = useState(0);
  // Bonus je Spieltag mit Einsatz (Stempel `einsatzBoni`).
  const spieltagAktiv = klauselnAktiv && einsatzBoniAktivFuer(gameState, matchdayId);
  const [spieltagBonus, setSpieltagBonus] = useState({ spieltage: 0, betrag: 0 });
  const [klauselWorte, setKlauselWorte] = useState<{ weiterverkauf: keyof typeof KLAUSEL_WORT_TEXT | null; bonus: keyof typeof KLAUSEL_WORT_TEXT | null; spieltag?: keyof typeof KLAUSEL_WORT_TEXT | null } | null>(null);
  const [wunsch, setWunsch] = useState<VerhandlungsWunsch | null>(null);
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);
  const meine = useMemo(
    () => (weg.meinTeamId ? angeboteVonKaeufer(gameState, weg.meinTeamId).filter((a) => a.playerId === data.playerId) : []),
    [gameState, weg.meinTeamId, data.playerId],
  );
  const laufend = meine.find(angebotLebt) ?? null;
  const letztes = meine[0] ?? null;
  const gegen = laufend?.status === "gegenforderung" ? gegenZahlweise(laufend) : null;
  const nachbessern = verhandlung && laufend?.status === "gegenforderung" && !laufend.letztes;
  const nurAntworten = verhandlung && laufend?.status === "gegenforderung" && Boolean(laufend.letztes);
  // VERHANDLUNG-SPIELER (S5): die Klubs sind einig; mit Stempel redet jetzt der Spieler mit (Gehalt, Laufzeit, Kaderrolle).
  const klubsEinig = verhandlung && laufend?.status === "angenommen";
  const spielerKommtZuWort = verhandlungSpielerAktivFuer(gameState, matchdayId) && Boolean(weg.spieler);
  const spielerRedet = klubsEinig && spielerKommtZuWort;
  // S1: sein Paket (Gehalt, Laufzeit, Handgeld, Zahlungsplan) und die Grenzen des Vorstands.
  const paket = verhandlung && wunsch?.ok ? (wunsch.paket ?? null) : null;
  const wunschForm: ContractShape = paket?.form ?? "balanced";
  const [gespraechEntwurf, setGespraechEntwurf] = useState<VertragsEntwurf | null>(null);
  // Was unten im Fenster steht: im Gespräch deine Regler, davor seine Forderung (mit dem gewählten Plan); ohne Gespräch gilt, was gebucht wird.
  const entwurf: VertragsEntwurf | null = spielerRedet
    ? gespraechEntwurf
    : paket
      ? {
          gehalt: paket.gehalt,
          laufzeit: paket.laufzeit,
          form: spielerKommtZuWort ? (zahlungsplan ?? wunschForm) : (paket.standardForm ?? wunschForm),
          quelle: "wunsch",
        }
      : null;
  // Der Vorstand prüft das Gehalt des ersten Vertragsjahres (nach Zahlungsplan), nicht den Schnitt.
  const gehaltErsteSaison = entwurf ? (jahresplan(entwurf.gehalt, entwurf.laufzeit, entwurf.form)[0] ?? entwurf.gehalt) : (paket?.gehalt ?? 0);
  const entwurfMarke = entwurf ? `${entwurf.gehalt}:${entwurf.laufzeit}:${entwurf.form}:${entwurf.quelle}` : "";
  const gehaltFrei = paket?.rahmen?.gehaltFrei ?? null;
  const unterPflichtkader = paket?.unterPflichtkader ?? false;
  // Geld dieser Saison: die eigene Reservierung zählt nicht gegen das eigene Geschäft (so prüft auch der Server).
  const kasseVerfuegbar = paket ? paket.kasseFrei + (paket.eigenReserviert ?? 0) : null;
  // Die erste Rate faellt dort, wo der Wechsel wirklich ausgefuehrt wird (Fenster nach der Mitte), nicht dort, wo das Team antwortet.
  const ersteRate = ersteRateSaisonFuerAngebot(gameState);
  const sofortWert = raten === 0 ? gesamt : Math.min(sofort, gesamt);
  const zahlweise = ratenAktiv && gesamt > 0 && raten > 0 ? abloeseRatenBegrenzen(raten, sofortWert, gesamt) : null;
  const ratenAnteil = zahlweise && zahlweise.raten > 0 ? ratenAnteilDerSaison(gameState, { betrag: gesamt, raten: zahlweise.raten, sofort: zahlweise.sofort, ersteRateSaison: ersteRate }) : null;
  // S1: die Ablöse, die in dieser Saison vom Topf geht. Sind die Klubs einig, ist es die vereinbarte (reservierte), sonst die der Regler.
  const abloeseDieseSaison = klubsEinig && laufend ? laufend.reserviert : gesamt > 0 ? (ratenAnteil ? ratenAnteil.dieseSaison : gesamt) : 0;
  const paketSumme = paket ? Math.round((abloeseDieseSaison + paket.handgeld) * 100) / 100 : 0;
  // Höchster Bonus an den Klub: nach der Einigung der vereinbarte, vorher der eingestellte.
  const bonusKlauseln = klubsEinig && laufend ? laufend.klauseln : klauselnAktiv ? { einsatzBonus: bonusEinsaetze > 0 ? { einsaetze: bonusEinsaetze, betrag: bonusBetrag } : null, spieltagBonus: spieltagAktiv ? spieltagBonus : null } : null;
  const bonusMax = Math.round(((bonusKlauseln?.einsatzBonus?.betrag ?? 0) + (bonusKlauseln?.spieltagBonus ? bonusKlauseln.spieltagBonus.spieltage * bonusKlauseln.spieltagBonus.betrag : 0)) * 100) / 100;
  const geldMarke = paket ? `${paketSumme}:${kasseVerfuegbar}:${paket.rahmen?.abloeseFrei ?? ""}:${bonusMax}` : "";
  useEffect(() => {
    onKontext?.({
      entwurf,
      gehaltFrei,
      unterPflichtkader,
      geld: paket && kasseVerfuegbar != null ? { summe: paketSumme, kasse: kasseVerfuegbar, transferFrei: paket.rahmen?.abloeseFrei ?? null } : null,
      bonusMax,
    });
  }, [entwurfMarke, gehaltFrei, unterPflichtkader, geldMarke]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wunschvorschlag des Verkaeufers holen (nur lesen); neu holen, wenn sich der Vorgang aendert (Geduld und Sperre aendern sich mit jeder Antwort).
  const vorgangsMarke = `${letztes?.id ?? ""}:${letztes?.status ?? ""}:${letztes?.runde ?? 0}:${gameState.season.currentMatchday}`;
  useEffect(() => {
    if (!verhandlung || !aktiv || !weg.meinTeamId || weg.meinTeamId === data.teamId || !weg.wunsch) return;
    let weiter = true;
    void weg.wunsch(data.playerId).then((antwort) => {
      if (!weiter) return;
      setWunsch(antwort);
    });
    return () => {
      weiter = false;
    };
  }, [verhandlung, aktiv, weg, data.playerId, data.teamId, vorgangsMarke]);
  // Der erste Wunsch setzt die Regler auf den Vorschlag des Teams.
  const wunschBetrag = wunsch?.ok ? wunsch.wunsch.betrag : null;
  useEffect(() => {
    if (wunschBetrag != null && !laufend) {
      setGesamt(wunschBetrag);
      setRaten(0);
      setSofort(0);
    }
  }, [wunschBetrag, laufend?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Eine Gegenforderung stellt die Regler auf das Angebot des Teams; von dort schiebt der Spieler weiter.
  const gegenMarke = laufend?.status === "gegenforderung" ? `${laufend.id}:${laufend.runde ?? 1}` : "";
  useEffect(() => {
    if (!gegen) return;
    setGesamt(gegen.betrag);
    setRaten(gegen.raten);
    setSofort(gegen.sofort);
    // Die Klauseln des Gebots bleiben stehen, bis der Spieler sie schiebt.
    setWeiterverkauf(laufend?.klauseln?.weiterverkaufProzent ?? 0);
    setBonusEinsaetze(laufend?.klauseln?.einsatzBonus?.einsaetze ?? 0);
    setBonusBetrag(laufend?.klauseln?.einsatzBonus?.betrag ?? 0);
    setSpieltagBonus(laufend?.klauseln?.spieltagBonus ?? { spieltage: 0, betrag: 0 });
  }, [gegenMarke]); // eslint-disable-line react-hooks/exhaustive-deps
  // Die Klauseln, die der Kasten gerade eingestellt hat (leer = keine); der Server bringt sie in die erlaubte Form und bewertet sie.
  const klauselnEingabe: AngebotKlauseln | null = klauselnAktiv
    ? {
        weiterverkaufProzent: weiterverkauf,
        einsatzBonus: bonusEinsaetze > 0 && bonusBetrag > 0 ? { einsaetze: bonusEinsaetze, betrag: bonusBetrag } : null,
        ...(spieltagAktiv ? { spieltagBonus: spieltagBonus.spieltage > 0 && spieltagBonus.betrag > 0 ? spieltagBonus : null } : {}),
      }
    : null;
  const klauselnMarke = `${weiterverkauf}:${bonusEinsaetze}:${bonusBetrag}:${spieltagBonus.spieltage}:${spieltagBonus.betrag}:${Math.round(gesamt * 10)}`;
  // Wie viel die Klauseln dem Verkaeufer wert sind, kommt vom Server als WORT (nie als Zahl); kurz gewartet, damit nicht jeder Schritt am Regler einen Aufruf macht.
  useEffect(() => {
    if (!klauselnAktiv || !weg.wunsch || !weg.meinTeamId || weg.meinTeamId === data.teamId) return;
    if (weiterverkauf <= 0 && !(bonusEinsaetze > 0 && bonusBetrag > 0) && !(spieltagBonus.spieltage > 0 && spieltagBonus.betrag > 0)) {
      setKlauselWorte(null);
      return;
    }
    let weiter = true;
    const timer = setTimeout(() => {
      void weg.wunsch?.(data.playerId, { klauseln: klauselnEingabe, betrag: gesamt }).then((antwort) => {
        if (weiter && antwort?.ok) setKlauselWorte(antwort.klauselWorte ?? null);
      });
    }, 250);
    return () => {
      weiter = false;
      clearTimeout(timer);
    };
  }, [klauselnAktiv, klauselnMarke]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nach der Einigung mit dem Spieler zaehlt das vereinbarte Gehalt, vorher das, was er ueblicherweise will. Der Hinweis steht vor dem Ausstieg unten (Hooks).
  const gehaltPaket = verhandlung && wunsch?.ok ? (wunsch.paket ?? null) : null;
  const vorstandGehaltOk = !gehaltPaket?.rahmen || gehaltPaket.unterPflichtkader || (laufend?.spieler?.einig?.gehalt ?? gehaltErsteSaison) <= gehaltPaket.rahmen.gehaltFrei + 1e-9;
  useEffect(() => {
    onVorstandScheitert?.(!vorstandGehaltOk);
  }, [vorstandGehaltOk, onVorstandScheitert]);

  if (!aktiv || !weg.meinTeamId || weg.meinTeamId === data.teamId) return null;
  // WECHSELSPERRE (23.12.): gerade verlängert, kein Angebot möglich.
  const frisch = frischVerlaengertGrund(gameState, data.playerId);
  if (frisch && laufend?.status !== "angenommen") {
    return (
      <div className="spr-vor spr-angebot" data-testid="spielerprofil-angebot">
        <h4>Angebot an {data.teamName ?? "das Team"}</h4>
        <div className="is-minus" data-testid="spielerprofil-angebot-frisch-verlaengert">{frischVerlaengertText(frisch)}.</div>
      </div>
    );
  }
  // UNVERKAEUFLICH: statt Regler, Vorschlag und Konkurrenz steht nur dieser Satz.
  if (istUnverkaeuflich(gameState, data.playerId)) {
    return (
      <div className="spr-vor spr-angebot" data-testid="spielerprofil-angebot">
        <h4>Angebot an {data.teamName ?? "das Team"}</h4>
        <div className="is-minus" data-testid="spielerprofil-angebot-unverkaeuflich">{unverkaeuflichText(gameState, data.playerId)}</div>
      </div>
    );
  }

  const reglerMax = Math.max(aufRaster(Math.max(marktwert, 1) * 3), wunschBetrag != null ? aufRaster(wunschBetrag * 2) : 0, 10);
  const gueltig = gesamt > 0;
  const ratenParam = zahlweise && zahlweise.raten > 0 ? { raten: zahlweise.raten, sofort: zahlweise.sofort } : undefined;
  const gesperrt = verhandlung && wunsch != null && !wunsch.ok && wunsch.grund === "verhandlung_gesperrt";
  const nichtZuHaben = verhandlung && !klubsEinig && wunsch != null && !wunsch.ok && !gesperrt && wunsch.grund !== "regel_aus";
  const vorgangFertig = nurAntworten;
  const reglerZu = busy || vorgangFertig || gesperrt || nichtZuHaben || (laufend != null && !nachbessern);
  // Weit unter dem Wunsch: eine Warnung, nie eine Zahl (die Schwellen bleiben verdeckt).
  const abstand =
    verhandlung && wunsch?.ok && gueltig
      ? verhandlungsAbstand(gameState, { betrag: gesamt, sofort: zahlweise?.sofort ?? gesamt, raten: zahlweise?.raten ?? 0, richtpreis: wunsch.richtpreis, lage: wunsch.lage, satz: wunsch.satz, ersteRateSaison: ersteRate }).abstand
      : 0;
  const warnung = abstand > VERHANDLUNG.mittelBis;
  // S1: das Paket dieser Saison (Ablöse plus Handgeld) gegen Kasse und Vorstand; das Gehalt gegen den Gehaltsrahmen.
  const kasseReicht = kasseVerfuegbar == null || paketSumme <= kasseVerfuegbar + 1e-9;
  // Seine Forderung annehmen: der Server prüft die Ablöse dieser Saison gegen die freie Kasse; reicht sie nicht, ist der Knopf gesperrt.
  const gegenDieseSaison = gegen
    ? gegen.raten > 0
      ? ratenAnteilDerSaison(gameState, { betrag: gegen.betrag, raten: gegen.raten, sofort: gegen.sofort, ersteRateSaison: ersteRate }).dieseSaison
      : gegen.betrag
    : 0;
  const gegenZuTeuer = Boolean(gegen) && kasseVerfuegbar != null && gegenDieseSaison > kasseVerfuegbar + 1e-9;
  const gebotZuTeuer = kasseVerfuegbar != null && abloeseDieseSaison > kasseVerfuegbar + 1e-9;
  const vorstandTransferOk = !paket?.rahmen || paket.unterPflichtkader || paketSumme <= paket.rahmen.abloeseFrei + 1e-9;
  const spruch = letztes && !laufend ? verkaeuferSpruch(letztes, ohneC) : laufend ? verkaeuferSpruch(laufend, ohneC) : null;

  async function abschicken() {
    if (!gueltig || busy || reglerZu) return;
    setBusy(true);
    setMeldung(null);
    try {
      const betrag = Math.round(gesamt * 100) / 100;
      const antwort =
        nachbessern && laufend && weg.antworte
          ? await weg.antworte(laufend.id, "nachbessern", betrag, ratenParam, klauselnAktiv ? klauselnEingabe : undefined)
          : await weg.biete(data.playerId, betrag, ratenParam, klauselnEingabe);
      setMeldung(
        antwort.ok
          ? { ok: true, text: verhandlung ? "Gebot abgegeben." : "Angebot abgegeben. Das Team antwortet im nächsten Spieltagsabschluss, das Geld ist reserviert." }
          : { ok: false, text: ANLEGEN_GRUND[antwort.reason ?? ""] ?? vormerkGrundText(antwort.reason) },
      );
    } finally {
      setBusy(false);
    }
  }

  async function antworte(art: "gegen_annehmen" | "gegen_ablehnen") {
    if (!laufend || !weg.antworte || busy) return;
    setBusy(true);
    setMeldung(null);
    try {
      const antwort = await weg.antworte(laufend.id, art);
      setMeldung(
        antwort.ok
          ? { ok: true, text: art === "gegen_annehmen" ? "Einverstanden. Der Wechsel läuft im nächsten Transferfenster." : "Angebot abgelehnt." }
          : { ok: false, text: ANLEGEN_GRUND[antwort.reason ?? ""] ?? vormerkGrundText(antwort.reason) },
      );
    } finally {
      setBusy(false);
    }
  }

  // ABSCHLUSS_BESTAETIGUNG: Klub und Spieler sind einig, jetzt noch „Akzeptieren“ oder „Abbrechen“.
  if (weg.abschluss && weg.meinTeamId && laufend && angebotBestaetigungFehlt(gameState, laufend).includes(weg.meinTeamId)) {
    return (
      <div className="spr-vor spr-angebot" data-testid="spielerprofil-angebot">
        <AbschlussKarteLaden kontext={weg.abschluss.kontext} art="angebot" id={laufend.id} onFertig={() => weg.abschluss?.onFertig()} />
      </div>
    );
  }

  const liegtAnTeam = laufend?.status === "offen";
  return (
    <div className="spr-vor spr-angebot" data-testid="spielerprofil-angebot" title={`Du bietest dem Team Geld für ${{ m: "diesen Spieler", f: "diese Spielerin", n: "dieses Wesen" }[pronomen(data.gender).key]}. ${pronomen(data.gender).Er} wechselt nur im Transferfenster (Saisonmitte, Saisonwechsel), ohne Abschlag. ${verhandlung ? "Das Team macht zuerst seinen Vorschlag, du schiebst die Regler und verhandelst in mehreren Runden." : `Das Team nennt ${pronomen(data.gender).sein("en")} Preis erst mit der Antwort.`}`}>
      <h4>Angebot an {data.teamName ?? "das Team"}</h4>
      {verhandlung && wunsch?.ok && !spielerRedet ? (
        <div className="spr-angebot-kopf" data-testid="spielerprofil-angebot-wunsch">
          <span>
            {data.teamName ?? "Das Team"} wünscht sich{" "}
            {wunsch.richtpreisSpanne ? (
              <b title="Du kennst den Spieler noch nicht gut genug. Die genaue Forderung nennt das Team erst, wenn du ein Gebot abgibst.">
                grob {ohneC(wunsch.richtpreisSpanne.von)} bis {ohneC(wunsch.richtpreisSpanne.bis)} C
              </b>
            ) : (
              <b>{zahlweiseText(wunsch.wunsch, ohneC)}</b>
            )}
          </span>
          <span className="spr-angebot-geduld">
            Geduld <GeduldPunkte geduld={wunsch.geduld} />
          </span>
          {ratenAktiv ? <small title="Raten sind dem Team weniger wert als Sofortgeld. Je Jahr Wartezeit zählt eine Rate um diesen Satz weniger; er hängt an der Kasse des Teams.">Raten: {Math.round(wunsch.satz * 100)} % Abschlag je Jahr</small> : null}
        </div>
      ) : null}
      {verhandlung && wunsch?.ok && wunsch.hinweis && !spielerRedet ? (
        <div className="spr-angebot-hinweis" data-testid="spielerprofil-angebot-vorliebe">
          „{wunsch.hinweis}“
        </div>
      ) : null}
      <KonkurrenzBeimAngebot gameState={gameState} teamId={weg.meinTeamId} playerId={data.playerId} geschlecht={data.gender} />
      {verhandlung && wunsch?.ok && wunsch.interessen && wunsch.interessen.some((z) => z.art !== "mitbieter") && !spielerRedet ? (
        <ul className="spr-angebot-interessen" data-testid="spielerprofil-angebot-interessen" title="Wer sonst noch Interesse hat und wie es dem Spieler im Klub geht, bestimmt den Preis mit. Es zählen nur echte Interessenten, nie ein Bluff.">
          {wunsch.interessen.filter((z) => z.art !== "mitbieter").map((zeile) => (
            <li key={zeile.art} className={`ist-${zeile.art}`} data-testid={`spielerprofil-angebot-interessen-${zeile.art}`}>
              {zeile.text}
            </li>
          ))}
        </ul>
      ) : null}
      {verhandlung && wunsch?.ok && wunsch.ausstieg && !spielerRedet ? (
        <div className="spr-angebot-ausstieg" data-testid="spielerprofil-angebot-ausstieg" title="Seine Ausstiegsklausel: Wer mindestens so viel auf einen Schlag bietet, holt ihn ohne Verhandlung mit dem Team. Danach redet er selbst mit.">
          <span>
            {pronomen(data.gender).Er} hat eine Ausstiegsklausel über <b>{geld(wunsch.ausstieg.betrag, 1)}</b>. Wer so viel sofort bietet, holt {pronomen(data.gender).ihn} ohne Verhandlung.
          </span>
          <button
            type="button"
            className="spr-kn is-gold"
            disabled={reglerZu || (gesamt === wunsch.ausstieg.betrag && raten === 0)}
            onClick={() => {
              setGesamt(wunsch.ausstieg!.betrag);
              setRaten(0);
              setSofort(0);
            }}
            data-testid="spielerprofil-angebot-ausstieg-ziehen"
          >
            Klausel ziehen
          </button>
        </div>
      ) : null}
      {paket && !spielerRedet ? (
        <div className="spr-angebot-paket" data-testid="spielerprofil-angebot-paket" title="So würde der Wechsel gebucht: Gehalt (und, wenn es eines gibt, das Handgeld) kommen aus denselben Standard-Konditionen wie beim echten Kauf im Transferfenster.">
          <span>
            {pronomen(data.gender).Er} will etwa <b>{geld(paket.gehalt, 1)}</b> Gehalt je Saison, <b>{laufzeitAuswahlText(gameState, paket.laufzeit)}</b>
            {paket.handgeld > 0 ? <>, Handgeld <b>{geld(paket.handgeld, 1)}</b> einmalig</> : null}
          </span>
          {gueltig ? (
            <span data-testid="spielerprofil-angebot-paket-summe">
              Diese Saison: Ablöse {geld(abloeseDieseSaison, 1)}{paket.handgeld > 0 ? ` + Handgeld ${geld(paket.handgeld, 1)}` : ""} = <b>{geld(paketSumme, 1)}</b>, dazu {geld(gehaltErsteSaison, 1)} Gehalt im ersten Vertragsjahr
            </span>
          ) : null}
        </div>
      ) : null}
      {paket && !klubsEinig && spielerKommtZuWort && !gesperrt && !nichtZuHaben ? (
        <ZahlungsplanWahl wert={zahlungsplan ?? wunschForm} wunsch={wunschForm} laufzeit={paket.laufzeit} onChange={(neu) => onZahlungsplan?.(neu)} />
      ) : null}
      {gesperrt && wunsch && !wunsch.ok ? (
        <div className="is-minus" data-testid="spielerprofil-angebot-gesperrt">
          {data.teamName ?? "Das Team"} spricht gerade nicht mit dir{wunsch.sperreRest ? `, noch ${wunsch.sperreRest} ${wunsch.sperreRest === 1 ? "Spieltag" : "Spieltage"}` : ""}.
        </div>
      ) : null}
      {nichtZuHaben && wunsch && !wunsch.ok ? <div className="is-minus" data-testid="spielerprofil-angebot-nicht-zu-haben">{wunsch.satz ? `Er will nicht zu euch. ${wunsch.satz.replace(/^Nein\. |^Knapp\. /, "")}` : `${angebotGrundText(wunsch.grund)}.`}</div> : null}
      {spruch ? (
        <blockquote className={`spr-angebot-spruch${laufend?.letztes ? " is-letztes" : ""}${letztes?.grund === "verhandlung_geplatzt" && !laufend ? " is-geplatzt" : ""}`} data-testid="spielerprofil-angebot-spruch">
          {spruch}
        </blockquote>
      ) : null}
      {laufend && !verhandlung ? (
        <div data-testid="spielerprofil-angebot-laufend">
          Dein Angebot: <b>{(laufend.status === "gegenforderung" ? gegenText(laufend, ohneC) : null) ?? gebotText(laufend, ohneC)}</b>, {ANGEBOT_STATUS_TEXT[laufend.status]}
          {laufend.status === "gegenforderung" ? ". Antworte unter „Zugesagt“ im Transfermarkt oder im Postfach." : "."}
          {!vorstandGehaltOk ? <span className="is-minus"> {VORSTAND_SCHEITERT_TEXT}</span> : null}
        </div>
      ) : (
        <>
          {laufend && verhandlung && !spielerRedet ? (
            <div data-testid="spielerprofil-angebot-laufend">
              Dein Gebot (Runde {laufend.runde ?? 1}): <b>{gebotText(laufend, ohneC)}</b>,{" "}
              {klubsEinig ? "die Klubs sind sich einig, der Wechsel läuft im Transferfenster" : liegtAnTeam ? "wartet auf Antwort" : nurAntworten ? "das Team will es so, nicht anders" : "das Team verlangt mehr"}.
              {!vorstandGehaltOk ? <span className="is-minus" data-testid="spielerprofil-angebot-laufend-vorstand"> {VORSTAND_SCHEITERT_TEXT}</span> : null}
              {klauselSaetze(laufend.klauseln, ohneC).length > 0 ? <span data-testid="spielerprofil-angebot-laufend-klauseln"> Dazu: {klauselSaetze(laufend.klauseln, ohneC).join(", ")}.</span> : null}
            </div>
          ) : null}
          {spielerRedet && laufend ? (
            <SpielerGespraech angebot={laufend} spielerName={data.name} geschlecht={data.gender} weg={weg} zahlungsplan={zahlungsplan} onZahlungsplan={onZahlungsplan} onEntwurf={setGespraechEntwurf} gameState={gameState} />
          ) : null}
          {gesperrt || nichtZuHaben || klubsEinig ? null : (
            <>
          <ReglerZeile
            label={ratenAktiv && raten > 0 ? "Gesamtpreis" : "Dein Gebot"}
            wert={gesamt}
            min={REGLER.abloeseSchritt}
            max={reglerMax}
            schritt={REGLER.abloeseSchritt}
            anzeige={`${ohneC(gesamt)} C`}
            onChange={setGesamt}
            disabled={reglerZu}
            testId="spielerprofil-angebot-regler-gesamt"
          />
          {ratenAktiv ? (
            <>
              <ReglerZeile
                label="Raten"
                wert={raten}
                min={0}
                max={ABLOESE_RATEN_MAX}
                schritt={1}
                anzeige={raten === 0 ? "alles sofort" : `${raten} ${raten === 1 ? "Rate" : "Raten"}`}
                onChange={(neu) => {
                  setRaten(neu);
                  if (neu > 0 && raten === 0) setSofort(aufRaster(gesamt / 2));
                }}
                disabled={reglerZu}
                hinweis="Raten sind jährlich. Die erste fällt in die laufende Saison (zur Saisonmitte), beim Kauf nach der Mitte in die nächste. Sofortgeld ist dem Verkäufer mehr wert als Raten."
                testId="spielerprofil-angebot-regler-raten"
              />
              {raten > 0 ? (
                <ReglerZeile
                  label="Davon sofort"
                  wert={Math.min(sofort, gesamt)}
                  min={0}
                  max={Math.max(gesamt, REGLER.abloeseSchritt)}
                  schritt={REGLER.abloeseSchritt}
                  anzeige={`${ohneC(Math.min(sofort, gesamt))} C`}
                  onChange={setSofort}
                  disabled={reglerZu}
                  testId="spielerprofil-angebot-regler-sofort"
                />
              ) : null}
            </>
          ) : null}
          {klauselnAktiv ? (
            <div className="spr-angebot-klauseln" data-testid="spielerprofil-angebot-klauseln" title="Neben dem Geld kannst du dem Team etwas anbieten, das später zählt: einen Anteil am Gewinn, wenn du den Spieler weiterverkaufst, oder einen Bonus, wenn er oft genug spielt. Wie viel das Team davon hält, hängt von Alter, Potenzial und seinem Platz in deinem Kader ab.">
              <ReglerZeile
                label="Weiterverkauf"
                wert={weiterverkauf}
                min={0}
                max={KLAUSELN.weiterverkaufMax}
                schritt={KLAUSELN.weiterverkaufSchritt}
                anzeige={weiterverkauf === 0 ? "kein Anteil" : `${weiterverkauf} % vom Gewinn`}
                onChange={setWeiterverkauf}
                disabled={reglerZu}
                hinweis="Verkaufst du den Spieler später mit Gewinn (Verkaufspreis minus dein Kaufpreis), bekommt das Team diesen Anteil davon, automatisch. Nie bei Verlust. Gilt fünf Saisons, einmal. Ein Talent mit Aufstiegschancen ist dem Team viel wert, ein alternder Spieler nichts."
                testId="spielerprofil-angebot-regler-weiterverkauf"
              />
              {klauselWorte?.weiterverkauf ? (
                <div className="spr-angebot-klausel-urteil" data-testid="spielerprofil-angebot-klausel-urteil">
                  <span>Den Anteil hält das Team für <b>{KLAUSEL_WORT_TEXT[klauselWorte.weiterverkauf]}</b>.</span>
                </div>
              ) : null}
              <EinsatzBonusRegler
                einmal={{ einsaetze: bonusEinsaetze, betrag: bonusBetrag }}
                onEinmal={(neu) => {
                  setBonusEinsaetze(neu.einsaetze);
                  setBonusBetrag(neu.betrag);
                }}
                jeSpieltag={spieltagBonus}
                onJeSpieltag={setSpieltagBonus}
                spieltagAktiv={spieltagAktiv}
                marktwert={marktwert}
                disabled={reglerZu}
                urteilEinmal={klauselWorte?.bonus}
                urteilSpieltag={klauselWorte?.spieltag}
              />
            </div>
          ) : null}
            </>
          )}
          {warnung && !klubsEinig ? (
            <div className="is-minus" data-testid="spielerprofil-angebot-warnung">Weit unter dem Wunsch: das Team könnte die Verhandlung abbrechen.</div>
          ) : null}
          {ratenAnteil && !klubsEinig ? (
            <div data-testid="spielerprofil-angebot-raten-text" title="Nur der Teil, der in dieser Saison fällig wird, zählt gegen das Transferbudget. Die Raten werden zur Saisonmitte gebucht; die erste fällt in die laufende Saison, wenn deren Saisonmitte noch aussteht, sonst in die nächste.">
              {zahlweiseText({ betrag: gesamt, sofort: ratenAnteil.sofort, raten: ratenAnteil.zerlegung.raten.length }, ohneC)}
              {ratenAnteil.zerlegung.raten[0] ? ` (je ${geld(ratenAnteil.zerlegung.raten[0].betrag, 1)} pro Saison)` : ""}. Diese Saison geht vom Topf: <b>{geld(ratenAnteil.dieseSaison, 1)}</b>
              {ratenAnteil.dieseSaison > ratenAnteil.sofort ? ` (sofort ${geld(ratenAnteil.sofort, 1)} + Rate ${geld(ratenAnteil.dieseSaison - ratenAnteil.sofort, 1)})` : ""}; später folgen {geld(ratenAnteil.spaeter, 1)} in den nächsten Saisons.
            </div>
          ) : null}
          {paket && (gegenZuTeuer || !kasseReicht || !vorstandTransferOk || !vorstandGehaltOk) ? (
            <div className="spr-angebot-hindernis" data-testid="spielerprofil-angebot-hindernis">
              {gegenZuTeuer && kasseVerfuegbar != null ? (
                <span className="is-minus" data-testid="spielerprofil-angebot-paket-kasse">
                  Annehmen geht nicht: Du hast {geld(kasseVerfuegbar, 1)} frei, die Ablöse kostet in dieser Saison {geld(gegenDieseSaison, 1)}.
                </span>
              ) : !kasseReicht && kasseVerfuegbar != null ? (
                <span className="is-minus" data-testid="spielerprofil-angebot-paket-kasse">
                  Die freie Kasse ({geld(kasseVerfuegbar, 1)}) reicht für {paket.handgeld > 0 ? "Ablöse und Handgeld" : "die Ablöse"} nicht.
                </span>
              ) : !vorstandTransferOk ? (
                <span className="is-minus" data-testid="spielerprofil-angebot-paket-vorstand">Der Vorstand gibt dafür nicht genug Transferbudget frei.</span>
              ) : null}
              {!vorstandGehaltOk ? (
                <span className="is-minus" data-testid="spielerprofil-angebot-paket-gehalt">{VORSTAND_SCHEITERT_TEXT}</span>
              ) : null}
            </div>
          ) : null}
          <div className="spr-angebot-zeile">
            {klubsEinig ? null : nurAntworten || (verhandlung && laufend?.status === "gegenforderung") ? (
              <>
                <button type="button" className={`spr-kn is-gold${busy || gegenZuTeuer ? " is-zu" : ""}`} disabled={busy || gegenZuTeuer} onClick={() => void antworte("gegen_annehmen")} data-testid="spielerprofil-angebot-gegen-annehmen">
                  Angebot annehmen
                </button>
                {nachbessern ? (
                  <button type="button" className={`spr-kn${!gueltig || busy || gebotZuTeuer ? " is-zu" : ""}`} disabled={!gueltig || busy || gebotZuTeuer} onClick={() => void abschicken()} data-testid="spielerprofil-angebot-nachbessern">
                    Gegenbieten
                  </button>
                ) : null}
                <button type="button" className={`spr-kn${busy ? " is-zu" : ""}`} disabled={busy} onClick={() => void antworte("gegen_ablehnen")} data-testid="spielerprofil-angebot-gegen-ablehnen">
                  Ablehnen
                </button>
              </>
            ) : laufend || gesperrt || nichtZuHaben ? null : (
              <button type="button" className={`spr-kn is-gold${!gueltig || busy || reglerZu || gebotZuTeuer ? " is-zu" : ""}`} disabled={!gueltig || busy || reglerZu || gebotZuTeuer} onClick={() => void abschicken()} data-testid="spielerprofil-angebot-senden">
                Angebot abgeben
              </button>
            )}
          </div>
          {letztes && !angebotLebt(letztes) && letztes.grund === "spieler_nein" ? (
            <blockquote className="spr-angebot-spruch is-geplatzt" data-testid="spielerprofil-angebot-spieler-nein">
              {NEIN_TEXT[letztes.spieler?.neinGrund ?? "geld"]}
            </blockquote>
          ) : null}
          {letztes && !angebotLebt(letztes) ? (
            <div data-testid="spielerprofil-angebot-letztes">
              Dein letztes Gebot ({geld(letztes.betrag, 1)}): {ANGEBOT_STATUS_TEXT[letztes.status]}
              {letztes.grund ? `. ${angebotGrundText(letztes.grund)}` : ""}.
            </div>
          ) : null}
        </>
      )}
      {meldung && !(meldung.ok && (laufend?.status === "gegenforderung" || spielerRedet)) ? (
        <div className={meldung.ok ? "is-plus" : "is-minus"} role="status" data-testid="spielerprofil-angebot-meldung">
          {meldung.text}
        </div>
      ) : null}
    </div>
  );
}
