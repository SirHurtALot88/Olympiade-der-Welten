// MOCKUP, kein Spielcode. Gemeinsame Teile der drei letzten Profil-Reiter (Vertrag, Charakter, Vergleich), 22.12.
// Der Kopf der App kommt aus rahmen.js (PR 3090). Darunter steht hier die Spielerzeile: wer, Zustand, Blättern, Reiter des Profils.
// Alle Zahlen sind Beispielwerte: Well Done, Saison 1, nach Spieltag 4.

// Fürwörter kommen aus dem Spieler (im Spiel: Feld gender, lib/text/pronomen.ts).
const PRON = {
  f: { er: "sie", Er: "Sie", ihn: "sie", ihm: "ihr", sein: "ihr", Sein: "Ihr", seine: "ihre", in: "in" },
  m: { er: "er", Er: "Er", ihn: "ihn", ihm: "ihm", sein: "sein", Sein: "Sein", seine: "seine", in: "" },
};
const SPIELER = {
  amber: { n: "Amber", slug: "amber", kl: "Rogue", rasse: "Human", alter: 22, g: "f", team: "W-D", liga: 1, moral: 72, form: -1, zustand: "Fit", begriff: "Söldnerin", nr: 6, von: 13, staerke: 61 },
  johanna: { n: "Johanna", slug: "johanna", kl: "Templar", rasse: "Human", alter: 27, g: "f", team: "B-P", liga: 1, begriff: "Musterprofi", wissen: 55, staerke: [57, 65] },
  elythra: { n: "Elythra", slug: "elythra", kl: "Mage", rasse: "Construct", alter: 20, g: "f", team: "W-D", liga: 1, moral: 61, form: 0, zustand: "Fit", begriff: "Streberin", nr: 2, von: 13, staerke: 60 },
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
