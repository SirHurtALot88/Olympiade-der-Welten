/**
 * ABSCHLUSS-BESTÄTIGUNG: was die Karte „X hat zugestimmt“ zeigt. Spieler mit den erlaubten Spannen (fremde nie genau), Geld, Gehalt, Vertragsende,
 * Kasse und Kader danach, Zeitpunkt des Wechsels. Nur Lesen und Rechnen (Server, die Karte fragt `/api/transfermarkt/abschluss`).
 */
import { marktRundeVon } from "@/lib/season/markt-runden-stand";
import { laufzeitAuswahlText, naechsteSaisonNummer } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { brecheAbschlussAb, offeneBestaetigungenFuer, type OffeneBestaetigung } from "@/lib/market/abschluss-bestaetigung";
import { apronKaufWarnung, type ApronWarnung } from "@/lib/market/apron-warnung";
import { vermittlerGebuehrVon } from "@/lib/market/vermittler-gebuehr";
import { abschlussProfilFuer, kaderVon, kasseVon, r2, verkaufsFolgen, type AbschlussProfil } from "@/lib/market/abschluss-profil";
import { gebotText } from "@/lib/market/angebot-lesen";
import { angebotBuchungsKonditionen } from "@/lib/market/angebot-vorgang";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { zusageFensterLage } from "@/lib/market/kauf-zusage";
import { tischBudget, type TischBudget } from "@/lib/market/tisch-budget";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";

export type AbschlussAnsicht = AbschlussProfil & {
  art: OffeneBestaetigung["art"];
  id: string;
  teamId: string;
  rolle: "kaeufer" | "verkaeufer";
  klubVon: string;
  klubNach: string;
  /** Ablöse gesamt in C (0 = ablösefrei) und die Zahlweise als Satz. */
  abloese: number;
  zahlweise: string;
  handgeld: number | null;
  gehalt: number | null;
  /** Rate der laufenden Saison nach dem Zahlungsplan (nur wenn sie vom Jahresgehalt abweicht). */
  gehaltErsteSaison?: number | null;
  laufzeit: string | null;
  kasseDanach: number | null;
  /** Nur Käufer: die Töpfe vor und nach diesem Zugang, gerechnet wie am Verhandlungstisch; die Karte zeigt sie statt der Kasse. */
  budget?: TischBudget | null;
  kaderDanach: number;
  /** „sofort“, „zur Saisonmitte“, „zum Saisonwechsel“ oder „zum Saisonende“. */
  wann: string;
  /** Apron-Warnung zu diesem Zugang (Hinweis, keine Sperre); `null`, wenn keine Linie berührt wird. */
  apron?: ApronWarnung | null;
};

function fensterWann(gameState: GameState): { text: string; naechsteSaison: boolean } {
  if (istMittelFensterOffen(gameState)) return { text: "sofort", naechsteSaison: false };
  if (istWechselFensterOffen(gameState)) return { text: "sofort", naechsteSaison: false };
  // Marktwoche: der Wechsel läuft am Ende der Runde (dieselbe Antwort wie auf der Angebotskarte).
  if (marktRundeVon(gameState) != null) return { text: "am Ende dieser Runde", naechsteSaison: false };
  const fenster = naechstesKaufFenster(gameState);
  return { text: fenster ? VORMERK_FENSTER_ZU[fenster] : "im nächsten Fenster", naechsteSaison: fenster === "wechsel" };
}

/** Apron-Warnung zum Zugang: ohne die eigene Einigung mitgezählt (sie wird gerade bestätigt), bemessen am verhandelten Jahresgehalt. */
function apronFuer(gameState: GameState, offen: OffeneBestaetigung, ansicht: AbschlussAnsicht): ApronWarnung | null {
  if (ansicht.rolle !== "kaeufer" || ansicht.gehalt == null) return null;
  const gehalt = offen.art === "zusage" ? offen.zusage.zusage!.gehalt : ansicht.gehalt;
  const handgeldProJahr =
    offen.art === "zusage"
      ? (offen.zusage.zusage!.handgeld?.proJahr ?? null)
      : offen.art === "vorvertrag"
        ? (offen.vorvertrag.handgeld?.proJahr ?? null)
        : null;
  return apronKaufWarnung(gameState, ansicht.teamId, { playerId: ansicht.playerId, gehalt, handgeldProJahr });
}

function ansichtVon(gameState: GameState, saveId: string, offen: OffeneBestaetigung): AbschlussAnsicht | null {
  const daten = abschlussProfilFuer(gameState, offen.teamId, offen.playerId);
  if (!daten) return null;
  const basis = { art: offen.art, id: offen.id, teamId: offen.teamId, rolle: offen.rolle, ...daten };
  const kasse = kasseVon(gameState, offen.teamId);
  const kader = kaderVon(gameState, offen.teamId);
  const laufzeitText = (laufzeit: number, naechsteSaison: boolean) => laufzeitAuswahlText(gameState, laufzeit, naechsteSaison ? naechsteSaisonNummer(gameState) : undefined);

  if (offen.art === "zusage") {
    const eintrag = offen.zusage;
    const zusage = eintrag.zusage!;
    const fenster = fensterWann(gameState);
    const sofort = eintrag.wann === "sofort" || fenster.text === "sofort";
    const handgeld = zusage.handgeld?.betrag ?? 0;
    return {
      ...basis,
      klubVon: "vereinslos",
      klubNach: vereinsName(gameState, offen.teamId),
      abloese: zusage.abloese,
      zahlweise: zusage.abloese > 0 ? "Ablöse sofort" : "ablösefrei",
      handgeld: handgeld > 0 ? handgeld : null,
      gehalt: zusage.jahresGehaelter[0] ?? zusage.gehalt,
      laufzeit: laufzeitText(zusage.laufzeit, sofort ? false : fenster.naechsteSaison),
      kasseDanach: kasse == null ? null : r2(kasse - zusage.abloese - handgeld),
      kaderDanach: kader + 1,
      wann: sofort ? "sofort" : fenster.text,
    };
  }

  if (offen.art === "vorvertrag") {
    const v = offen.vorvertrag;
    return {
      ...basis,
      klubVon: vereinsName(gameState, v.vonTeamId),
      klubNach: vereinsName(gameState, offen.teamId),
      abloese: 0,
      zahlweise: "ablösefrei",
      handgeld: v.handgeld?.betrag ? v.handgeld.betrag : null,
      gehalt: v.gehalt,
      laufzeit: laufzeitText(v.laufzeit, true),
      kasseDanach: kasse == null ? null : r2(kasse - (v.handgeld?.betrag ?? 0)),
      kaderDanach: kader + 1,
      wann: "zum Saisonende",
    };
  }

  const a = offen.angebot;
  const fenster = fensterWann(gameState);
  const anteil = ratenAnteilDerSaison(gameState, { betrag: a.betrag, raten: a.raten, sofort: a.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) });
  const zahlweise = gebotText(a, (wert) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { maximumFractionDigits: 1 }));

  if (offen.rolle === "verkaeufer") {
    return {
      ...basis,
      ...verkaufsFolgen(gameState, offen.teamId, a.playerId, a.kaeuferTeamId, anteil.dieseSaison, vermittlerGebuehrVon(gameState, a)),
      abloese: a.betrag,
      zahlweise,
      handgeld: null,
      laufzeit: null,
      wann: fenster.text,
    };
  }

  // Gezeigt = gebucht: dieselbe Rechnung wie „Unterschreiben“.
  const konditionen = angebotBuchungsKonditionen(gameState, saveId, a);
  const handgeld = konditionen?.handgeld ?? 0;
  const laufzeit = konditionen?.laufzeit ?? null;
  return {
    ...basis,
    klubVon: vereinsName(gameState, a.verkaeuferTeamId),
    klubNach: vereinsName(gameState, offen.teamId),
    abloese: a.betrag,
    zahlweise,
    handgeld: handgeld > 0 ? handgeld : null,
    gehalt: konditionen?.gehalt ?? null,
    gehaltErsteSaison: konditionen && Math.abs(konditionen.ersteSaison - konditionen.gehalt) > 0.005 ? konditionen.ersteSaison : null,
    laufzeit: laufzeit == null ? null : laufzeitText(laufzeit, fenster.naechsteSaison),
    kasseDanach: kasse == null ? null : r2(kasse - anteil.dieseSaison - handgeld),
    kaderDanach: kader + 1,
    wann: fenster.text,
  };
}

/** BUDGET STATT KASSE (Chris, 24.12.): wie am Verhandlungstisch, gerechnet gegen den Stand ohne diese noch offene Einigung. */
function budgetFuer(gameState: GameState, offen: OffeneBestaetigung, ansicht: AbschlussAnsicht): TischBudget | null {
  if (ansicht.rolle !== "kaeufer") return null;
  const ohne = brecheAbschlussAb(gameState, offen.teamId, offen.art, offen.id);
  if (!ohne.ok) return null;
  const geld = baueGeldFreigabe(ohne.gameState, offen.teamId, { mitFestenVerkaeufen: zusageFensterLage(ohne.gameState) != null });
  // Bei Raten zählt im Topf nur, was in dieser Saison fällig ist.
  const fee =
    offen.art === "angebot"
      ? ratenAnteilDerSaison(gameState, { betrag: offen.angebot.betrag, raten: offen.angebot.raten, sofort: offen.angebot.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) }).dieseSaison
      : ansicht.abloese;
  // Ein Vorvertrag kostet Gehalt erst in der nächsten Saison: heute bewegt sich nur der Transfertopf.
  const gehalt = offen.art === "vorvertrag" ? 0 : (ansicht.gehalt ?? 0);
  const budget = tischBudget(geld.daten, geld.pruefe({ fee, salary: gehalt, playerId: offen.playerId }), { fee, handgeld: ansicht.handgeld ?? 0, salary: gehalt, verlaengerung: false });
  return offen.art === "vorvertrag" ? { ...budget, gehalt: null } : budget;
}

/** Alle offenen Bestätigungen eines Teams, fertig für die Karte. */
export function abschlussAnsichten(gameState: GameState, saveId: string, teamId: string): AbschlussAnsicht[] {
  return offeneBestaetigungenFuer(gameState, teamId).flatMap((offen) => {
    const ansicht = ansichtVon(gameState, saveId, offen);
    return ansicht ? [{ ...ansicht, apron: apronFuer(gameState, offen, ansicht), budget: budgetFuer(gameState, offen, ansicht) }] : [];
  });
}
