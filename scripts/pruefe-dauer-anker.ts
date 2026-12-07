// ===================================================================================
// DAUER NACH KADERGROESSE (30.11.): PRUEFT DIE ANKER. Je Disziplin und k die PP-Verteilung der Spieler (C2, ungedeckelt) mit der
// Regel "alt" (Referenz-Blockzahl, kein Faktor) gegen "neu" (Blockzahl nach k, mit Faktor) auf denselben Kadern/Saaten:
// (Andere Saaten als die Messung der Faktoren: saat0 424242.) Mittel und p90 der PP duerfen sich kaum unterscheiden, sonst stehen die Anker falsch (Roh-Summen auf anderer Skala als die Referenz).
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt npx tsx scripts/pruefe-dauer-anker.ts [spiele=24]
// ===================================================================================
import path from "node:path";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ppFuerArenaBoxscoreEintrag } from "../lib/resolve/arena-pp-referenz";
import { dauerWertFaktor, DAUER_FAKTOR_SCHLUESSEL } from "../lib/resolve/dauer-nach-kadergroesse";

const SPIELE = Number(process.argv[2] ?? 24);
const NUR = process.argv.slice(3);
const WURZEL = path.resolve(__dirname, "..");
const fam = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!fam) throw new Error("Kader-Familie fehlt");
const quantil = (arr: number[], p: number) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo]! + (s[Math.min(lo + 1, s.length - 1)]! - s[lo]!) * (i - lo); };
const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

async function main() {
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m: string) => (window as never as { __arena: { formModusMessung: (x: string) => void } }).__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  let schlecht = 0;
  // 01.12.: dazu i-spy, breaking, breaking-gauntlet (dort heisst "alt" die Regel "neu" vom 30.11., "neu" die Regel "neu2"; der Gauntlet rechnet im Motor mit dem Format-Hebel).
  for (const schluessel of DAUER_FAKTOR_SCHLUESSEL.filter((x) => NUR.length === 0 || NUR.includes(x))) {
    const d: string = schluessel === "breaking-gauntlet" ? "breaking" : schluessel === "tennis-neu2" ? "tennis" : schluessel;
    const neu2 = schluessel === "i-spy" || schluessel === "breaking" || schluessel === "breaking-gauntlet";
    const gauntlet = schluessel === "breaking-gauntlet";
    for (const k of [2, 3, 4, 5, 6]) {
      const werte = async (regelRoh: string) => {
        // tennis-neu2 (07.12.): "alt" gegen "neu2" (Wurfstreuung nur unter neu2).
        const regel = neu2 ? (regelRoh === "alt" ? "neu" : "neu2") : schluessel === "tennis-neu2" ? (regelRoh === "alt" ? "alt" : "neu2") : regelRoh;
        return (await seite.evaluate(({ d, k, regel, n, familie, gauntlet }: { d: string; k: number; regel: string; n: number; familie: unknown; gauntlet: boolean }) => {
          const A = (window as never as { __arena: { dauerBloecke: (r: unknown) => void; disziplinProbe: (d: string, o: unknown) => { varianten?: Array<{ spiele: Array<{ teilnehmer: Array<{ wert: number }> }> }>; spiele: Array<{ teilnehmer: Array<{ wert: number }> }> } } }).__arena;
          A.dauerBloecke(regel);
          if (gauntlet) (A as never as { breakingFormat: (x: unknown) => void }).breakingFormat("gauntlet");
          try {
            const x = A.disziplinProbe(d, { n, kaderFamilie: familie, jeSeite: k, saat0: 424242 });
            const alle = x.varianten ? x.varianten.flatMap((v) => v.spiele) : x.spiele;
            return alle.flatMap((s) => s.teilnehmer.map((t) => t.wert));
          } finally { A.dauerBloecke(null); if (gauntlet) (A as never as { breakingFormat: (x: unknown) => void }).breakingFormat(null); }
        }, { d, k, regel, n: SPIELE, familie: fam!.familie, gauntlet })) as number[];
      };
      const f = dauerWertFaktor(schluessel, k)!;
      const pp = (w: number[], faktor: boolean) => w.map((x) => ppFuerArenaBoxscoreEintrag({ disciplineId: d, wert: x, playerCount: k, ppSkala: "an", regel: gauntlet ? "alt" : "neu", deckel: false, ...(faktor ? { dauerFaktor: f } : {}) }));
      const alt = pp(await werte("alt"), false), neu = pp(await werte("neu"), true), neuOhne = pp(await werte("neu"), false);
      const dm = mittel(neu) - mittel(alt), d90 = quantil(neu, 0.9) - quantil(alt, 0.9);
      const rohM = mittel(neuOhne) - mittel(alt);
      const ok = Math.abs(dm) <= 0.3 && Math.abs(d90) <= 0.5;
      if (!ok) schlecht += 1;
      console.log(`${schluessel.padEnd(17)} k=${k}  PP-Mittel alt ${mittel(alt).toFixed(2)} neu ${mittel(neu).toFixed(2)} (ohne Faktor ${mittel(neuOhne).toFixed(2)}, ${rohM >= 0 ? "+" : ""}${rohM.toFixed(2)})  p90 alt ${quantil(alt, 0.9).toFixed(2)} neu ${quantil(neu, 0.9).toFixed(2)}  ${ok ? "ok" : "ABWEICHUNG"}`);
    }
  }
  seite.schliessen();
  console.log(schlecht === 0 ? "ANKER STIMMEN" : `${schlecht} Zeilen ausserhalb der Toleranz`);
  process.exit(schlecht === 0 ? 0 : 1);
}
void main();
