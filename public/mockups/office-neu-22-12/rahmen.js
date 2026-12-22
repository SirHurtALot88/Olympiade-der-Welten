// MOCKUP, kein Spielcode. Vorschlag für den gemeinsamen Kopf und Rahmen ALLER Seiten (22.12.).
// Eine flache Zeile: Titel, Reiter der Seite, die vier Teamwerte (schmal, mit Auflistung im Hover), Spieltag, Suche, Weiter.
// Darunter füllt jede Seite ihre eigene Kachelreihe. Stand der Beispielwerte: Well Done, Saison 1, nach Spieltag 4 (wie in Chris' Bild).
const ICH = { id: "W-D", name: "Well Done", liga: 1, platz: 13, punkte: 7, bilanz: "1-1-2-4", manager: "Chris", saison: 1, spieltag: 4, spieltage: 20, kasse: 55.3 };

// Kader von Well Done: Namen, Klassen, Gehalt, Marktwert und Moral wie im Spielstand; Ablöse, Einsätze und Player Points sind Beispielwerte.
// g = Geschlecht für die Texte: Pronomen kommen immer aus dem Spieler, nie fest in den Satz geschrieben.
const KADER = [
  { n: "Amber", slug: "amber", kl: "Rogue", rasse: "Human", alter: 22, gehalt: 6.0, mw: 23.9, ovr: 84.6, moral: 72, form: 1, abl: 22.5, eins: 4, pp: 10.3, g: "w" },
  { n: "Elythra", slug: "elythra", kl: "Mage", rasse: "Construct", alter: 20, gehalt: 5.5, mw: 28.0, ovr: 80.8, moral: 61, form: 0, abl: 26.5, eins: 5, pp: 9.4, g: "w" },
  { n: "Lamayan", slug: "lamayan", kl: "Tactician", rasse: "Human", alter: 26, gehalt: 4.6, mw: 21.2, ovr: 60.8, moral: 71, form: 0, abl: 21.0, eins: 4, pp: 4.8, g: "m" },
  { n: "Runenhuhn", slug: "runenhuhn", kl: "Tactician", rasse: "Animal", alter: 27, gehalt: 4.0, mw: 18.4, ovr: 58.3, moral: 56, form: 0, abl: 19.0, eins: 3, pp: 2.2, g: "m" },
  { n: "Adam Tricky", slug: "adam-tricky", kl: "Rogue", rasse: "Human", alter: 26, gehalt: 3.3, mw: 11.6, ovr: 57.9, moral: 68, form: 0, abl: 12.3, eins: 3, pp: 2.4, g: "m" },
  { n: "Grolok Stonewhisper", slug: "grolok-stonewhisper", kl: "Tactician", rasse: "Orc", alter: 30, gehalt: 7.3, mw: 30.3, ovr: 55.5, moral: 63, form: 0, abl: 30.0, eins: 5, pp: 6.1, g: "m" },
  { n: "Dorga", slug: "dorga", kl: "Templar", rasse: "Dwarf", alter: 35, gehalt: 12.0, mw: 37.6, ovr: 55.1, moral: 69, form: -1, abl: 38.0, eins: 2, pp: 1.5, g: "w" },
  { n: "Orinex", slug: "orinex", kl: "Warlord", rasse: "Construct", alter: 31, gehalt: 8.0, mw: 32.0, ovr: 54.6, moral: 67, form: 0, abl: 31.5, eins: 4, pp: 5.2, g: "m" },
  { n: "Greybeard", slug: "greybeard", kl: "Tank", rasse: "Human", alter: 37, gehalt: 6.8, mw: 28.1, ovr: 53.9, moral: 60, form: -1, abl: 29.0, eins: 3, pp: 3.0, g: "m" },
  { n: "Geargrinder", slug: "geargrinder", kl: "Tank", rasse: "Construct", alter: 25, gehalt: 4.7, mw: 21.4, ovr: 52.4, moral: 60, form: 0, abl: 21.8, eins: 4, pp: 3.9, g: "m" },
  { n: "Gronkslime", slug: "gronkslime", kl: "Tank", rasse: "Construct", alter: 24, gehalt: 5.3, mw: 20.2, ovr: 50.8, moral: 59, form: 0, abl: 21.0, eins: 3, pp: 2.6, g: "m" },
  { n: "Sgt Attin", slug: "sgt-attin", kl: "Tactician", rasse: "Human", alter: 19, gehalt: 3.9, mw: 14.5, ovr: 49.7, moral: 59, form: -1, abl: 15.0, eins: 2, pp: 1.1, g: "m" },
  { n: "Sage", slug: "sage", kl: "Mage", rasse: "Human", alter: 32, gehalt: 2.5, mw: 8.9, ovr: 46.3, moral: 54, form: 0, abl: 10.0, eins: 1, pp: 0.3, g: "m" },
];
const KLF = { POW: "var(--pow)", SPE: "var(--spe)", MEN: "var(--men)", SOC: "var(--soc)" };
const klFarbe = (k) => KLF[KLASSE_BER[k]] || "var(--leise)";
const spieler = (s) => `<img class="ki" src="${KLASSE(s.kl)}" alt=""><em style="font-style:normal;color:${klFarbe(s.kl)}">${s.n}</em>`;
const PRON = { w: ["Sie", "sie", "ihr", "Lieblingsspielerin"], m: ["Er", "er", "sein", "Lieblingsspieler"] };
const wer = (name) => KADER.find((s) => s.n === name);
const sp = (s) => `<i class="pt" style="background-image:url('${BILD(s.slug)}')"></i><em class="sn" style="color:${klFarbe(s.kl)}">${s.n}</em>`;
const moralFarbe = (m) => m >= 70 ? 2 : m >= 60 ? 4 : m >= 50 ? 5 : 7;
const sum = (k) => KADER.reduce((a, s) => a + s[k], 0);
const balken = (x, max, farbe) => `<i style="width:${(x / max * 4.5).toFixed(2)}rem;background:${farbe}"></i>`;

// Linke Leiste: dieselben Gruppen und Seiten wie heute (lib/foundation/foundation-nav-config.ts).
const NAV = [["Spieltag", ["Start", "Inbox", "Spielplan", "Saisonstand", "Taktik", "Arena"]], ["Team", ["Team", "Spieler", "Training", "Ausrüstung"]], ["Verein", ["Office", "Gebäude", "Marketing", "Sponsoren", "Finanzen"]], ["Markt", ["Transfermarkt", "Scouting"]], ["Liga & Statistik", ["Ränge", "Bestenliste", "Historie"]]];

// Hover der vier Teamwerte: dieselben Auflistungen wie heute in den großen Kacheln.
function tipsTeam() {
  const nachOvr = [...KADER].sort((a, b) => b.ovr - a.ovr), nachMw = [...KADER].sort((a, b) => b.mw - a.mw), nachGehalt = [...KADER].sort((a, b) => b.gehalt - a.gehalt);
  const staerke = tip("Kaderstärke · Rang 10 in Liga 1", [["Liga 1", "10. von 20"], ["Alle Teams", "13. von 40", true], ...nachOvr.map((s) => [spieler(s), wk(de(s.ovr), stufeStaerke(s.ovr))])], "Die Kaderstärke ist das Mittel der besten 6 je Disziplin. Hier steht der Gesamtwert je Spieler.");
  const wert = tip("Kaderwert · Marktwert je Spieler", [...nachMw.map((s) => [spieler(s), balken(s.mw, 37.6, "var(--gold)") + de(s.mw)]), ["Kaderwert", de(sum("mw")), true], ["Im Schnitt je Spieler", de(sum("mw") / KADER.length)]]);
  const gehalt = tip("Gehälter · je Spieler und Saison", [...nachGehalt.map((s) => [spieler(s), balken(s.gehalt, 12, s.gehalt >= 8 ? "var(--stufe-orange)" : "var(--stufe-gruen)") + `${de(s.gehalt)} <small style="color:var(--stumm);font-weight:500">${de(s.gehalt / 20, 2)} je ST</small>`]), ["Gehälter je Saison", de(73.7), true], ["Je Spieltag", de(3.68, 2)]], "Orange: die teuersten Verträge im Kader.");
  const G = [["Sponsoren", 4.8, 19.2], ["TV-Gelder", 4.4, 17.6], ["Zuschauer", 2.4, 9.6], ["Werbung", 0.8, 3.4], ["Gehälter", -14.7, -59.0]];
  const z3 = (a, b, c, kl = "") => `<div class="zl3 ${kl}"><span>${a}</span><b>${b}</b><b>${c}</b></div>`;
  const cash = ` data-tip="${esc(`<h4>Cash · Saison 1 nach Spieltag 4 von 20</h4>` + z3("", "bisher", "noch bis Ende", "kp") + z3("Start der Saison", de(57.6), "") + G.map(([n, b, r]) => z3(n, vz(b), vz(r))).join("") + z3("Kasse heute", de(55.3) + " C", "", "sum") + z3("Prognose Saisonende", "", de(46.1) + " C", "sum") + `<p>Frei für Ablösen und Gebäude: 0,0 C. Frei für Gehälter: 7,7 C. Der Vorstand gibt 90 % der Kasse frei.</p>`)}"`;
  return { staerke, wert, gehalt, cash };
}

// kopfHtml: die Kopfzeile allein. Regeln (siehe docs/design/office-start-22-12.md, Abschnitt Rezept):
//   reiter   bis etwa sechs Reiter stehen in der Kopfzeile neben dem Titel
//   zurueck  Seiten, die man von woanders öffnet (Spielerprofil), bekommen links vom Titel einen Zurück-Knopf
//   zeile2   { links, reiter, aktiv, rechts }: schmale zweite Zeile für viele Reiter, Blättern und Schalter der Seite
function kopfHtml({ gruppe, titel, reiter = [], aktiv, zurueck, zeile2, weiter = ["Spieltagsergebnis ansehen", "bereit · Leertaste"] }) {
  const T = tipsTeam();
  const striche = Array.from({ length: ICH.spieltage }, (_, i) => `<i class="${i < ICH.spieltag ? "an" : ""}"></i>`).join("");
  const tabs = (r, a) => `<div class="reiter">${r.map(([n, h]) => `<a ${h ? `href="${h}"` : ""} class="${n === a ? "an" : ""}">${n}</a>`).join("")}</div>`;
  return `<div class="top">
    ${zurueck ? `<a class="zurueck"${tip("Zurück", [], `Zurück zu ${zurueck}.`)}>‹</a>` : ""}
    <h1><small>${gruppe.toUpperCase()}</small>${titel}</h1>
    ${reiter.length ? tabs(reiter, aktiv) : ""}
    <div class="rest">
      <div class="team4">
        <div${T.staerke}>Kaderstärke<b>10.<small>Liga 1</small></b></div>
        <div${T.wert}>Kaderwert<b>${de(295.9)}</b></div>
        <div${T.gehalt}>Gehälter<b>${de(73.7)}<small>${de(3.68, 2)} je ST</small></b></div>
        <div class="cash"${T.cash}>Cash<b>${de(ICH.kasse)} C</b></div>
      </div>
      <div class="tag"${tip("Saison 1", [["Gespielt", "4 von 20 Spieltagen"], ["Nächster Spieltag", "5 · Heimspiel gegen Wicked Wizards"], ["Transferfenster", "nach Spieltag 10"]])}>Saison ${ICH.saison} · Spieltag<b>${ICH.spieltag} / ${ICH.spieltage}<span>${striche}</span></b></div>
      <div class="lupe"${tip("Suchen", [], "Spieler, Teams und Seiten finden.")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></div>
      <div class="weiter"${tip("Weiter", [["Nächster Schritt", weiter[0]], ["Zustand", weiter[1]]], "Hält etwas auf, steht es hier und die Leertaste springt hin.")}><b>WEITER</b><span>${weiter[0]}<small>${weiter[1]}</small></span></div>
    </div>
  </div>${zeile2 ? `<div class="top2">${zeile2.links || ""}${zeile2.reiter ? tabs(zeile2.reiter, zeile2.aktiv) : ""}<div class="rest">${zeile2.rechts || ""}</div></div>` : ""}`;
}
const railHtml = (titel) => `<aside class="rail"><b${tip(ICH.name, [["Manager", ICH.manager], ["Liga 1", `Platz ${ICH.platz} von 20`], ["Punkte", `${ICH.punkte} · ${ICH.bilanz}`]], "Klick öffnet das Teamprofil.")}></b>${NAV.map(([g, seiten]) => seiten.map((s) => `<i class="${s === titel ? "an" : ""}"${tip(s, [], g)}>${s === "Inbox" ? "<em>5</em>" : ""}</i>`).join("")).join(`<i class="tr"></i>`)}</aside>`;

// rahmenSpiel: ganze Seite (Leiste, Kopf, leere Seitenfläche #seite). nav = Seite, die in der Leiste leuchtet (Standard: der Titel).
function rahmenSpiel(o) {
  document.body.insertAdjacentHTML("afterbegin", `<div class="app ${o.zeile2 ? "mitzeile2" : ""}">${railHtml(o.nav || o.titel)}<div class="kopfblock">${kopfHtml(o)}</div><main class="seite" id="seite"></main></div>`);
}
