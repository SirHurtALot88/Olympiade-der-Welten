/**
 * RECHENMODELL dynamische Gehaltsquote, rollierend (21.12.): kein Saisonlauf, nur die reine Funktion `berechneQuote` aus `lib/finance/vorstand-quote-dynamisch.ts`.
 * Aufruf: `npx tsx scripts/rechne-vorstand-quote.ts` (druckt Tabellen fuer den Bericht).
 * Annahmen: Das Team gibt IMMER das ganze Gehalt des Rahmens aus (Worst Case); der Rahmen gilt sofort (keine laufenden Vertraege, die den Abbau bremsen);
 * Ablöse gibt es nur in der Variante "Transfer", dann aus dem Rest des Polsters (Polster minus Gehaltsreserve) zu Quote 1,0.
 * Ergebnis je Saison = feste + Puffer - Gehalt - Unterhalt (Kassenaenderung ohne Transfers); Aufsteiger-Saison per Schalter.
 */
import { berechneQuote, polsterAnteilFuerHaltung, haltungFuer, UNTERHALT_ANTEIL } from "@/lib/finance/vorstand-quote-dynamisch";
import { berechneKiRuecklage } from "@/lib/finance/ki-ruecklage";

type Szenario = {
  name: string;
  feste: number;
  puffer: number;
  kasseStart: number;
  vertrauen: number;
  finanzwert: number;
  ehrgeiz: number;
  /** Sonderregel-Team (Cash Creators). */
  sonderAngriff?: boolean;
  /** Je Saison: Faktor auf feste Einnahmen und Puffer (Verlauf gut/schlecht), Welt, Aufsteiger-Saison, Ablöse-Ausgabe aus dem Rest des Polsters (Anteil 0 bis 1). */
  verlauf: { feste: number; puffer: number; welt?: number; aufsteiger?: boolean; ablöseAnteil?: number }[];
};

function lauf(s: Szenario) {
  console.log(`\n### ${s.name}`);
  console.log("| Saison | feste | Kasse | Rücklage | Polster | Anteil | Quote | Grund + Bonus | Gehalt | Reserve | Ablöse | Ergebnis | Kasse danach |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  let kasse = s.kasseStart;
  let quote = 100;
  let grundV = 100;
  let boostV = 0;
  let wuchtV = false;
  let vorKasse: number | null = null;
  let vorFeste: number | null = null;
  let vertrauen = s.vertrauen;
  s.verlauf.forEach((v, i) => {
    const feste = s.feste * v.feste;
    const puffer = s.puffer * v.puffer;
    const ruecklage = berechneKiRuecklage({ finances: s.finanzwert, budget: 0, zielgehalt: feste, saison: 2, faktor: 0.75 }).ruecklage;
    const polster = kasse - ruecklage;
    // Betriebsergebnis der Vorsaison ohne Ablösen (Modell: Ablösen sind hier schon aus kasse herausgerechnet)
    const be = vorKasse == null ? null : kasse - vorKasse + (boostV / 100) * (vorFeste ?? 0);
    const q = berechneQuote({
      vertrauen, polsterC: polster, zielgehalt: feste, betriebsergebnisC: be, finanzwert: s.finanzwert, ehrgeiz: s.ehrgeiz, weltFaktor: v.welt ?? 1, feste, planbar: feste + puffer,
      festeVorjahr: vorFeste, quoteVorher: quote, grundVorher: grundV, boostVorher: boostV, wuchtVorher: wuchtV, aufsteiger: v.aufsteiger === true, sonderAngriff: s.sonderAngriff === true,
    });
    const gehalt = (q.punkte / 100) * feste;
    const reserve = (q.boost / 100) * feste;
    const abloese = Math.max(0, polster - reserve) * (v.ablöseAnteil ?? 0);
    const ergebnis = feste + puffer - gehalt - UNTERHALT_ANTEIL * feste;
    const anteil = polsterAnteilFuerHaltung(haltungFuer(s.ehrgeiz, s.finanzwert));
    console.log(`| ${i + 2}${v.aufsteiger ? " (Aufsteiger)" : ""} | ${feste.toFixed(0)} | ${kasse.toFixed(0)} | ${ruecklage.toFixed(0)} | ${polster.toFixed(0)} | ${Math.round(anteil * 100)} % | **${q.punkte}** | ${q.grund} + ${q.boost}${q.wucht ? " (Angriff)" : ""} | ${gehalt.toFixed(0)} | ${reserve.toFixed(0)} | ${abloese.toFixed(0)} | ${ergebnis >= 0 ? "+" : ""}${ergebnis.toFixed(0)} | ${(kasse + ergebnis - abloese).toFixed(0)} |`);
    vorFeste = feste;
    quote = q.punkte;
    grundV = q.grund;
    boostV = q.boost;
    wuchtV = q.wucht;
    // Ablöse geht aus der Kasse, das Ergebnis (ohne Ablöse) kommt dazu; das Betriebsergebnis der Folgesaison rechnet ohne Ablöse.
    vorKasse = kasse - abloese;
    kasse = kasse + ergebnis - abloese;
    vertrauen = Math.min(10, Math.max(1, vertrauen + (ergebnis >= 0 ? 0.4 : ergebnis >= -0.08 * feste ? 0 : -1.2)));
  });
}

const gut = (n: number, f = 1.03) => Array.from({ length: n }, (_, i) => ({ feste: Math.pow(f, i), puffer: Math.pow(f, i) }));
const schlecht = (n: number) => Array.from({ length: n }, (_, i) => ({ feste: i >= 2 ? 0.85 : 1, puffer: i >= 2 ? 0.5 : 1, welt: i >= 2 ? 0.85 : 1 }));
const mitAbloese = (v: { feste: number; puffer: number; welt?: number; aufsteiger?: boolean }[], a: number) => v.map((x) => ({ ...x, ablöseAnteil: a }));

// 6 Saisons (Saison 2 bis 7)
lauf({ name: "L1 Liga 1, aggressiv (Ehrgeiz 8, Finanzwert 3), Kasse 80, guter Verlauf, keine Ablösen", feste: 80, puffer: 20, kasseStart: 80, vertrauen: 6, finanzwert: 3, ehrgeiz: 8, verlauf: gut(6) });
lauf({ name: "L2 Liga 1, aggressiv, Kasse 80, schlechter Verlauf (ab Saison 4 feste -15 %, Puffer -50 %)", feste: 80, puffer: 20, kasseStart: 80, vertrauen: 6, finanzwert: 3, ehrgeiz: 8, verlauf: schlecht(6) });
lauf({ name: "S1 Sicherheitsteam (Ehrgeiz 3, Finanzwert 8), Kasse 80, guter Verlauf", feste: 80, puffer: 20, kasseStart: 80, vertrauen: 6, finanzwert: 8, ehrgeiz: 3, verlauf: gut(6) });
lauf({ name: "S2 Sicherheitsteam, Kasse 80, schlechter Verlauf", feste: 80, puffer: 20, kasseStart: 80, vertrauen: 6, finanzwert: 8, ehrgeiz: 3, verlauf: schlecht(6) });
lauf({ sonderAngriff: true, name: "C1 Cash Creators (Ehrgeiz 2, Finanzwert 10), Kasse 110 (Polster ca. 1 Saison feste): Angriff, guter Verlauf", feste: 80, puffer: 20, kasseStart: 110, vertrauen: 6, finanzwert: 10, ehrgeiz: 2, verlauf: gut(6) });
lauf({ sonderAngriff: true, name: "C2 Cash Creators, Kasse 110, schlechter Verlauf", feste: 80, puffer: 20, kasseStart: 110, vertrauen: 6, finanzwert: 10, ehrgeiz: 2, verlauf: schlecht(6) });
lauf({ sonderAngriff: true, name: "C3 Cash Creators, Kasse 40 (kein großes Polster): wie Sicherheit", feste: 80, puffer: 20, kasseStart: 40, vertrauen: 6, finanzwert: 10, ehrgeiz: 2, verlauf: gut(6) });
lauf({ name: "K1 Liga 2 (Chris' Fall): Grundbudget 30, Polster 80 (Kasse 90), normal, guter Verlauf", feste: 30, puffer: 12, kasseStart: 90, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, verlauf: gut(6) });
lauf({ name: "K2 Liga 2, Kasse 90, schlechter Verlauf", feste: 30, puffer: 12, kasseStart: 90, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, verlauf: schlecht(6) });
lauf({ name: "K3 Liga 2, Kasse 30 (kleines Polster), gut", feste: 30, puffer: 12, kasseStart: 30, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, verlauf: gut(6) });
const aufst = gut(6);
aufst[0] = { ...aufst[0]!, aufsteiger: true } as typeof aufst[0] & { aufsteiger: boolean };
lauf({ name: "A Aufsteiger, normale Haltung, Kasse 60, Liga 1 mit 80 feste: im ersten Jahr 50 % statt 33 %", feste: 80, puffer: 20, kasseStart: 60, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, verlauf: aufst });
lauf({ name: "T Transfer-Variante: Liga 1 normal, Kasse 80, 60 % des Restpolsters jedes Jahr für Ablösen (ein Topf)", feste: 80, puffer: 20, kasseStart: 80, vertrauen: 5, finanzwert: 5, ehrgeiz: 5, verlauf: mitAbloese(gut(6), 0.6) });

console.log("\n### Rahmen nach Polster und Haltung (Liga 1: feste 80, Grundquote 100; Bonus = Anteil × Polster, höchstens Grundbudget noch einmal)");
console.log("| Polster | aggressiv 50 % | normal 33 % | Sicherheit 15 % |");
console.log("|---|---|---|---|");
for (const p of [0, 10, 20, 40, 60, 80, 120]) {
  const z = [0.5, 0.33, 0.15].map((a) => {
    const bonus = Math.min(a * p, 80);
    return `+${bonus.toFixed(0)} = ${(80 + bonus).toFixed(0)} (${Math.round(((80 + bonus) / 80) * 100)} %)`;
  });
  console.log(`| ${p} | ${z.join(" | ")} |`);
}
