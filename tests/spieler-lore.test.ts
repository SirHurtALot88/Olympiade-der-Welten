/**
 * SPIELER-LORE (23.12.): Texte aus Chris' Excel und die Startbeziehungen daraus.
 */
import { afterEach, describe, expect, it } from "vitest";

import stats from "@/data/generated/oly-player-stats.json";
import loreQuelle from "@/data/source/spieler-lore.json";
import { beziehungenAnzeigeFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { ergaenzeLoreBeziehungen, loreAnlass, loreBeziehungPaare, loreGruendeFuer, loreQuellen, LORE_QUELLE_NETZ, LORE_STUFE_WERTE } from "@/lib/beziehungen/lore-beziehungen";
import { beziehungFuer, bucheBeziehung, startBeziehungPaare, verblasseSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { geschichteFuer, loreKurzFuer, loreTextFuer } from "@/lib/lore/spieler-lore";
import { stempleLoreBeziehungenNeuesSpiel, trageLoreBeziehungenNach } from "@/lib/resolve/lore-beziehungen-regel";

const lore = (loreQuelle as { spieler: Record<string, { name: string; text: string | null; kurz: string | null; original?: string; quelle?: string }> }).spieler;
const idVon = (name: string) => Object.keys(lore).find((id) => lore[id]!.name === name)!;
const spielerIds = new Set((stats as Array<{ id: string }>).map((p) => p.id));

describe("Lore-Texte", () => {
  it("gehoeren alle zu Spielern und tragen im Spieltext keine Platzhalter", () => {
    // Chris' 270 Einträge mit Original; neue Lieferungen tragen eine Quelle und keine internen Felder. Zwei von Chris' Einträgen
    // waren nur eine Notiz ohne Spieltext: ihr Text kommt aus Lieferung 11, die Notiz bleibt stehen.
    expect(Object.values(lore).filter((e) => e.original).length).toBe(270);
    expect(Object.values(lore).filter((e) => e.quelle === "lieferung-01").length).toBe(76);
    expect(Object.values(lore).filter((e) => e.quelle === "lieferung-02").length).toBe(86);
    // Ramonas Kurztexte (27.12.) haben 24 Einträge aus Lieferung 1 und 14 aus Lieferung 2 ersetzt.
    expect(Object.values(lore).filter((e) => e.quelle === "ramona").length).toBe(404);
    expect(JSON.stringify(loreQuelle)).not.toMatch(/"faden"|"bauart"|"gruppe"/);
    for (const [id, e] of Object.entries(lore)) {
      expect(spielerIds.has(id), e.name).toBe(true);
      const nurNotiz = e.name === "King Garawall" || e.name === "Varima";
      expect(Boolean(e.original) !== Boolean(e.quelle), e.name).toBe(!nurNotiz);
      expect(`${e.text ?? ""} ${e.kurz ?? ""}`, e.name).not.toMatch(/XXX|YYY/);
    }
  });

  it("gehen dem aelteren Text am Spieler vor, ohne Lore bleibt der alte", () => {
    const kiti = idVon("Kiti");
    expect(geschichteFuer({ id: kiti, flavorDe: "alt" })).toBe(loreTextFuer(kiti));
    expect(loreKurzFuer(kiti)).toBeTruthy();
    expect(geschichteFuer({ id: "gibt-es-nicht", flavorDe: " " })).toBeNull();
  });
});

describe("Lore-Beziehungen", () => {
  it("die Gruende eines Spielers vom Server sind dieselben wie aus der ganzen Datei und bleiben klein", () => {
    const jeSpieler = new Map<string, number>();
    for (const p of loreBeziehungPaare()) for (const id of [p.a, p.b]) jeSpieler.set(id, (jeSpieler.get(id) ?? 0) + 1);
    const [meiste] = [...jeSpieler].sort((x, y) => y[1] - x[1])[0]!;
    const gruende = loreGruendeFuer(meiste);
    for (const [gegenueber, grund] of Object.entries(gruende)) expect(grund).toBe(loreAnlass(meiste, gegenueber));
    expect(JSON.stringify(gruende).length).toBeLessThan(20_000);
  });

  it("nennen nur vorhandene Spieler, jedes Paar einmal", () => {
    const gesehen = new Set<string>();
    for (const p of loreBeziehungPaare()) {
      expect(spielerIds.has(p.a) && spielerIds.has(p.b), p.anlass).toBe(true);
      const schluessel = [p.a, p.b].sort().join("|");
      expect(gesehen.has(schluessel), schluessel).toBe(false);
      gesehen.add(schluessel);
    }
    for (const p of startBeziehungPaare()) expect(gesehen.has([p.a, p.b].sort().join("|"))).toBe(true);
  });

  it("hoechstens 8 je Spieler, die staerksten zuerst; einseitig bleibt einseitig", () => {
    const stand = ergaenzeLoreBeziehungen(null);
    for (const zeile of Object.values(stand.von)) expect(Object.keys(zeile).length).toBeLessThanOrEqual(8);
    const calen = idVon("King Calen");
    const maldred = idVon("General Maldred");
    expect(Object.keys(stand.von[calen]!).length).toBe(8);
    // Calens neunte und schwaechste Beziehung faellt weg, Maldreds Sicht auf ihn bleibt.
    expect(beziehungFuer(stand, calen, maldred)).toBe(0);
    expect(beziehungFuer(stand, maldred, calen)).toBe(-20);
    expect(beziehungFuer(stand, idVon("Cassandra"), idVon("Ashanti"))).toBeGreaterThan(0);
    expect(beziehungFuer(stand, idVon("Ashanti"), idVon("Cassandra"))).toBe(0);
    expect(beziehungFuer(stand, idVon("Merman"), idVon("Edana"))).toBe(65);
  });

  it("Netz: hoechstens 5 eigene Gefuehle am Start, ausser den zwei Figuren, die schon aus den aelteren Paaren mehr haben", () => {
    const stand = ergaenzeLoreBeziehungen(null);
    const ueberFuenf = Object.entries(stand.von)
      .filter(([, z]) => Object.keys(z).length > 5)
      .map(([id]) => id)
      .sort();
    expect(ueberFuenf).toEqual([idVon("King Calen"), idVon("Leona")].sort());
    const netz = loreBeziehungPaare().filter((p) => p.quelle === LORE_QUELLE_NETZ);
    expect(netz.length).toBeGreaterThan(3000);
    expect(netz.every((p) => p.anlass.trim().length > 0)).toBe(true);
    // Jedes Netz-Gefuehl kommt an: keines faellt an der Grenze weg.
    for (const p of netz) {
      if (p.aZuB) expect(stand.von[p.a]?.[p.b], p.anlass).toEqual(LORE_STUFE_WERTE[p.aZuB]);
      if (p.bZuA) expect(stand.von[p.b]?.[p.a], p.anlass).toEqual(LORE_STUFE_WERTE[p.bZuA]);
    }
  });

  it("die Akte zeigt den Grund auf beiden Seiten, auch wenn eine Seite nichts empfindet, und alle eingehenden", () => {
    const calen = idVon("King Calen");
    const stand = ergaenzeLoreBeziehungen(null);
    const ids = Object.keys(stand.von);
    const gs = {
      seasonState: { spielerBeziehungen: stand },
      teams: [],
      rosters: [],
      players: [...new Set([...ids, ...Object.values(stand.von).flatMap((z) => Object.keys(z))])].map((id) => ({ id, name: id })),
    } as never;
    const a = beziehungenAnzeigeFuer(gs, calen, { maxJeSeite: 8, alleEingehend: true, loreGrund: loreAnlass })!;
    expect(a.eingehend.length).toBeGreaterThan(16);
    for (const z of a.eingehend) {
      const grund = loreAnlass(z.spielerId, calen)!;
      expect(z.anlass, z.spielerId).toContain(grund);
      // Aus der anderen Akte derselbe Grund, als eigene Sicht.
      const dort = beziehungenAnzeigeFuer(gs, z.spielerId, { maxJeSeite: 8, loreGrund: loreAnlass })!;
      expect([...dort.freunde, ...dort.rivalen].find((x) => x.spielerId === calen)?.anlass).toContain(grund);
    }
    // Ohne Quelldatei (laedt noch) steht kein Ersatz-Satz da, als waere die Beziehung im Spiel entstanden.
    const laedt = beziehungenAnzeigeFuer(gs, calen, { loreGrund: "laedt" })!;
    expect(laedt.eingehend.map((z) => z.anlass).join(" ")).not.toContain("in den Spielen entstanden");
  });

  it("jede Stufe hat eine Narbe und uebersteht Saisonwechsel", () => {
    for (const w of Object.values(LORE_STUFE_WERTE)) expect(w.narbe).not.toBe(0);
    let stand = ergaenzeLoreBeziehungen(null);
    const vorher = Object.values(stand.von).reduce((s, z) => s + Object.keys(z).length, 0);
    for (let i = 0; i < 6; i += 1) stand = verblasseSpielerBeziehungen(stand)!;
    expect(Object.values(stand.von).reduce((s, z) => s + Object.keys(z).length, 0)).toBe(vorher);
  });

  it("Nachtrag ueberschreibt nichts und ist beim zweiten Mal wirkungslos", () => {
    const kiti = idVon("Kiti");
    const kati = idVon("Kati");
    const gewachsen = bucheBeziehung(null, kiti, kati, { laufend: -50 });
    const einmal = ergaenzeLoreBeziehungen(gewachsen);
    expect(einmal.von[kiti]![kati]).toEqual(gewachsen.von[kiti]![kati]);
    expect(ergaenzeLoreBeziehungen(einmal)).toEqual(einmal);
  });
});

describe("Stempel", () => {
  afterEach(() => {
    delete process.env.OLY_LORE_BEZIEHUNGEN;
  });
  const spiel = () => ({
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players: [...spielerIds].map((id) => ({ id })),
  }) as never as Parameters<typeof stempleLoreBeziehungenNeuesSpiel>[0];

  it("neues Spiel: mit Lore, Rueckweg alt: ohne", () => {
    const neu = stempleLoreBeziehungenNeuesSpiel(spiel());
    expect(neu.seasonState!.loreBeziehungen).toEqual({ seasonId: "season-1", nachgetragen: false, quellen: loreQuellen() });
    expect(stempleLoreBeziehungenNeuesSpiel(neu)).toBe(neu);
    expect(beziehungFuer(neu.seasonState!.spielerBeziehungen, idVon("Leona"), idVon("Gabriel"))).toBe(65);
    process.env.OLY_LORE_BEZIEHUNGEN = "alt";
    expect(stempleLoreBeziehungenNeuesSpiel(spiel()).seasonState!.spielerBeziehungen).toBeUndefined();
  });

  const saison = (id: string) => ({ ...(spiel() as object), season: { id, matchdayIds: ["md-1"] }, seasonState: { seasonId: id, matchdayResults: [] } }) as never as ReturnType<typeof spiel>;

  it("laufendes Spiel in Saison 1: kommt beim Laden dazu, nur einmal, ohne Vorhandenes zu ueberschreiben; alt: nicht", () => {
    const gs = spiel();
    const leona = idVon("Leona");
    const gabriel = idVon("Gabriel");
    gs.seasonState!.spielerBeziehungen = { version: 1, von: { [leona]: { [gabriel]: { laufend: -30, narbe: 0 } } } };
    const nach = trageLoreBeziehungenNach(gs);
    expect(nach.seasonState!.loreBeziehungen?.nachgetragen).toBe(true);
    expect(beziehungFuer(nach.seasonState!.spielerBeziehungen, leona, gabriel)).toBe(-30);
    expect(beziehungFuer(nach.seasonState!.spielerBeziehungen, gabriel, leona)).not.toBe(0);
    // Das Gesamtnetz kommt nicht von selbst in laufende Spiele.
    expect(nach.seasonState!.loreBeziehungen!.quellen).toEqual(loreQuellen().filter((q) => q !== LORE_QUELLE_NETZ));
    expect(trageLoreBeziehungenNach(nach)).toBe(nach);
    process.env.OLY_LORE_BEZIEHUNGEN = "nachtragen";
    const mitNetz = trageLoreBeziehungenNach(nach);
    expect(mitNetz.seasonState!.loreBeziehungen!.quellen).toEqual(loreQuellen());
    expect(beziehungFuer(mitNetz.seasonState!.spielerBeziehungen, leona, gabriel)).toBe(-30);
    process.env.OLY_LORE_BEZIEHUNGEN = "alt";
    expect(trageLoreBeziehungenNach(gs)).toBe(gs);
  });

  it("laufendes Spiel ab Saison 2: nur mit nachtragen", () => {
    const gs = saison("season-2");
    expect(trageLoreBeziehungenNach(gs)).toBe(gs);
    expect(trageLoreBeziehungenNach(saison("season-11"))).not.toHaveProperty("seasonState.loreBeziehungen");
    process.env.OLY_LORE_BEZIEHUNGEN = "nachtragen";
    const nach = trageLoreBeziehungenNach(gs);
    expect(nach.seasonState!.loreBeziehungen?.nachgetragen).toBe(true);
    // Eine neue Lieferung kommt nach, schon Gebuchtes bleibt.
    const alt = { ...nach, seasonState: { ...nach.seasonState!, spielerBeziehungen: null, loreBeziehungen: { seasonId: "season-2", nachgetragen: true, quellen: ["chris"] } } };
    const mehr = trageLoreBeziehungenNach(alt);
    expect(mehr.seasonState!.loreBeziehungen!.quellen).toEqual(loreQuellen());
    expect(beziehungFuer(mehr.seasonState!.spielerBeziehungen, idVon("Leona"), idVon("Gabriel"))).toBe(0);
  });
});
