/**
 * LORE-LIEFERUNGEN (23.12.): die Prüfung vor dem Einbau, der Bestand im Repo und die Regel, dass die Texte keine Seite schwerer machen.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import stats from "@/data/generated/oly-player-stats.json";
import loreQuelle from "@/data/source/spieler-lore.json";
import { doppelteKennungen, LORE_TEXT_LAENGE, pruefeLieferung } from "../scripts/lib/lore-lieferung-pruefung.mjs";

type Eintrag = { name: string; text: string | null; kurz: string | null; original?: string; quelle?: string };
const lore = (loreQuelle as { spieler: Record<string, Eintrag> }).spieler;
const namen = new Map((stats as Array<{ id: string; name: string }>).map((p) => [p.id, p.name]));
const [eins, zwei] = [...namen.keys()];

const text = "Ein Satz zur Probe, lang genug. ".repeat(9).trim();
const eintrag = (id: string, mehr: object = {}) => ({ name: namen.get(id)!, text, kurz: "Kurz.", faden: "intern", ...mehr });
const roh = (spieler: object) => JSON.stringify({ spieler, beziehungen: [] });

describe("Lieferungen im Repo", () => {
  it("passen zu Kennung und Name, haben die richtige Laenge und keinen Text doppelt", () => {
    const geliefert = Object.entries(lore).filter(([, e]) => e.quelle);
    expect(geliefert.length).toBe(namen.size - 268);
    const texte = new Set<string>();
    for (const [id, e] of geliefert) {
      expect(e.name, id).toBe(namen.get(id));
      expect(e.text!.length, e.name).toBeGreaterThanOrEqual(LORE_TEXT_LAENGE.min);
      expect(e.text!.length, e.name).toBeLessThanOrEqual(LORE_TEXT_LAENGE.max);
      expect(texte.has(e.text!), e.name).toBe(false);
      texte.add(e.text!);
    }
  });
});

describe("Alle Spieler", () => {
  it("haben genau eine Geschichte, keine doppelt", () => {
    expect(namen.size).toBe(2984);
    expect(Object.keys(lore).sort()).toEqual([...namen.keys()].sort());
    const ohne = Object.values(lore).filter((e) => !e.text?.trim()).map((e) => e.name);
    expect(ohne).toEqual([]);
    // Einzige Ausnahme: Chris' eigener Satz, den er den vier Ninja-Bruedern gemeinsam gegeben hat.
    const jeText = new Map<string, string[]>();
    for (const e of Object.values(lore)) {
      const schluessel = e.text!.replace(/\s+/g, " ").trim().toLowerCase();
      jeText.set(schluessel, [...(jeText.get(schluessel) ?? []), e.name]);
    }
    expect([...jeText.values()].filter((n) => n.length > 1).map((n) => n.sort())).toEqual([["Donatello", "Leonardo", "Michelangelo", "Raphael"]]);
    // Doppelte Kennungen in der Datei verschluckt JSON.parse, deshalb am Rohtext.
    expect(doppelteKennungen(readFileSync(join(__dirname, "../data/source/spieler-lore.json"), "utf8"))).toEqual([]);
  });

  it("lassen Chris' eigene Texte unveraendert", () => {
    const chris = Object.entries(lore)
      .filter(([, e]) => e.original && !e.quelle)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, e]) => [id, e.text, e.kurz, e.original]);
    expect(chris.length).toBe(268);
    // Aendert Chris selbst einen Text, wird diese Summe mit ihm neu gesetzt.
    expect(createHash("sha256").update(JSON.stringify(chris)).digest("hex")).toBe("6470392b72129dce43e8c0b34a751670bfbbf58d25b043bcd79c4e786d67e725");
  });
});

describe("Pruefung vor dem Einbau", () => {
  it("nimmt eine saubere Lieferung und laesst interne Felder weg", () => {
    const r = pruefeLieferung(roh({ [eins!]: eintrag(eins!) }), namen, {});
    expect(r.fehler).toEqual([]);
    expect(r.neu).toEqual({ [eins!]: { name: namen.get(eins!), text, kurz: "Kurz." } });
  });

  it("gibt einem Eintrag ohne Text den gelieferten und laesst die Notiz stehen", () => {
    const notiz = { name: namen.get(eins!)!, text: null, kurz: null, original: "Notiz" };
    const r = pruefeLieferung(roh({ [eins!]: eintrag(eins!) }), namen, { [eins!]: notiz });
    expect(r.neu[eins!]).toEqual({ ...notiz, text, kurz: "Kurz." });
  });

  it("meldet falsche Kennung, falschen Namen und falsche Laenge", () => {
    const r = pruefeLieferung(roh({ "player-gibt-es-nicht": eintrag(eins!), [eins!]: eintrag(eins!, { name: "Falsch" }), [zwei!]: eintrag(zwei!, { text: "Zu kurz." }) }), namen, {});
    expect(r.fehler.join("\n")).toMatch(/Unbekannte Kennung[\s\S]*Name passt nicht[\s\S]*Text 8 Zeichen/);
  });

  it("meldet doppelte Kennung und doppelten Text", () => {
    const einer = JSON.stringify(eintrag(eins!));
    expect(pruefeLieferung(`{"spieler":{"${eins}":${einer},"${eins}":${einer}}}`, namen, {}).fehler.join()).toMatch(/Kennung doppelt/);
    expect(pruefeLieferung(roh({ [eins!]: eintrag(eins!), [zwei!]: eintrag(zwei!) }), namen, {}).fehler.join()).toMatch(/Derselbe Text/);
    expect(pruefeLieferung(roh({ [zwei!]: eintrag(zwei!) }), namen, { [eins!]: eintrag(eins!) }).fehler.join()).toMatch(/Derselbe Text/);
  });

  it("laesst Vorhandenes stehen und sagt es", () => {
    const gleich = pruefeLieferung(roh({ [eins!]: eintrag(eins!) }), namen, { [eins!]: eintrag(eins!) });
    expect([gleich.fehler.length, gleich.gleich.length, Object.keys(gleich.neu).length]).toEqual([0, 1, 0]);
    const anders = pruefeLieferung(roh({ [eins!]: eintrag(eins!) }), namen, { [eins!]: eintrag(eins!, { text: "Von Chris." }) });
    expect([anders.fehler.length, anders.behalten.length, Object.keys(anders.neu).length]).toEqual([0, 1, 0]);
  });
});

describe("Ladeweg", () => {
  const dateien = (ordner: string): string[] =>
    readdirSync(ordner).flatMap((n) => {
      const pfad = join(ordner, n);
      return statSync(pfad).isDirectory() ? dateien(pfad) : /\.(ts|tsx)$/.test(n) ? [pfad] : [];
    });
  const wurzel = join(__dirname, "..");
  const alle = ["app", "components", "lib"].flatMap((o) => dateien(join(wurzel, o)));
  // Nur Importe, die den Code mitziehen: `import type` und `await import(...)` zaehlen nicht.
  const laedtFest = (modul: string) =>
    alle
      .filter((d) => new RegExp(`^import (?!type )[^;]*?from "[^"]*${modul}";`, "m").test(readFileSync(d, "utf8")))
      .map((d) => d.slice(wurzel.length + 1));

  it("die Texte haengen nur am Server, der Browser bekommt je Akte nur die Texte dieses Spielers", () => {
    expect(laedtFest("data/source/spieler-lore\\.json")).toEqual(["lib/lore/spieler-lore.ts"]);
    // Der Arenabote druckt im Aufmacher die Kurzzeile. Er wird nur am Server gebaut: Route und Spieltagswechsel.
    expect(laedtFest("lib/lore/spieler-lore").sort()).toEqual(["app/api/player/karriere/route.ts", "lib/werkstatt/bestand.ts", "lib/zeitung/ausgabe.ts"]);
    // Die Werkstatt-Liste aller Spieler liest die Texte, haengt selbst aber nur an ihren Server-Routen.
    expect(laedtFest("lib/werkstatt/bestand").filter((d) => !d.startsWith("app/api/werkstatt/"))).toEqual([]);
    expect(laedtFest("lib/zeitung/ausgabe").sort()).toEqual(["app/api/zeitung/route.ts", "lib/zeitung/archiv.ts"]);
    expect(laedtFest("lib/zeitung/archiv")).toEqual(["lib/season/matchday-progress-service.ts"]);
    // Auch nachgeladen (`import(...)`) darf der Browser die Texte nicht holen.
    const nachgeladen = alle.filter((d) => /import\(\s*"[^"]*(lore\/spieler-lore|lore-beziehungen|spieler-lore[a-z-]*\.json)"\s*\)/.test(readFileSync(d, "utf8")));
    expect(nachgeladen).toEqual([]);
    // Die Beziehungs-Gruende: nur die Route und die Server-Regel fassen die grosse Datei an.
    expect(laedtFest("beziehungen/lore-beziehungen").sort()).toEqual(["app/api/player/karriere/route.ts", "lib/resolve/lore-beziehungen-regel.ts"]);
  });
});
