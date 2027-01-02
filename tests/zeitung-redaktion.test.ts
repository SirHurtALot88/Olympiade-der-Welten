import { describe, expect, it } from "vitest";

import { baueAuftrag, leseAntwort, pruefeText, schluesselJe, setzeText, type Namen } from "@/lib/zeitung/redaktion-text";
import type { Meldung } from "@/lib/zeitung/typen";

const namen: Namen = {
  spieler: [
    { id: "p1", name: "Xavier" },
    { id: "p2", name: "Nile Deep" },
  ],
  klubs: [
    { id: "k1", name: "Platinum Pythons" },
    { id: "k2", name: "Royal Court" },
  ],
};

const meldung: Meldung = {
  z: "T03",
  platz: "C",
  rubrik: "Markt",
  klubs: ["k1"],
  spieler: ["p1"],
  titel: ["Xavier wechselt"],
  text: [["Xavier geht zu Platinum Pythons."]],
  fakten: [
    { feld: "Spieler Xavier", wert: "Platinum Pythons" },
    { feld: "Klub Platinum Pythons", wert: "Platz 18, 1,5 Punkte" },
  ],
};

const text = (titel: string, absatz: string) => ({ titel, absaetze: [absatz] });

describe("Redaktion: Prüfung gegen die Fakten", () => {
  it("nimmt Text, dessen Zahlen und Namen in den Fakten stehen", () => {
    expect(pruefeText(meldung, text("Xavier muss retten helfen", "Die Platinum Pythons stehen nur auf Platz 18."), namen)).toBeNull();
  });

  it("hält ein gewöhnliches Wort nicht für einen Spielernamen", () => {
    const mit = { ...namen, spieler: [...namen.spieler, { id: "p9", name: "Alarm" }] };
    expect(pruefeText(meldung, text("Alarm bei den Platinum Pythons", "Xavier soll helfen."), mit)).toBeNull();
  });

  it.each([
    ["fremde Zahl", "Die Platinum Pythons stehen auf Platz 17."],
    ["Zahlwort", "Die Platinum Pythons warten seit sieben Spieltagen."],
    ["fremder Klub", "Royal Court schaut zu."],
    ["fremder Spieler", "Nile Deep schaut zu."],
    ["Auszeichnung", "**Xavier** kommt."],
    ["zu lang", "Xavier kommt. ".repeat(40)],
  ])("verwirft: %s", (_, absatz) => {
    expect(pruefeText(meldung, text("Xavier muss retten helfen", absatz), namen)).not.toBeNull();
  });
});

describe("Redaktion: Einsetzen und Wiedererkennen", () => {
  it("macht Namen anklickbar und setzt das Kürzel einmal", () => {
    const neu = setzeText(meldung, text("Xavier muss retten helfen", "Xavier soll die Platinum Pythons retten."), namen, () => "PP");
    const stuecke = [...neu.text[0]!, ...neu.titel].filter((s) => typeof s !== "string");
    expect(stuecke.filter((s) => s.art === "klub")).toHaveLength(1);
    expect(stuecke.filter((s) => s.art === "spieler" && s.kuerzel === "PP")).toHaveLength(1);
  });

  it("erkennt eine Meldung auch auf anderem Platz wieder und trennt Doppelte", () => {
    expect(schluesselJe([meldung, { ...meldung, platz: "A" }])).toEqual(["T03|p1|k1", "T03|p1|k1#1"]);
  });

  it("schickt die Fakten mit und liest nur vollständige Einträge", () => {
    // Tabellenstand nur, wo er der Grund der Meldung ist.
    expect(baueAuftrag({ saison: 1, spieltag: 2 }, [{ id: "m1", m: meldung }])).not.toContain("Platz 18");
    expect(baueAuftrag({ saison: 1, spieltag: 2 }, [{ id: "m1", m: { ...meldung, rubrik: "Tabelle" } }])).toContain("Platz 18");
    expect([...leseAntwort('{"meldungen":[{"id":"m1","titel":"T","absaetze":["a"]},{"id":"m2"}]}').keys()]).toEqual(["m1"]);
    expect(leseAntwort("kein json").size).toBe(0);
  });
});
