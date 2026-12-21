/**
 * RECHENMODELL dynamische Gehaltsquote (21.12.): kein Saisonlauf, nur die reine Funktion `berechneQuote` aus `lib/finance/vorstand-quote-dynamisch.ts`.
 * Aufruf: `npx tsx scripts/rechne-vorstand-quote.ts` (druckt Tabellen fuer den Bericht). Annahme: das Team gibt IMMER das ganze Budget fuer Gehalt aus (Worst Case).
 */
import { berechneQuote, boostGrenzeFuer } from "@/lib/finance/vorstand-quote-dynamisch";
import { berechneKiRuecklage } from "@/lib/finance/ki-ruecklage";

type Szenario = { name: string; feste: number; puffer: number; kasseStart: number; vertrauen: number; finanzwert: number; ehrgeiz: number; welt: number[]; festeFaktor: number[]; pufferFaktor: number[] };
const UNTERHALT = 0.03; // Gebaeude-Unterhalt und Zinsen als Anteil der festen Einnahmen

function lauf(s: Szenario) {
  console.log(`\n### ${s.name}`);
  console.log("| Saison | feste | Puffer | Kasse | Rücklage | Polster | Quote | davon Grund + Boost | Ziel | Boost-Grenze | Gehalt | Ergebnis |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|");
  let kasse = s.kasseStart;
  let quote = 100;
  let grundV = 100;
  let boostV = 0;
  let vorKasse: number | null = null;
  let vorFeste: number | null = null;
  let vertrauen = s.vertrauen;
  for (let i = 0; i < s.welt.length; i++) {
    const feste = s.feste * s.festeFaktor[i]!;
    const puffer = s.puffer * s.pufferFaktor[i]!;
    const gehaltBasis = feste;
    const ruecklage = berechneKiRuecklage({ finances: s.finanzwert, budget: 0, zielgehalt: gehaltBasis, saison: 2, faktor: 0.75 }).ruecklage;
    const polster = kasse - ruecklage;
    const be = vorKasse == null ? null : kasse - vorKasse + (boostV / 100) * (vorFeste ?? 0);
    const q = berechneQuote({ vertrauen, polsterC: polster, zielgehalt: gehaltBasis, betriebsergebnisC: be, finanzwert: s.finanzwert, ehrgeiz: s.ehrgeiz, weltFaktor: s.welt[i]!, feste, planbar: feste + puffer, festeVorjahr: vorFeste, quoteVorher: quote, grundVorher: grundV, boostVorher: boostV });
    const gehalt = (q.punkte / 100) * feste;
    const ergebnis = feste + puffer - gehalt - UNTERHALT * feste;
    console.log(`| ${i + 2} | ${feste.toFixed(0)} | ${puffer.toFixed(0)} | ${kasse.toFixed(0)} | ${ruecklage.toFixed(0)} | ${polster.toFixed(0)} | **${q.punkte}** | ${q.grund} + ${q.boost} | ${q.ziel} | ${q.boostMax} | ${gehalt.toFixed(0)} | ${ergebnis >= 0 ? "+" : ""}${ergebnis.toFixed(0)} |`);
    vorKasse = kasse;
    vorFeste = feste;
    quote = q.punkte;
    grundV = q.grund;
    boostV = q.boost;
    kasse += ergebnis;
    // Vertrauen folgt grob dem Ergebnis: Gewinn hebt (+0,4), ein kleines Minus bis 8 % der festen Einnahmen (geplanter Boost-Verbrauch) laesst es stehen, ein groesseres senkt (-1,2). Modellannahme.
    vertrauen = Math.min(10, Math.max(1, vertrauen + (ergebnis >= 0 ? 0.4 : ergebnis >= -0.08 * feste ? 0 : -1.2)));
  }
}

const f5 = [1, 1, 1, 1, 1];
lauf({ name: "A Liga 1, viel Polster (Kasse 72, feste 80, Puffer 20, Vertrauen 6, ausgewogen)", feste: 80, puffer: 20, kasseStart: 72, vertrauen: 6, finanzwert: 5, ehrgeiz: 5, welt: [1, 1, 1, 1], festeFaktor: [1, 1, 1, 1], pufferFaktor: [1, 1, 1, 1] });
lauf({ name: "B Liga 1, wenig Polster (Kasse 17 = Rücklage plus 5)", feste: 80, puffer: 20, kasseStart: 17, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, welt: [1, 1, 1, 1], festeFaktor: [1, 1, 1, 1], pufferFaktor: [1, 1, 1, 1] });
lauf({ name: "C Liga 2, mittleres Polster (Kasse 15, feste 30, Puffer 12)", feste: 30, puffer: 12, kasseStart: 15, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, welt: [1, 1, 1, 1], festeFaktor: [1, 1, 1, 1], pufferFaktor: [1, 1, 1, 1] });
lauf({ name: "D Krise: Liga 1 reich, ab Saison 4 feste -25 %, Puffer -50 %, Welt 0,8", feste: 80, puffer: 20, kasseStart: 72, vertrauen: 6, finanzwert: 5, ehrgeiz: 7, welt: [1, 1.1, 0.8, 0.8, 0.9], festeFaktor: [1, 1, 1, 0.75, 0.75], pufferFaktor: [1, 1, 1, 0.5, 0.5] });
lauf({ name: "E Mavericks: drängender GM, ehrgeizig, Kasse 62", feste: 80, puffer: 20, kasseStart: 62, vertrauen: 5.5, finanzwert: 3, ehrgeiz: 8, welt: [1, 1, 1, 1], festeFaktor: [1, 1, 1, 1], pufferFaktor: [1, 1, 1, 1] });
console.log("\n### Höchste Quote nach Polster und Grundquote (Liga 1: feste 80, Puffer 20; Liga 2: feste 30, Puffer 12)");
console.log("| Polster | G 100 Liga 1 | Gehalt max | G 90 Liga 1 | Gehalt max | G 100 Liga 2 | Gehalt max |");
console.log("|---|---|---|---|---|---|---|");
for (const p of [-5, 0, 10, 20, 30, 45, 60, 80]) {
  const a = boostGrenzeFuer(100, 80, 100, p);
  const c = boostGrenzeFuer(90, 80, 100, p);
  const b = boostGrenzeFuer(100, 30, 42, p);
  console.log(`| ${p} | ${a.toFixed(0)} % | ${((a / 100) * 80).toFixed(0)} | ${c.toFixed(0)} % | ${((c / 100) * 80).toFixed(0)} | ${b.toFixed(0)} % | ${((b / 100) * 30).toFixed(0)} |`);
}
void f5;
