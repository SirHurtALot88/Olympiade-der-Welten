// MOCKUP, kein Spielcode. Gemeinsame Teile der drei letzten Profil-Reiter (Vertrag, Charakter, Vergleich), 22.12.
// Der Kopf der App kommt aus rahmen.js (PR 3090). Darunter steht hier die Spielerzeile: wer, Zustand, Blättern, Reiter des Profils.
// Alle Zahlen sind Beispielwerte: Well Done, Saison 1, nach Spieltag 4.

// Fürwörter kommen aus dem Spieler (im Spiel: Feld gender, lib/text/pronomen.ts).
const PRON = {
  f: { er: "sie", Er: "Sie", ihn: "sie", ihm: "ihr", sein: "ihr", Sein: "Ihr", seine: "ihre", in: "in" },
  m: { er: "er", Er: "Er", ihn: "ihn", ihm: "ihm", sein: "sein", Sein: "Sein", seine: "seine", in: "" },
  n: { er: "es", Er: "Es", ihn: "es", ihm: "ihm", sein: "sein", Sein: "Sein", seine: "seine", in: "" },
};
const SPIELER = {
  amber: { n: "Amber", slug: "amber", kl: "Rogue", rasse: "Human", alter: 22, g: "f", team: "W-D", liga: 1, moral: 72, form: -1, zustand: "Fit", begriff: "Söldnerin", nr: 6, von: 13, staerke: 61 },
  johanna: { n: "Johanna", slug: "johanna", kl: "Templar", rasse: "Human", alter: 27, g: "f", team: "B-P", liga: 1, begriff: "Treue Seele", wissen: 55, staerke: [57, 65] },
  elythra: { n: "Elythra", slug: "elythra", kl: "Mage", rasse: "Construct", alter: 20, g: "n", team: "W-D", liga: 1, moral: 61, form: 0, zustand: "Fit", begriff: "Mannschaftsspieler", nr: 2, von: 13, staerke: 60 },
};
const REITER_PROFIL = [["Überblick"], ["Disziplinen"], ["Leistung"], ["Vergleich", "vergleich.html"], ["Entwicklung"], ["Vertrag", "vertrag.html"], ["Karriere"], ["Awards"], ["Charakter", "charakter.html"]];
const klFarbeVon = (kl) => ACHSE[KLASSE_BER[kl]] || "var(--leise)";
const klasseChip = (kl) => `<span class="klasse" style="--kf:${klFarbeVon(kl)}"><img src="${KLASSE(kl)}" alt="">${kl}</span>`;
const GESICHT = (farbe, mund) => `<svg viewBox="0 0 24 24" fill="none" stroke="${farbe}" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.6 9.6v.2M15.4 9.6v.2"/><path d="${mund}"/></svg>`;
const moralBild = (m) => m >= 65 ? GESICHT("var(--stufe-gruen)", "M8 14.2c1.2 1.8 2.6 2.6 4 2.6s2.8-.8 4-2.6") : m >= 45 ? GESICHT("var(--stufe-gelb)", "M8.5 15.4h7") : GESICHT("var(--stufe-rot)", "M8 16.6c1.2-1.8 2.6-2.6 4-2.6s2.8.8 4 2.6");
const verdeckt = (text = "verdeckt") => `<span class="vd">${text}</span>`;
const spanne = (a, b, n = 1, einheit = "") => `<span class="sp">${de(a, n)} bis ${de(b, n)}${einheit}</span>`;

// Spielerzeile unter dem Kopf: steht auf jedem Reiter des Profils gleich.
function spielerZeile(s, aktiv, fall = "") {
  const fremd = s.team !== ICH.id, q = fall ? `?fall=${fall}` : "";
  const zustand = fremd
    ? `<span class="zs"${tip("Was wir über " + s.n + " wissen", [["Scout-Wissen", `${s.wissen} %`], ["Marktwert", "als Spanne"], ["Attribute und Eignung", "als Spanne"], ["Gehalt, Kaufpreis, Moral", "verdeckt"], ["Charakter", "nur der Begriff"]], "Mehr Wissen macht die Spannen enger. Zahlen zum Charakter gibt es nur bei eigenen Spielern.")}><i class="wb"><i style="width:${s.wissen}%"></i></i>Scout-Wissen <b>${s.wissen} %</b></span><span class="zs">Moral ${verdeckt("?")}</span>`
    : `<span class="zs"${tip("Moral", [["Heute", s.moral], ["Vor dem letzten Spieltag", s.moral - 4], ["Stimmung zum Vertrag", "verlängerungsbereit"]], "Die Gründe stehen im Reiter Charakter.")}>${moralBild(s.moral)}<b>${s.moral}</b></span><span class="zs fit">${s.zustand}</span>`;
  return `<div class="pk">
    <a class="zur"${tip("Zurück", [], "Zur Seite, von der du gekommen bist.")}>‹</a>
    <div class="bild" style="background-image:url('${BILD(s.slug)}')"></div>
    <div class="nm"><h3>${s.n}</h3><p>${wappen(s.team)}${TEAMS[s.team]} · Liga ${s.liga} · ${s.alter} J. · ${klasseChip(s.kl)} ${s.rasse}</p></div>
    <div class="zst"><span class="zs"${tip("Stärke", fremd ? [["Spanne", `${s.staerke[0]} bis ${s.staerke[1]}`], ["Scout-Wissen", `${s.wissen} %`]] : [["Stärke", s.staerke], ["Rang im Kader", `${s.nr === 6 ? 1 : s.nr}. von ${s.von}`]], "Schnitt der zwölf Attribute.")}>Stärke ${fremd ? `<b>${s.staerke[0]} bis ${s.staerke[1]}</b>` : wk(s.staerke, stufeStaerke(s.staerke))}</span>${zustand}<span class="zs wort"${tip("Charakter", [["Begriff", s.begriff]], fremd ? "Bei fremden Spielern steht nur der Begriff, nie eine Zahl." : "Die neun Werte stehen im Reiter Charakter.")}>${s.begriff}</span>${fremd ? `<span class="zs fremd">Fremder Spieler</span>` : ""}</div>
    ${fremd ? "" : `<div class="blaettern"${tip("Im Kader blättern", [["Sortiert nach", "Stärke"]], "Pfeiltasten hoch und runter.")}><i>▴</i><b>${s.nr}</b> von ${s.von}<i>▾</i></div>`}
    <nav class="reiter">${REITER_PROFIL.map(([n, h]) => `<a ${h ? `href="${h}${q}"` : ""} class="${n === aktiv ? "an" : ""}">${n}</a>`).join("")}</nav>
  </div>`;
}

// Kleine Bausteine, die alle drei Reiter nutzen.
const c = (x, n = 1) => `${de(x, n)} C`;
const mk = (kl, t) => `<span class="mk ${kl}">${t}</span>`;
const kachel = (titel, wert, satz, t, wort) => `<div class="ok"${t}><h3>${titel}</h3><div class="wert${wort ? " wort" : ""}">${wert}</div><div class="satz">${satz}</div></div>`;
const tafel = (kl, titel, klein, schild, inhalt) => `<section class="tafel ${kl}"><header><h2>${titel}</h2><small>${klein}</small>${schild || ""}</header>${inhalt}</section>`;
const zeile = (pt, a, b, re, t = "") => `<div class="li"${t}>${pt}<div><b>${a}</b><small>${b}</small></div><div class="re">${re}</div></div>`;
const pt = (kl) => `<i class="pt ${kl}"></i>`;
const pips = (s) => `<span class="pips2">${[...s].map((x) => `<i class="${x === "1" ? "" : x === "0" ? "nein" : "offen"}"></i>`).join("")}</span>`;
const dt = (spalten, kopf, zeilen, kl = "") => `<div class="dt ${kl}" style="grid-template-columns:${spalten}"><div class="kp">${kopf.map((k, i) => `<span class="${i ? "" : "li"}">${k}</span>`).join("")}</div>${zeilen.map((z) => `<div class="z ${z.kl || ""}"${z.tip || ""}>${z.z.map((x, i) => `<span class="${i ? "" : "li"}">${x}</span>`).join("")}</div>`).join("")}</div>`;

// ---------- Beispieldaten für Charakter und Vergleich ----------
// Die neun Charakterwerte, Wesenszüge und Begriffe sind mit der Matrix des Spiels aus den echten Spielerdaten gerechnet
// (data/source/persoenlichkeit-matrix.json). Die zwölf Attribute sind die echten Werte, je Spieler um einen festen Betrag
// verschoben, damit der Schnitt zur gezeigten Stärke passt (Beispielwerte). Reihenfolge der Attribute wie ATTR in basis.js.
const WERTE9 = [["AGG", "Aggressivität"], ["PRO", "Professionalität"], ["EHR", "Ehrgeiz"], ["NER", "Nervenstärke"], ["FAI", "Fairness"], ["LOY", "Loyalität"], ["TEA", "Teamgeist"], ["RAM", "Rampenlicht"], ["FUE", "Führung"]];
const TRAIT_DE = { Altruistic: "Selbstlos", Ambitious: "Ehrgeizig", Caring: "Fürsorglich", Diligent: "Fleißig", Eloquent: "Redegewandt", Fair: "Fair", Fearless: "Furchtlos", Flexible: "Vielseitig", Loyal: "Treu", Motivated: "Motiviert", Relaxed: "Gelassen", Timid: "Schüchtern", Diva: "Diva", FaintHearted: "Feige", Feisty: "Rauflustig", Gambler: "Zocker", Lazy: "Faul", Mercenary: "Käuflich", Obsessive: "Besessen", Renegade: "Aufsässig" };
const AKTE = {
  "Amber": { g: "f", b: "Söldnerin", c: [56, 42, 52, 49, 34, 33, 61, 59, 45], a: [50, 41, 54, 63, 72, 89, 67, 67, 60, 30, 85, 52], tp: ["Flexible"], tn: ["Renegade"] },
  "Elythra": { g: "n", b: "Mannschaftsspieler", c: [16, 29, 32, 44, 60, 53, 76, 53, 57], a: [14, 46, 78, 14, 34, 28, 88, 96, 88, 88, 96, 44], tp: ["Caring", "Relaxed"], tn: ["Lazy", "FaintHearted"] },
  "Lamayan": { g: "m", b: "Mannschaftsspieler", c: [27, 66, 53, 34, 82, 40, 91, 51, 60], a: [38, 55, 66, 74, 57, 48, 63, 42, 50, 83, 96, 17], tp: ["Altruistic", "Caring", "Flexible"], tn: ["FaintHearted", "Mercenary"] },
  "Runenhuhn": { g: "f", b: "Mannschaftsspielerin", c: [11, 48, 53, 38, 77, 40, 90, 40, 46], a: [19, 52, 55, 38, 23, 34, 77, 84, 70, 96, 96, 12], tp: ["Caring", "Altruistic", "Relaxed"], tn: ["Timid", "Mercenary"] },
  "Adam Tricky": { g: "m", b: "Einzelgänger", c: [53, 42, 52, 34, 31, 35, 49, 40, 35], a: [60, 53, 50, 40, 78, 83, 70, 44, 33, 25, 41, 45], tp: [], tn: ["Timid", "Renegade"] },
  "Grolok Stonewhisper": { g: "m", b: "Mannschaftsspieler", c: [43, 58, 53, 55, 65, 55, 77, 60, 73], a: [41, 57, 65, 52, 37, 44, 59, 82, 65, 57, 85, 29], tp: ["Altruistic", "Eloquent"], tn: [] },
  "Dorga": { g: "f", b: "Unbeugsame", c: [52, 74, 78, 78, 58, 40, 29, 60, 51], a: [95, 88, 85, 81, 28, 45, 33, 37, 90, 63, 33, 29], tp: ["Diligent", "Ambitious", "Fearless"], tn: ["Diva"] },
  "Orinex": { g: "n", b: "Mannschaftsspieler", c: [41, 59, 65, 36, 56, 63, 71, 51, 52], a: [92, 89, 66, 75, 16, 27, 51, 41, 70, 50, 43, 68], tp: ["Ambitious", "Caring", "Loyal"], tn: ["FaintHearted"] },
  "Greybeard": { g: "m", b: "Mannschaftsspieler", c: [40, 36, 42, 59, 84, 70, 72, 51, 52], a: [79, 85, 69, 76, 35, 40, 55, 54, 53, 61, 35, 8], tp: ["Caring", "Fair", "Loyal"], tn: ["Lazy"] },
  "Geargrinder": { g: "m", b: "Perfektionist", c: [65, 81, 68, 44, 38, 37, 55, 48, 42], a: [59, 81, 79, 57, 42, 44, 8, 70, 36, 22, 67, 69], tp: ["Flexible"], tn: ["Feisty", "Mercenary", "Obsessive"] },
  "Gronkslime": { g: "n", b: "Söldner", c: [50, 60, 53, 36, 44, 34, 49, 45, 42], a: [95, 94, 66, 94, 26, 21, 19, 35, 53, 9, 19, 79], tp: ["Flexible"], tn: ["FaintHearted", "Mercenary"] },
  "Sgt Attin": { g: "m", b: "Ehrgeizling", c: [51, 66, 68, 50, 55, 45, 59, 52, 61], a: [43, 66, 49, 44, 40, 32, 63, 49, 25, 63, 78, 43], tp: ["Loyal", "Motivated"], tn: ["Mercenary"] },
  "Sage": { g: "m", b: "Mannschaftsspieler", c: [45, 45, 55, 60, 54, 55, 72, 54, 58], a: [13, 13, 58, 13, 43, 17, 52, 96, 73, 80, 82, 18], tp: ["Altruistic"], tn: ["Gambler"] },
  "Camille": { g: "f", b: "Unauffällig", c: [50, 67, 55, 49, 41, 47, 46, 61, 47], a: [48, 53, 59, 44, 95, 90, 76, 59, 20, 47, 72, 68], tp: ["Flexible", "Diligent"], tn: ["Diva"] },
  "Johanna": { g: "f", b: "Treue Seele", c: [56, 81, 70, 53, 60, 78, 67, 49, 56], a: [65, 90, 73, 60, 32, 41, 31, 38, 95, 53, 77, 78], tp: ["Loyal", "Motivated", "Fearless"], tn: ["FaintHearted", "Obsessive"] },
};
const schnitt = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const staerkeVon = (n) => schnitt(AKTE[n].a);
const kaderSpieler = (n) => KADER.find((s) => s.n === n);
const nameKl = (n, kl) => `<img class="ki" src="${KLASSE(kl)}" alt=""><em style="font-style:normal;color:${klFarbeVon(kl)}">${n}</em>`;

// Hover an Tabellenzeilen: die Zeilen sind „display: contents" und haben selbst kein Rechteck. basis.js würde den Hover
// dann oben links zeigen. Hier wird er unter die Zeile gesetzt, an der Stelle des Mauszeigers.
document.addEventListener("mouseover", (e) => {
  const z = e.target.closest?.("[data-tip]");
  if (!z) return;
  const r0 = z.getBoundingClientRect();
  if (r0.width || r0.height) return;
  const el = document.querySelector("body > .tip"), rs = [...z.children].map((k) => k.getBoundingClientRect()).filter((r) => r.width);
  if (!el || !rs.length) return;
  const oben = Math.min(...rs.map((r) => r.top)), unten = Math.max(...rs.map((r) => r.bottom));
  const b = el.getBoundingClientRect(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  let x = e.clientX - b.width / 2, y = unten + .4 * rem;
  if (y + b.height > innerHeight - 4) y = oben - b.height - .4 * rem;
  x = Math.max(4.4 * rem, Math.min(x, innerWidth - b.width - .5 * rem));
  el.style.left = `${x}px`; el.style.top = `${Math.max(4, y)}px`;
});
