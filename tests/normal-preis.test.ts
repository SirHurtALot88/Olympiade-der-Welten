/**
 * NORMALPREIS (22.12., Stempel `normalPreis`): Grundpreis = Marktwert, auslaufender Vertrag drueckt, KI zahlt im letzten Jahr kaum mehr, Aufschlag nur fuer wichtige Spieler.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LETZTES_JAHR, letztesJahrGebot } from "@/lib/ai/kaeufer-einstieg";
import { NORMAL_VERTRAG_STUETZEN, abloeseVertragFaktor, preisGruende } from "@/lib/market/abloese-modell";
import { preisMitAufschlagNormal, wichtigkeitFaktor } from "@/lib/market/spieler-wichtigkeit";
import { normalPreisAktivFuer, stempleNormalPreis, stempleNormalPreisNeuesSpiel } from "@/lib/resolve/normal-preis";

const ENV = ["OLY_NORMALPREIS", "NEXT_PUBLIC_OLY_NORMALPREIS"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

const spiel = () => ({ season: { id: "season-1", currentMatchday: 1, matchdayIds: ["md-1", "md-2"] }, seasonState: { seasonId: "season-1" } }) as never;

describe("Vertragslage", () => {
  it("ab zwei Saisons voll, Beginn letztes Jahr 75 %, Saisonmitte 50 %, weich dazwischen", () => {
    const f = (rest: number) => abloeseVertragFaktor(rest, NORMAL_VERTRAG_STUETZEN);
    expect([f(3), f(2), f(1), f(0.5), f(0)]).toEqual([1, 1, 0.75, 0.5, 0]);
    expect(f(1.5)).toBeCloseTo(0.875, 6);
  });

  it("nennt nur Abweichungen als Gruende mit Prozent", () => {
    const gruende = preisGruende({ restSaisons: 0.5, faktoren: { bracket: 1, vertrag: 0.5, abgabedruck: 1, nachfrage: 1, wechselwunsch: 0.93 } });
    expect(gruende.map((g) => [g.art, g.prozent])).toEqual([["vertrag", -50], ["wechselwunsch", -7]]);
  });
});

describe("Aufschlag auf den Normalpreis", () => {
  const d = { willAbgeben: false, saisonziel: false, restSaisons: 1, wechsel: "keiner", kasse: "normal" } as never;

  it("Ergaenzung kostet den Normalpreis, wer abgeben will verlangt keinen Aufschlag", () => {
    expect(wichtigkeitFaktor("ergaenzung", d, true)).toBe(1);
    expect(wichtigkeitFaktor("leistungstraeger", { ...(d as object), willAbgeben: true } as never, true)).toBe(1);
    expect(wichtigkeitFaktor("leistungstraeger", d, true)).toBeGreaterThan(wichtigkeitFaktor("stamm", d, true));
  });

  it("bei Stamm und Leistungstraeger sitzt er auf dem Marktwert, bei den anderen auf dem gedrueckten Grundpreis", () => {
    expect(preisMitAufschlagNormal(15, 30, { stufe: "leistungstraeger", faktor: 2 }, 30)).toBe(45);
    expect(preisMitAufschlagNormal(15, 30, { stufe: "rotation", faktor: 1.1 }, 30)).toBeCloseTo(16.5, 2);
  });
});

describe("Kaeufer im letzten Vertragsjahr", () => {
  const gebot = { teamId: "K1", playerId: "p1", besitzerTeamId: "V1", betrag: 24, richtpreis: 10, marktwert: 20, zahlungsbereitschaft: 30, ueberWert: true } as never;

  it("bremst an den Grundpreis, mit kleinem Aufschlag nur bei Dringlichkeit", () => {
    const ruhig = letztesJahrGebot(gebot, { grundpreis: 10, dringend: false });
    const dringend = letztesJahrGebot(gebot, { grundpreis: 10, dringend: true });
    expect(ruhig.betrag).toBeLessThan(11);
    expect(dringend.betrag).toBeGreaterThan(ruhig.betrag);
    expect(dringend.betrag).toBeLessThan(10 * (1 + LETZTES_JAHR.aufschlagDringend) + 1);
    expect(ruhig.ueberWert).toBeUndefined();
  });
});

describe("Stempel", () => {
  it("gilt nur fuer neu angelegte Spiele und laesst alte Staende alt", () => {
    expect(normalPreisAktivFuer(stempleNormalPreis(spiel()))).toBe(false);
    expect(normalPreisAktivFuer(stempleNormalPreisNeuesSpiel(spiel()))).toBe(true);
    process.env["OLY_NORMALPREIS"] = "alt-sofort";
    expect(normalPreisAktivFuer(stempleNormalPreisNeuesSpiel(spiel()))).toBe(false);
  });
});
