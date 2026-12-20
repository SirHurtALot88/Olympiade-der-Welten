/**
 * TABELLEN AUS DER MESSUNG AM ECHTEN SPIELSTAND (20.12.): liest `daten.json` (erzeugt von `scripts/messe-sponsor-nach-rang-am-abbild.ts`) und schreibt
 * `tabellen-echt.md` mit den Einnahmen je Team nach Erwartungsrang und nach aktuellem Tabellenrang, getrennt nach Liga 1 und 2.
 *
 *   npx tsx scripts/wirtschafts-benchmark/sponsor-echt-tabellen.ts [daten.json] [tabellen-echt.md]
 */
import fs from "node:fs";

const [, , datei = "/mnt/project-files/wirtschafts-benchmark/sponsor-echt-20-12/daten.json", ziel = "/mnt/project-files/wirtschafts-benchmark/sponsor-echt-20-12/tabellen-echt.md"] = process.argv;
type T = {
  teamId: string; name: string; liga: 1 | 2; n: number; rang: number | null; erwartungsrang: number;
  sponsor: { art?: string; sterne?: number; grund?: number; garantie?: number; beiRang1?: number; beiErwartung?: number; beiLetzter?: number; beiJetzt?: number | null; zielMax?: number };
  farben: string[]; tickets: { saisonHeute: number; jeHeimspielBeErw: number; heimspiele: number; dauerGeld: number; besucherBeErw: number; besucherBei1: number; besucherBeLetzter: number };
  marketing: number; gebaeude: number; medaillenPlan: number; kosten: number; fanbasis: number; plaetze: { steh: number; sitz: number; loge: number };
};
const d = JSON.parse(fs.readFileSync(datei, "utf8")) as { saveId: string; name: string; saison: string; spieltag: number; ligaFaktor: number; farbTopf: number[]; teams: T[] };
const f = (x: number, k = 1) => (Number.isFinite(x) ? x.toFixed(k) : "–");
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const gez = (t: T, rang: "erw" | "jetzt") => {
  const L = d.teams.filter((x) => x.liga === t.liga);
  const farbe = t.farben.reduce((s, fa) => s + d.farbTopf[t.liga - 1]! / Math.max(1, L.filter((x) => x.farben.includes(fa)).length), 0);
  const sp = rang === "erw" ? t.sponsor.beiErwartung ?? 0 : t.sponsor.beiJetzt ?? t.sponsor.beiErwartung ?? 0;
  const ziel = 0.5 * (t.sponsor.zielMax ?? 0);
  const tick = t.tickets.dauerGeld + t.tickets.heimspiele * t.tickets.jeHeimspielBeErw;
  const ein = sp + farbe + ziel + tick + t.marketing + t.gebaeude + t.medaillenPlan;
  return { grund: t.sponsor.grund ?? 0, garantie: t.sponsor.garantie ?? 0, sp, farbe, ziel, tick, mkt: t.marketing, med: t.medaillenPlan, ein, besucher: t.tickets.besucherBeErw };
};
const md: string[] = [
  `# Einnahmen im echten Spielstand nach Rang (${d.name}, ${d.saison}, nach ${d.spieltag - 1} gespielten Spieltagen)`,
  "",
  `Quelle: Abbild des Servers, Spielstand ${d.saveId}. Weltfaktor ${d.ligaFaktor}. Alles C je Saison hochgerechnet; Spalten: **Grund** = Grundbetrag des Hauptsponsors, **Garantie** = Mindestauszahlung der Vertragsart (Teil, der sicher kommt), **Sponsor** = Auszahlung der Vertragsart beim gewählten Rang, **Farbe** = Farb-Partner im Mittel (Topf ÷ Teilnehmer), **Ziel** = halber Höchstbetrag, **Tickets** = Dauerkarten + Heimspiele, **Marketing**, **Medaillen** = Plan, **Einnahmen** = Summe, **Kosten** = Gehälter + Unterhalt + Zins.`,
  "",
];
const PL = [1, 5, 10, 15, 20];
for (const rang of ["erw", "jetzt"] as const) {
  md.push(rang === "erw" ? "## A. Sortiert nach Erwartungsrang (Stärke der Mannschaft, Sponsor beim Erwartungsrang)" : "## B. Sortiert nach aktuellem Tabellenrang (Sponsor beim heutigen Platz; nach so wenigen Spielen noch sehr zufällig)", "");
  for (const liga of [1, 2] as const) {
    const L = d.teams.filter((t) => t.liga === liga).sort((a, b) => (rang === "erw" ? a.erwartungsrang - b.erwartungsrang : (a.rang ?? 99) - (b.rang ?? 99)));
    md.push(`### Liga ${liga}`, "", `| Platz | Team | Erw. | Tab. | Art (Sterne) | Grund | Garantie | Sponsor | Farbe | Ziel | Tickets | Besucher/Spiel | Marketing | Medaillen | **Einnahmen** | Kosten |`, "| ---: | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
    L.forEach((t, i) => {
      const g = gez(t, rang);
      md.push(`| ${i + 1} | ${t.name} | ${f(t.erwartungsrang, 0)} | ${t.rang ?? "–"} | ${t.sponsor.art ?? "–"} (${t.sponsor.sterne ?? "–"}) | ${f(g.grund)} | ${f(g.garantie)} | ${f(g.sp)} | ${f(g.farbe)} | ${f(g.ziel)} | ${f(g.tick)} | ${f(g.besucher, 0)} | ${f(g.mkt)} | ${f(g.med)} | **${f(g.ein)}** | ${f(t.kosten)} |`);
    });
    md.push("");
  }
  md.push("### Platz 1 / 5 / 10 / 15 / 20 und Verhältnis", "", "| Liga | Größe | " + PL.map((p) => `Pl. ${p}`).join(" | ") + " | 1 ÷ 20 | Ø Liga |", "| --- | --- | " + PL.map(() => "---:").join(" | ") + " | ---: | ---: |");
  for (const liga of [1, 2] as const) {
    const L = d.teams.filter((t) => t.liga === liga).sort((a, b) => (rang === "erw" ? a.erwartungsrang - b.erwartungsrang : (a.rang ?? 99) - (b.rang ?? 99)));
    for (const [titel, fn] of [["Grund", (t: T) => gez(t, rang).grund], ["Garantie", (t: T) => gez(t, rang).garantie], ["Sponsor gesamt", (t: T) => gez(t, rang).sp], ["Einnahmen", (t: T) => gez(t, rang).ein], ["Kosten", (t: T) => t.kosten]] as const) {
      const w = L.map(fn);
      md.push(`| ${liga} | ${titel} | ${PL.map((p) => f(w[p - 1]!)).join(" | ")} | ${f(w[0]! / w[19]!, 2)} | ${f(mean(w))} |`);
    }
  }
  md.push("");
}
md.push("## C. Liga 1 gegen Liga 2 (Mittel je Team)", "", "| Größe | Liga 1 | Liga 2 | Verhältnis |", "| --- | ---: | ---: | ---: |");
for (const [titel, fn] of [["Grund", (t: T) => gez(t, "erw").grund], ["Sponsor gesamt (bei Erwartung)", (t: T) => gez(t, "erw").sp], ["Einnahmen (bei Erwartung)", (t: T) => gez(t, "erw").ein], ["Kosten", (t: T) => t.kosten]] as const) {
  const a = mean(d.teams.filter((t) => t.liga === 1).map(fn));
  const b = mean(d.teams.filter((t) => t.liga === 2).map(fn));
  md.push(`| ${titel} | ${f(a)} | ${f(b)} | ${f(a / b, 2)} |`);
}
md.push("", "## D. Platzabhängiger Teil je Vertragsart (nur Sponsor, Rang 1 gegen letzter Rang)", "", "| Liga | Art | Teams | Auszahlung Rang 1 | Garantie | Rang 1 ÷ Garantie |", "| --- | --- | ---: | ---: | ---: | ---: |");
for (const liga of [1, 2] as const)
  for (const art of ["praemie", "leistung", "fest"]) {
    const w = d.teams.filter((t) => t.liga === liga && t.sponsor.art === art);
    if (!w.length) continue;
    md.push(`| ${liga} | ${art} | ${w.length} | ${f(mean(w.map((t) => t.sponsor.beiRang1 ?? 0)))} | ${f(mean(w.map((t) => t.sponsor.garantie ?? 0)))} | ${f(mean(w.map((t) => (t.sponsor.beiRang1 ?? 0) / Math.max(0.01, t.sponsor.garantie ?? 1))), 2)} |`);
  }
fs.writeFileSync(ziel, md.join("\n") + "\n");
console.log("geschrieben", ziel);
