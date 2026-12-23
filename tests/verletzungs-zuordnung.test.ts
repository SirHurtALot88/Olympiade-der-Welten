/**
 * Verletzungs-Katalog je Disziplin (Stempel `verletzungsKatalog`): jede der 20 Disziplinen zieht nur passende Verletzungen, die Quote (ob, wie schwer, wie lange) bleibt gleich,
 * nichts ohne Moment im Spiel wird gezogen.
 */
import { describe, expect, it } from "vitest";
import { ARTEN } from "@/lib/verletzung/verletzungs-arten";
import { DIAGNOSEN, diagnoseMitName, ZUSATZ_DIAGNOSEN } from "@/lib/verletzung/verletzungs-diagnosen";
import { GEFAHR_STUFE_JE_DISZIPLIN, SCHWERE, SCHWEREN } from "@/lib/verletzung/verletzungs-tabelle";
import { ALLGEMEINE_UNFAELLE, VORFAELLE } from "@/lib/verletzung/verletzungs-vorfaelle";
import { wuerfleEinsatzVerletzung, type EinsatzWurfEingabe } from "@/lib/verletzung/verletzungs-wurf";
import { ausloeserFuer, GESPERRTE_NAMEN, KATALOG_MISCHUNG, passendeDiagnosen, zieheImKatalog, ZUSATZ_ANTEILE } from "@/lib/verletzung/verletzungs-zuordnung";

const DISZIPLINEN = Object.keys(GEFAHR_STUFE_JE_DISZIPLIN);
const ALLE = [...Object.values(DIAGNOSEN), ...Object.values(ZUSATZ_DIAGNOSEN)].flatMap((je) => Object.values(je).flat());

/** Alles, was eine Disziplin ueberhaupt ziehen kann (jede Art, Schwere und Dauer). */
function ziehbar(disziplinId: string): Set<string> {
  const namen = new Set<string>();
  for (const [art] of KATALOG_MISCHUNG[disziplinId]!) {
    for (const schwere of SCHWEREN) {
      for (let dauer = SCHWERE[schwere].dauerMin; dauer <= SCHWERE[schwere].dauerMax; dauer += 1) {
        for (const e of passendeDiagnosen(disziplinId, art, schwere, dauer)) namen.add(e.name);
      }
    }
  }
  return namen;
}

function eingabe(i: number, disziplinId: string, katalog: "alt" | "neu"): EinsatzWurfEingabe {
  return { saveId: "s", seasonId: "season-1", matchdayId: "md-1", playerId: `p-${i}`, seite: "d1", disziplinId, health: 50, erschoepfung: 50, alter: 30, katalog };
}

describe("Verletzungs-Katalog je Disziplin", () => {
  it("alle 20 Disziplinen haben eine Mischung mit Summe 1", () => {
    expect(Object.keys(KATALOG_MISCHUNG).sort()).toEqual([...DISZIPLINEN].sort());
    for (const id of DISZIPLINEN) {
      expect(KATALOG_MISCHUNG[id]!.reduce((s, [, a]) => s + a, 0), id).toBeCloseTo(1, 10);
      for (const [art, anteil] of KATALOG_MISCHUNG[id]!) {
        expect(ARTEN[art]).toBeDefined();
        expect(anteil).toBeGreaterThan(0);
      }
    }
    for (const id of Object.keys(ZUSATZ_ANTEILE)) expect(DISZIPLINEN).toContain(id);
  });

  it("jede Schwere und Dauer findet in jeder Disziplin einen passenden Namen", () => {
    for (const id of DISZIPLINEN) {
      for (const schwere of SCHWEREN) {
        for (let dauer = SCHWERE[schwere].dauerMin; dauer <= SCHWERE[schwere].dauerMax; dauer += 1) {
          for (const u of [0, 0.37, 0.999999]) {
            const wurf = zieheImKatalog({ disziplinId: id, schwere, dauer }, u, u);
            expect(wurf, `${id}/${schwere}/${dauer}`).not.toBeNull();
            const passend = passendeDiagnosen(id, wurf!.art, schwere, dauer);
            expect(passend.map((e) => e.name)).toContain(wurf!.diagnose);
            for (const e of passend) {
              if (e.nur) expect(e.nur, `${id}: ${e.name}`).toContain(id);
              expect(e.gesperrt?.[id], `${id}: ${e.name}`).toBeUndefined();
              expect(GESPERRTE_NAMEN[e.name]?.[id], `${id}: ${e.name}`).toBeUndefined();
            }
          }
        }
      }
    }
  });

  it("Stichproben: typische Faelle sind drin, unpassende nicht", () => {
    expect(ziehbar("tdm")).toContain("Durchstochener Fuß");
    expect(ziehbar("tdm")).toContain("Abgetrenntes Fingerglied");
    expect(ziehbar("time-trial")).toContain("Schlüsselbeinbruch");
    expect(ziehbar("time-trial")).not.toContain("Schulterprellung");
    expect(ziehbar("staffel")).toContain("Gehirnerschütterung");
    expect(ziehbar("staffel")).not.toContain("Koma nach Kopftreffer");
    expect(ziehbar("hockey")).toContain("Ausgeschlagene Zähne");
    expect(ziehbar("fechten")).toContain("Totale Versagensangst");
    expect(ziehbar("climbing")).toContain("Verbrannte Handflächen vom Seil");
    expect(ziehbar("gewichtheben")).toContain("Gequetschter Fuß");
    expect(ziehbar("wettessen")).not.toContain("Knöchelbruch");
    expect(ziehbar("breaking")).not.toContain("Umgeknickter Knöchel");
  });

  it("nichts ohne Moment im Spiel: Hai, Feuer, Pech und Co. werden nirgends gezogen, sind aber angelegt", () => {
    const gesperrtUeberall = ["Bissspuren am Hintern", "Haibiss in die Wade", "Tiefer Haibiss am Arm", "Vom Hai zerfetztes Bein", "Angesengte Haut", "Brandwunden", "Verbrühungen durch heißes Pech", "Schwere Verbrennungen an den Beinen", "Zerkratzte Arme und Beine", "Klingeln im Ohr", "Vom Essen gebissen", "Gabelstich im Handrücken", "Verätzter Rachen"];
    const alle = new Set(DISZIPLINEN.flatMap((id) => [...ziehbar(id)]));
    for (const name of gesperrtUeberall) {
      expect(diagnoseMitName(name), name).not.toBeNull();
      expect(alle.has(name), name).toBe(false);
    }
    expect(ziehbar("mini-dm")).not.toContain("Durchstochener Fuß");
  });

  it("Augen: keine Saeure ohne Saeure-Moment, kein Schlag oder Stich am Schachbrett", () => {
    for (const id of DISZIPLINEN) expect(ziehbar(id), id).not.toContain("Verätztes Auge");
    for (const name of ["Blaues Auge", "Aufgeplatzte Augenbraue", "Augapfelprellung", "Zugeschwollenes Auge", "Hornhautverletzung", "Bindehautriss", "Augenhöhlenbruch", "Durchstochenes Auge", "Zertrümmerte Augenhöhle"]) {
      expect(ziehbar("speed-schach"), name).not.toContain(name);
    }
    expect(ziehbar("i-spy")).not.toContain("Durchstochenes Auge");
    expect(ziehbar("i-spy")).not.toContain("Zertrümmerte Augenhöhle");
    expect(ziehbar("fechten")).toContain("Durchstochenes Auge");
    expect(ziehbar("speed-schach")).toContain("Gereizte Augen nach Dauerblick");
  });

  it("jeder gesperrte Name laesst sich freischalten: die Disziplin zieht das Koerperteil schon", () => {
    for (const [art, je] of Object.entries(ZUSATZ_DIAGNOSEN)) {
      for (const e of Object.values(je).flat()) {
        for (const id of [...Object.keys(e.gesperrt ?? {}), ...(e.nur ?? [])]) expect(KATALOG_MISCHUNG[id]!.map(([a]) => a), `${id}: ${e.name}`).toContain(art);
      }
    }
  });

  it("Namen sind eindeutig, liegen in ihrer Schwere, und die Vorfall-Liste nennt nur bekannte Namen", () => {
    expect(new Set(ALLE.map((e) => e.name)).size).toBe(ALLE.length);
    for (const je of Object.values(ZUSATZ_DIAGNOSEN)) {
      for (const schwere of SCHWEREN) {
        for (const e of je[schwere] ?? []) {
          expect(e.von).toBeGreaterThanOrEqual(SCHWERE[schwere].dauerMin);
          expect(e.bis).toBeLessThanOrEqual(SCHWERE[schwere].dauerMax);
        }
      }
    }
    expect(Object.keys(VORFAELLE).sort()).toEqual([...DISZIPLINEN].sort());
    for (const v of [...ALLGEMEINE_UNFAELLE, ...Object.values(VORFAELLE).flat()]) expect(diagnoseMitName(v.name), v.name).not.toBeNull();
    expect(ausloeserFuer("tdm", "Durchstochener Fuß")).toBe("falle");
    expect(ausloeserFuer("spurt", "Geprellter Zeh")).toBe("eigener_fehler");
  });

  it("Quote unveraendert: ob, wie schwer und wie lange ist mit und ohne Katalog gleich", () => {
    for (const id of DISZIPLINEN) {
      let treffer = 0;
      for (let i = 0; i < 4000; i += 1) {
        const alt = wuerfleEinsatzVerletzung(eingabe(i, id, "alt"));
        const neu = wuerfleEinsatzVerletzung(eingabe(i, id, "neu"));
        expect(neu.verletzt).toBe(alt.verletzt);
        expect(neu.risikoProzent).toBe(alt.risikoProzent);
        if (alt.verletzt && neu.verletzt) {
          treffer += 1;
          expect([neu.schwere, neu.dauer, neu.moment]).toEqual([alt.schwere, alt.dauer, alt.moment]);
          expect(ziehbar(id).has(neu.diagnose), `${id}: ${neu.diagnose}`).toBe(true);
          expect(KATALOG_MISCHUNG[id]!.map(([a]) => a)).toContain(neu.art);
        }
      }
      if (GEFAHR_STUFE_JE_DISZIPLIN[id] !== "niedrig") expect(treffer, id).toBeGreaterThan(50);
    }
  });
});
