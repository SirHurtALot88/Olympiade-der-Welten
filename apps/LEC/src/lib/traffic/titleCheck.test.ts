import { describe, expect, it } from "vitest";
import { checkTitle, hasDeutschWord } from "./titleCheck";

/** 20 Titelmuster nach Chris' Angeboten (Muster aus den Fixtures im Repo, plausibel ergänzt). */
const CASES: [string, string[]][] = [
  ["Yu-Gi-Oh! RA04-DE050 Mulreizendes Fuwalos Ultra Rare NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! ALIN-DE035 Azamina Super Rare NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! RA03-DE009 Name Quarter Century Secret Rare Deutsch NM 1st", []],
  ["3x Yu-Gi-Oh! RA03-DE052 Wiedergeburt Ultra Rare NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! SDP-G001 Aufgegeben Ultra Rare NM 1st Ed", ["sprache"]],
  ["Yu-Gi-Oh! BETB-DE090 Engelechy Schlossvogt Ultra Rare NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! RA01-DE066 Name Platinum Secret Rare DE NM 1st", []],
  ["Yu-Gi-Oh! RA02-DE011 Name Secret Rare Near Mint 1. Auflage Deutsch", []],
  ["Yu-Gi-Oh! LDS1-DE010 Name Ultra Rare Played 1st Deutsch", []],
  ["Yu-Gi-Oh! MP22-DE050 Name Ultra Rare NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! Name Ultra Rare NM 1st", ["setcode", "sprache"]],
  ["Yu-Gi-Oh! RA04-DE050 Name NM 1st Deutsch", ["seltenheit"]],
  ["Yu-Gi-Oh! RA04-DE050 Name Ultra Rare 1st Deutsch", ["zustand"]],
  ["Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM Deutsch", ["auflage"]],
  ["Yu-Gi-Oh! Karte", ["setcode", "seltenheit", "sprache", "zustand", "auflage"]],
  ["Yu-Gi-Oh! CYAC-DE058 Name 25th QCSR NM 1st", ["sprache"]],
  ["Yu-Gi-Oh! DUNE-DE040 Name Starlight Rare Mint 1st German", []],
  ["Yu-Gi-Oh! LEDE-DE001 Name Ghost Rare LP Unlimited Deutsch", []],
  ["Yu-Gi-Oh! LDS3-DE042 Name Ultra Rare Moderately Played 1st DE", []],
  ["Yu-Gi-Oh! PHRA-DEL23 Name Common NM 1st", ["sprache"]],
];

describe("checkTitle", () => {
  it.each(CASES)("%s", (title, missing) => {
    expect(checkTitle(title).missing).toEqual(missing);
  });
  it("freie Zeichen bis 80, nie negativ, Überlänge erkannt", () => {
    const t = "Yu-Gi-Oh! RA04-DE050 Mulreizendes Fuwalos Ultra Rare NM 1st";
    expect(checkTitle(t).length).toBe(t.length);
    expect(checkTitle(t).free).toBe(80 - t.length);
    const long = "x".repeat(95);
    expect(checkTitle(long).free).toBe(0);
    expect(checkTitle(long).tooLong).toBe(true);
    expect(checkTitle(t).tooLong).toBe(false);
  });
  it("Merkmalstext", () => {
    expect(checkTitle("Yu-Gi-Oh! Karte").missingText).toBe("Set-Code, Seltenheit, Sprache (Deutsch), Zustand, Auflage");
    expect(checkTitle(CASES[2][0]).missingText).toBe("");
  });
});

describe("hasDeutschWord", () => {
  it("nur das ausgeschriebene Wort", () => {
    expect(hasDeutschWord("Name Deutsch NM")).toBe(true);
    expect(hasDeutschWord("RA04-DE050 Name NM")).toBe(false);
    expect(hasDeutschWord("Name DE NM")).toBe(false);
  });
});
