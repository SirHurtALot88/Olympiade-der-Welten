/**
 * KASSE EINES DURCHSCHNITTSTEAMS GEGEN WELTFAKTOR (Chris, 20.12.): zehn ruhige Jahre (Faktor 1), dann ein Jahr mit Faktor F (und optional 4 Jahre in Folge).
 *
 *   npx tsx scripts/wirtschafts-benchmark/kasse-jahr.ts [--seeds 3]
 *
 * Gibt Kasse je Team (Mittel der 200 Klubs und der 40 Teams der Olympiade), Einnahmen, Vermögen, Pleiten und Notkredite des Jahres aus. Nur Modell.
 */
import { fuehreBenchmarkAus, ladeSpielerliste } from "./modell";

const i = process.argv.indexOf("--seeds");
const seeds = Number(i >= 0 ? process.argv[i + 1] : 3);
const roh = ladeSpielerliste();
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

const ruhig = "1,1,1,1,1,1,1,1,1,1";
const fall = (name: string, muster: string, jahre: number) => {
  const l = Array.from({ length: seeds }, (_, s) => fuehreBenchmarkAus({ saisons: jahre, weltfaktor: muster, seed: 1 + s }, roh));
  const z = (n: number) => l.map((e) => e.zeilen[n - 1]!);
  const vor = 10;
  const ende = jahre;
  const kasseVor = mean(z(vor).map((r) => r.kasseSumme / 200));
  const kasseEnde = mean(z(ende).map((r) => r.kasseSumme / 200));
  const v = (r: ReturnType<typeof z>[number]) => r.vermoegen.vorSprung - r.vermoegen.anlagen;
  return {
    name,
    kasseVor,
    kasseEnde,
    kasseAend: (kasseEnde - kasseVor) / Math.max(1, ende - vor),
    einnahmen: mean(z(ende).map((r) => r.buchung.einn / 200)),
    einnahmenVor: mean(z(vor).map((r) => r.buchung.einn / 200)),
    vermWelt: mean(z(ende).map(v)) / mean(z(vor).map(v)) - 1,
    pleiten: mean(z(ende).map((r) => Object.values(r.ligen).reduce((a, q) => a + (q.pleiten ?? 0), 0))),
    notkredite: mean(z(ende).map((r) => Object.values(r.ligen).reduce((a, q) => a + q.notkredite, 0))),
    imMinus: mean(z(ende).map((r) => Object.values(r.ligen).reduce((a, q) => a + q.imMinus, 0))),
  };
};

const zeilen = [
  fall("1 Jahr 0,82", `${ruhig},0.82`, 11),
  fall("1 Jahr 0,90", `${ruhig},0.9`, 11),
  fall("1 Jahr 1,10", `${ruhig},1.1`, 11),
  fall("1 Jahr 1,24", `${ruhig},1.24`, 11),
  fall("4 Jahre 0,82", `${ruhig},0.82,0.82,0.82,0.82`, 14),
  fall("4 Jahre 1,24", `${ruhig},1.24,1.24,1.24,1.24`, 14),
];
console.log("| Fall | Kasse je Team vorher | Kasse je Team nach dem Jahr | Einnahmen je Team (Jahr) | Einnahmen vorher | Vermögen Welt | Pleiten | Notkredite | im Minus |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const r of zeilen) {
  console.log(`| ${r.name} | ${r.kasseVor.toFixed(1)} | ${r.kasseEnde.toFixed(1)} | ${r.einnahmen.toFixed(1)} | ${r.einnahmenVor.toFixed(1)} | ${(100 * r.vermWelt).toFixed(1)} % | ${r.pleiten.toFixed(2)} | ${r.notkredite.toFixed(2)} | ${r.imMinus.toFixed(1)} |`);
}
