import { describe, expect, it } from "vitest";

import type { DelegationBereich, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { ERSTE_SAISON_TOUR, HILFE_SCHRITT_ID, seitenTourSchritte } from "@/lib/tutorial/touren";
import {
  anwendbareSchritte,
  ersteTourErschoepft,
  ersteTourSchritteFuerSeite,
  schrittZaehlung,
  seiteFuerAnsicht,
  standErsteTourFertig,
  standErsteTourStarten,
  standErsteTourZurueckstellen,
  standNie,
  standSchrittErledigt,
  standSeiteGesehen,
  standSeitenTourenUmschalten,
  startFensterFaellig,
  tutorialHauptEintrag,
  tutorialMenueZeilen,
  waehleAutoLauf,
  type TutorialSpielstandSicht,
} from "@/lib/tutorial/tutorial-logik";
import { leererTutorialStand } from "@/lib/tutorial/tutorial-stand";

function sichtVon(settings: Pick<TeamControlSettings, "controlMode" | "ownerId" | "delegation"> | null, erfuellt: string[] = []): TutorialSpielstandSicht {
  return {
    bereichDelegiert: (b: DelegationBereich) => isBereichDelegiert(settings, b),
    pflichtErledigt: (id) => erfuellt.includes(id),
  };
}
const chris = sichtVon({ controlMode: "manual", ownerId: "user_local", delegation: null });
const ramona = sichtVon({ controlMode: "manual", ownerId: "ramona_local", delegation: null });
const alleKi = sichtVon({ controlMode: "manual", ownerId: "user_local", delegation: { stufe: "voll_ki" } as never });

describe("Tutorial: Seite aus der Ansicht", () => {
  it("ordnet die offenen Ansichten den Tour-Seiten zu", () => {
    expect(seiteFuerAnsicht("homeV2", "office")).toBe("office");
    expect(seiteFuerAnsicht("homeV2", "overview")).toBe("start");
    expect(seiteFuerAnsicht("marketV2")).toBe("markt");
    expect(seiteFuerAnsicht("trainingV2")).toBe("gebaeude");
    expect(seiteFuerAnsicht("trainingCompact")).toBe("training");
    expect(seiteFuerAnsicht("lineup")).toBe("einsatz");
    expect(seiteFuerAnsicht("matchdayArena")).toBe("arena");
    expect(seiteFuerAnsicht("nachDemSpieltag")).toBe("nach");
    expect(seiteFuerAnsicht("seasonV2")).toBe("saison");
    expect(seiteFuerAnsicht("prize")).toBe("sponsor");
    expect(seiteFuerAnsicht("ranks")).toBeNull();
  });
});

describe("Tutorial: Delegation ueberspringt Bereiche (Konzept: Ramona 16 statt 30 Schritte)", () => {
  it("Voll selbst (Chris, Franky): alle 30 Schritte", () => {
    expect(anwendbareSchritte(chris)).toHaveLength(30);
    expect(ERSTE_SAISON_TOUR).toHaveLength(30);
  });
  it("Halbautomatik (Ramona: Draft und Transfers selbst, alles andere KI): 16 Schritte, nur Faden, Draft, Markt, Arena, Ergebnis", () => {
    const schritte = anwendbareSchritte(ramona);
    expect(schritte).toHaveLength(16);
    expect(new Set(schritte.map((s) => s.kapitel))).toEqual(new Set([1, 3, 4, 8, 9]));
    expect(schritte.some((s) => s.bereich === "vorstand" || s.bereich === "einsatzliste" || s.bereich === "gebaeude" || s.bereich === "training" || s.bereich === "sponsor")).toBe(false);
  });
  it("Voll KI: nur die Schritte ohne Bereich (Faden, Arena, Ergebnis, Tabelle)", () => {
    expect(anwendbareSchritte(alleKi).every((s) => !s.bereich)).toBe(true);
    expect(anwendbareSchritte(alleKi).length).toBe(ERSTE_SAISON_TOUR.filter((s) => !s.bereich).length);
  });
  it("die Zaehlung nennt die Zahl, die fuer diesen Manager gilt", () => {
    expect(schrittZaehlung(leererTutorialStand(), ramona, "draft-top3").gesamt).toBe(16);
    expect(schrittZaehlung(leererTutorialStand(), chris, "taktgeber")).toEqual({ nr: 1, gesamt: 30 });
  });
});

describe("Tutorial: welcher Schritt ist wann dran", () => {
  const laeuft = { ...leererTutorialStand(), ersteSaison: "laeuft" as const };

  it("ein Schritt ist nur aktiv, wenn seine Seite offen ist", () => {
    const wahl = waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: chris, aktiv: true, fensterOffen: false });
    expect(wahl?.modus).toBe("erste");
    expect(wahl?.schritte.map((s) => s.id)).toEqual(["budget-lage", "budget-hebel", "budget-unterschreiben"]);
    expect(waehleAutoLauf({ seite: "ranks" as never, stand: laeuft, sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
    expect(waehleAutoLauf({ seite: null, stand: laeuft, sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
  });

  it("Pflicht-Schritte gelten als erledigt, wenn der Spielstand es sagt", () => {
    const mit = sichtVon({ controlMode: "manual", ownerId: "user_local", delegation: null }, ["budget-unterschrieben"]);
    const ids = waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: mit, aktiv: true, fensterOffen: false })?.schritte.map((s) => s.id);
    expect(ids).toEqual(["budget-lage", "budget-hebel"]);
    const office = waehleAutoLauf({ seite: "office", stand: laeuft, sicht: mit, aktiv: true, fensterOffen: false })?.schritte.map((s) => s.id);
    expect(office).not.toContain("zum-gespraech");
  });

  it("delegierter Bereich: das Kapitel faellt aus, Ramona sieht auf dem Budget-Gespraech keine Tour", () => {
    expect(waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: ramona, aktiv: true, fensterOffen: false })).toBeNull();
    expect(waehleAutoLauf({ seite: "draft", stand: laeuft, sicht: ramona, aktiv: true, fensterOffen: false })?.schritte).toHaveLength(6);
  });

  it("erledigte Schritte kommen nicht wieder; nach dem letzten der Seite ist Ruhe", () => {
    let stand = laeuft;
    for (const s of seitenTourSchritte("budget")) stand = standSchrittErledigt(stand, s.id);
    expect(waehleAutoLauf({ seite: "budget", stand, sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
    expect(stand.ersteSaisonSchritt).toBe("budget-unterschreiben");
  });

  it("der Hilfe-Schritt kommt erst, wenn alle anderen abgehakt sind, und er ist der letzte", () => {
    let stand = laeuft;
    expect(ersteTourSchritteFuerSeite("saison", stand, chris).map((s) => s.id)).toEqual(["saison-tabelle"]);
    for (const s of ERSTE_SAISON_TOUR) stand = standSchrittErledigt(stand, s.id);
    expect(ersteTourErschoepft(stand, chris)).toBe(true);
    expect(ersteTourSchritteFuerSeite("saison", stand, chris).map((s) => s.id)).toEqual([HILFE_SCHRITT_ID]);
    stand = standSchrittErledigt(stand, HILFE_SCHRITT_ID);
    expect(ersteTourSchritteFuerSeite("saison", stand, chris)).toEqual([]);
  });

  it("in dieser Sitzung ausgelassene Schritte zaehlen nicht als offen und starten keinen Kreis", () => {
    const aus = new Set(["budget-hebel"]);
    const ids = waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: chris, aktiv: true, fensterOffen: false, ausgelassen: aus })?.schritte.map((s) => s.id);
    expect(ids).toEqual(["budget-lage", "budget-unterschreiben"]);
  });

  it("Server aus, Fenster offen, pausierte Seite: keine Tour", () => {
    expect(waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: chris, aktiv: false, fensterOffen: false })).toBeNull();
    expect(waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: chris, aktiv: true, fensterOffen: true })).toBeNull();
    expect(waehleAutoLauf({ seite: "budget", stand: laeuft, sicht: chris, aktiv: true, fensterOffen: false, pausiert: new Set(["budget"]) })).toBeNull();
  });
});

describe("Tutorial: Seiten-Touren und laufende Spielstaende", () => {
  it("laufender Spielstand (Erste-Saison-Tour nicht gestartet): beim ersten Besuch kommt die Seiten-Tour, danach nie wieder", () => {
    const stand = leererTutorialStand();
    const wahl = waehleAutoLauf({ seite: "einsatz", stand, sicht: chris, aktiv: true, fensterOffen: false });
    expect(wahl?.modus).toBe("seite");
    expect(wahl?.schritte.map((s) => s.id)).toEqual(["einsatz-feld", "einsatz-formkarten", "einsatz-waage", "einsatz-bestaetigen"]);
    expect(waehleAutoLauf({ seite: "einsatz", stand: standSeiteGesehen(stand, "einsatz"), sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
  });
  it("„nie“ schaltet beides ab; Seiten-Touren aus schaltet nur die Seiten-Touren ab", () => {
    expect(waehleAutoLauf({ seite: "markt", stand: standNie(leererTutorialStand()), sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
    const aus = standSeitenTourenUmschalten(leererTutorialStand(), false);
    expect(waehleAutoLauf({ seite: "markt", stand: aus, sicht: chris, aktiv: true, fensterOffen: false })).toBeNull();
    expect(standSeitenTourenUmschalten(standNie(leererTutorialStand()), true).ersteSaison).toBe("offen");
  });
  it("Seiten-Tour laeuft nicht doppelt, wenn die Erste-Saison-Tour laeuft (die fuehrt die Seite schon)", () => {
    const wahl = waehleAutoLauf({ seite: "markt", stand: standErsteTourStarten(leererTutorialStand()), sicht: chris, aktiv: true, fensterOffen: false });
    expect(wahl?.modus).toBe("erste");
  });
  it("Seiten-Tour automatisch beachtet Delegation, aus dem Menue (von Hand) zeigt sie alles", () => {
    const stand = leererTutorialStand();
    expect(waehleAutoLauf({ seite: "einsatz", stand, sicht: ramona, aktiv: true, fensterOffen: false })).toBeNull();
    const zeilen = tutorialMenueZeilen(stand, ramona).map((z) => z.seite);
    expect(zeilen).not.toContain("einsatz");
    expect(zeilen).toContain("markt");
  });
  it("Menue: Hauptzeile und Zahl am Knopf folgen dem Stand", () => {
    expect(tutorialHauptEintrag(leererTutorialStand(), chris).art).toBe("starten");
    expect(tutorialHauptEintrag(standErsteTourZurueckstellen(standErsteTourStarten(leererTutorialStand())), chris).art).toBe("fortsetzen");
    expect(tutorialHauptEintrag(standErsteTourFertig(leererTutorialStand()), chris).art).toBe("neu");
  });
});

describe("Tutorial: Start-Fenster nur bei neuem Spiel (Empfehlungen 1 und 3)", () => {
  const eingabe = { stand: leererTutorialStand(), neuesSpiel: true, aktiv: true, schreibbar: true };
  it("neues Spiel und noch keine Entscheidung: Start-Fenster", () => {
    expect(startFensterFaellig(eingabe)).toBe(true);
  });
  it("laufender Spielstand, Entscheidung getroffen, Server aus oder Nur-Ansicht: kein Fenster", () => {
    expect(startFensterFaellig({ ...eingabe, neuesSpiel: false })).toBe(false);
    expect(startFensterFaellig({ ...eingabe, stand: standNie(eingabe.stand) })).toBe(false);
    expect(startFensterFaellig({ ...eingabe, stand: standErsteTourZurueckstellen(eingabe.stand) })).toBe(false);
    expect(startFensterFaellig({ ...eingabe, aktiv: false })).toBe(false);
    expect(startFensterFaellig({ ...eingabe, schreibbar: false })).toBe(false);
  });
});
