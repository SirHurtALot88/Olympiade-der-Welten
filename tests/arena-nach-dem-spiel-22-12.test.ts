import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueWertungsZeilen, saisonRangOffen, type WertungsEingabe } from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import { duellStandText } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { baueLiveTabelle } from "@/lib/foundation/battle-arena/arena-overlay-live";
import { parseProtokollZeile } from "@/lib/foundation/battle-arena/arena-spielende";

/**
 * FALSCHE ANGABEN NACH DEM SPIEL (Chris, 22.12.): (1) Spieltagswertung zeigte waehrend der Buchung von Disziplin 2 den Platz
 * ohne sie („14. → 16.“ neben 2,0 Punkten von heute), (2) die Duell-Kaestchen beim Schach trugen nur einen Strich, (3) „Well Done
 * gewinnt“ und Remis-Zeilen trugen das Kuerzel des Heimteams.
 */

describe("Saison-Rang waehrend der Buchung", () => {
  const seiten = (d2: { gewertet: boolean; buchung?: "pending" | "booked" | "failed" | "unknown" | null }) => [
    { aufgedeckt: true, gewertet: true, buchung: "booked" as const },
    { aufgedeckt: true, ...d2 },
  ];

  it("Disziplin 2 gelaufen, aber noch nicht gebucht: wird gerechnet", () => {
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: false, buchung: "pending" }) })).toBe("rechnet");
    // Gast im Mehrspieler (bucht nicht selbst) und der Moment zwischen Antwort und neuem Spielstand
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: false, buchung: null }) })).toBe("rechnet");
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: false, buchung: "booked" }) })).toBe("rechnet");
  });

  it("Buchung abgelehnt oder Antwort verloren: noch offen statt endlos gerechnet", () => {
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: false, buchung: "failed" }) })).toBe("offen");
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: false, buchung: "unknown" }) })).toBe("offen");
  });

  it("alles gebucht, oder noch gar nichts (Vorschau in sich stimmig): der Rang steht", () => {
    expect(saisonRangOffen({ teilweiseGebucht: true, seiten: seiten({ gewertet: true }) })).toBeNull();
    expect(saisonRangOffen({ teilweiseGebucht: false, seiten: seiten({ gewertet: false, buchung: "pending" }) })).toBeNull();
  });

  it("offener Rang: kein Nachher-Platz, keine Nachher-Punkte, keine Bewegung; Vorher und Tagespunkte bleiben", () => {
    const eingabe: WertungsEingabe = {
      teamResults: [{ teamId: "W-D", d1DisciplineId: "zeit", d2DisciplineId: "schach", d1Points: 0, d2Points: 2 }] as WertungsEingabe["teamResults"],
      standings: [{ teamId: "W-D", currentRank: 14, projectedRank: 16, currentPoints: 5, projectedPoints: 5, pointsDelta: 0 }],
      d1: { disciplineId: "zeit", displayName: "Time Trial" },
      d2: { disciplineId: "schach", displayName: "Schach" },
      d1Revealed: true,
      d2Revealed: true,
      teamMetaById: new Map(),
      ownTeamId: "W-D",
    };
    const offen = baueWertungsZeilen({ ...eingabe, rangOffen: "rechnet" })[0]!;
    expect([offen.vorRang, offen.nachRang, offen.nachPunkte, offen.bewegung, offen.gesamt]).toEqual([14, null, null, null, 2]);
    const fertig = baueWertungsZeilen(eingabe)[0]!;
    expect([fertig.nachRang, fertig.bewegung]).toEqual([16, -2]);
  });
});

describe("Duell-Ergebnis als Text", () => {
  it("Partiepunkte, halbe mit Komma; ohne Zahlenstand das Urteil; vorher nichts", () => {
    expect(duellStandText({ status: "fertig", stand: [3, 0], punkte: 1 })).toBe("3:0");
    expect(duellStandText({ status: "fertig", stand: [0.5, 2.5], punkte: 0 }, " : ")).toBe("0,5 : 2,5");
    expect(duellStandText({ status: "fertig", stand: null, punkte: 0.5 })).toBe("½:½");
    expect(duellStandText({ status: "fertig", stand: null, punkte: 0 })).toBe("0:1");
    expect(duellStandText({ status: "live", stand: null, punkte: 1 })).toBeNull();
  });
});

describe("Spielverlauf: Zeilen ohne Team", () => {
  it("die neutrale Klasse n bekommt keine Seite (kein Teamkuerzel)", () => {
    expect(parseProtokollZeile("0:38", "n", "Brett 2: Remis vereinbart")?.seite).toBeNull();
    expect(parseProtokollZeile("1:32", "a big", "Well Done gewinnt 0 : 3.")?.seite).toBe(1);
  });
});

// ---------------------------------------------------------------- am echten Motor ----------------------------------------------------------------

function chromiumPfad(): string | null {
  for (const fest of ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"]) {
    if (existsSync(fest)) return fest;
  }
  for (const ort of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), ".cache", "ms-playwright")]) {
    if (!ort) continue;
    try {
      if (readdirSync(ort).some((eintrag) => eintrag.startsWith("chromium"))) return "";
    } catch {
      // weiter
    }
  }
  return null;
}

const PFAD = chromiumPfad();
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;

type Duell = { status: string; stand: [number, number] | null; punkte: number | null };
type Zeile = { klasse: string; text: string };

describe.skipIf(PFAD === null || familie === null)("Schach am echten Motor: Duell-Leiste und Spielverlauf", () => {
  let browser: Browser;
  let duelle: Duell[] = [];
  let seiten: [number, number] | null = null;
  let zeilen: Zeile[] = [];

  beforeAll(async () => {
    browser = await chromium.launch(PFAD ? { executablePath: PFAD } : {});
    const seite = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await seite.addInitScript(
      (kader) => {
        (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
        (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = {
          heim: kader.heim,
          gast: kader.gast,
          aufstellung: {},
          mutatoren: [],
          seedByDisciplineId: { "speed-schach": 4711, schach: 4711 },
          nurZuschauen: true,
        };
      },
      familie,
    );
    await seite.goto(SEITE);
    await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
    await seite.evaluate(() => {
      (document.getElementById("t2") as HTMLElement).click();
      (window as unknown as { __arena: { setDisc(x: string): void } }).__arena.setDisc("speed-schach");
    });
    await seite.waitForTimeout(300);
    await seite.evaluate(() => (document.getElementById("play") as HTMLElement).click());
    await seite.evaluate(() => (window as unknown as { __arena: { schnellDurch(): Promise<unknown> } }).__arena.schnellDurch());
    await seite.waitForFunction(() => (window as unknown as { __arena: { hudErlebnis(): { done: boolean } } }).__arena.hudErlebnis().done, null, { timeout: 180_000 });
    const stand = await seite.evaluate(() => (window as unknown as { __arena: { hudErlebnis(): { duelle: Duell[]; seiten: [number, number] | null } } }).__arena.hudErlebnis());
    duelle = stand.duelle;
    seiten = stand.seiten;
    zeilen = await seite.evaluate(() =>
      Array.from(document.querySelectorAll("#protokoll > div > span:not(.tk)")).map((s) => ({ klasse: s.className, text: s.textContent ?? "" })),
    );
    await seite.close();
  }, 300_000);

  afterAll(async () => {
    await browser?.close();
  });

  it("jedes fertige Brett traegt sein Ergebnis in Partiepunkten", () => {
    expect(duelle.length).toBeGreaterThan(0);
    for (const d of duelle) {
      expect(d.status).toBe("fertig");
      expect(d.stand).not.toBeNull();
      expect(d.stand![0] + d.stand![1]).toBeGreaterThan(0);
      expect(duellStandText(d as never)).toMatch(/^[0-9,]+:[0-9,]+$/);
    }
  });

  it("Endstand-Zeile traegt die Seite des Siegers, Zeilen ohne Team die neutrale Klasse", () => {
    const ende = zeilen.filter((z) => / gewinnt | Unentschieden |^Unentschieden /.test(z.text) && z.klasse.includes("big"));
    const letzte = ende[ende.length - 1];
    expect(letzte, "Endstand-Zeile").toBeDefined();
    const [a, b] = seiten!;
    expect(letzte!.klasse.split(" ")[0]).toBe(a > b ? "h" : b > a ? "a" : "n");
    const ohneTeam = zeilen.filter((z) => /Remis vereinbart|endet Remis|^Duell \d+ von \d+|^Zwischenstand nach /.test(z.text));
    expect(ohneTeam.length).toBeGreaterThan(0);
    for (const z of ohneTeam) expect(z.klasse.split(" ")[0], z.text).toBe("n");
  });
});

describe("Live-Tabelle im Ergebnis-Bild: Gleichstand wie gebucht", () => {
  const zeile = (teamId: string, rang: number, punkte: number, verhaeltnis: number) => ({ teamId, name: teamId, kurz: teamId, rang, punkte, verhaeltnis, erzielt: 40 });
  // Vor der Disziplin: beide 5 Punkte, WD hat die schlechtere Diff. Nach dem 3:0 von WD (Diff +6) steht WD vor CD -- so bucht es auch die Saisontabelle.
  const tabelle = [zeile("CD", 1, 7, -2), zeile("WD", 2, 5, -5), zeile("GG", 3, 5, -7)];
  const duell = (status: "fertig" | "dieses") => ({
    duelle: [
      {
        art: "duell" as const,
        heimTeamId: "GG",
        gastTeamId: "WD",
        eigenes: true,
        status,
        anteil: 1,
        stand: [0, 3] as [number, number],
        punkte: [0, 2] as [number, number],
        paarung: { ergebnis: [2, 8] as [number, number], verhaeltnis: -6 } as never,
      },
    ],
    gruppen: null,
  });

  it("nach dem Spiel zaehlen auch Diff und erzielte Punkte dieser Disziplin", () => {
    const t = baueLiveTabelle({ tabelle, spieltag: duell("fertig"), bereitsGewertet: false });
    expect(t.map((z) => [z.teamId, z.platz, z.jetzt, z.verhaeltnis])).toEqual([
      ["WD", 1, 7, 1],
      ["CD", 2, 7, -2],
      ["GG", 3, 5, -13],
    ]);
  });

  it("waehrend des Spiels zaehlt noch keine Diff dazu", () => {
    expect(baueLiveTabelle({ tabelle, spieltag: duell("dieses"), bereitsGewertet: false }).find((z) => z.teamId === "WD")!.verhaeltnis).toBe(-5);
  });

  it("Bewegung und „Heute“ zaehlen gegen den Stand vor dem Spieltag, nicht vor der Disziplin", () => {
    // WD: vor dem Spieltag Platz 2 mit 4 Punkten, nach Disziplin 1 Platz 3 mit 5, jetzt 7.
    const mitVorher = [
      { ...zeile("CD", 1, 7, -2), vorSpieltag: { rang: 1, punkte: 7 } },
      { ...zeile("GG", 2, 6, -7), vorSpieltag: { rang: 3, punkte: 3 } },
      { ...zeile("WD", 3, 5, -5), vorSpieltag: { rang: 2, punkte: 4 } },
    ];
    const t = baueLiveTabelle({ tabelle: mitVorher, spieltag: duell("fertig"), bereitsGewertet: false });
    const wd = t.find((z) => z.teamId === "WD")!;
    expect([wd.platz, wd.rang, wd.punkte, wd.plus, wd.jetzt]).toEqual([1, 2, 4, 3, 7]);
  });

  it("nach der Buchung: nichts doppelt, aber „Heute“ und Bewegung bleiben stehen", () => {
    const gebuchteTabelle = [zeile("WD", 1, 7, 1), zeile("CD", 2, 7, -2), zeile("GG", 3, 5, -13)];
    const spieltag = duell("fertig");
    (spieltag.duelle[0]!.paarung as { teamPunkte?: [number, number] }).teamPunkte = [0, 2];
    const t = baueLiveTabelle({ tabelle: gebuchteTabelle, spieltag, bereitsGewertet: true });
    expect(t.map((z) => [z.teamId, z.platz, z.rang, z.plus, z.punkte, z.jetzt, z.verhaeltnis])).toEqual([
      ["WD", 1, 2, 2, 5, 7, 1],
      ["CD", 2, 1, 0, 7, 7, -2],
      ["GG", 3, 3, 0, 5, 5, -13],
    ]);
  });
});
