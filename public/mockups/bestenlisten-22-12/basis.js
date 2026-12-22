// MOCKUP, kein Spielcode. Gemeinsame Helfer der Bestenlisten-Seiten (22.12.), übernommen von den Profilseiten
// (public/mockups/profilseiten-22-12/basis.js), damit beides gleich aussieht. Alle Zahlen in den Seiten sind Beispielwerte.
const P = new URLSearchParams(location.search);
const de = (x, n = 1) => x == null ? "–" : x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
const vz = (x, n = 1) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${de(Math.abs(x), n)}`;
const DI = (n) => `../../discipline-icons/${encodeURIComponent(n)}.png`;
const LOGO = (k) => `../../team-logos/klein/${k}.webp`;
const BILD = (slug) => `../../portraits-1024/${slug}.webp`;
const KLASSE = (k) => `../../class-icons/${k}.svg`;
const med = (f) => `<svg viewBox="0 0 24 24"><path d="M7 2h4l1 6H9z" fill="#5d7fc9"/><path d="M17 2h-4l-1 6h3z" fill="#c95d5d"/><circle cx="12" cy="15" r="7" fill="var(--m-${f})"/><circle cx="12" cy="15" r="4.2" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.4"/></svg>`;
const POKAL = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1.2 1.8zm10 0v2.8A2 2 0 0 0 18 8V7z"/></svg>`;
const KREUZ = `<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="var(--stufe-rot)"/><path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z" fill="#fff"/></svg>`;
const STERN = `<svg viewBox="0 0 24 24" fill="var(--m-gold)"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z"/></svg>`;
const KRONE = `<svg viewBox="0 0 24 24" fill="var(--m-gold)"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>`;
const BINDE = `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" fill="var(--creme)"/><path d="M15.6 9.6a4 4 0 1 0 0 4.8" fill="none" stroke="#141923" stroke-width="2.4" stroke-linecap="round"/></svg>`;

// Stufen nach Farbkonzept: Rang (kleiner ist besser) über den Anteil im Feld, Werte über feste Schwellen der Beispieldaten.
const stufeRang = (r, von) => { const p = r / von; return p <= .1 ? 1 : p <= .2 ? 2 : p <= .3 ? 3 : p <= .7 ? 4 : p <= .8 ? 5 : p <= .9 ? 6 : 7; };
const stufeWert = (x, gr) => { for (let i = 0; i < gr.length; i++) if (x >= gr[i]) return i + 1; return 7; };
const stufeEignung = (x) => stufeWert(x, [76, 70, 65, 54, 49, 44]);
const stufeStaerke = (x) => stufeWert(x, [70, 66, 62, 50, 46, 42]);
const FARBE = ["#8f9bb0", "var(--stufe-blau)", "var(--stufe-gruen)", "rgba(98,211,148,.55)", "var(--stufe-gelb)", "rgba(247,154,62,.6)", "var(--stufe-orange)", "var(--stufe-rot)"];
const wk = (text, stufe) => `<span class="wk s${stufe}">${text}</span>`;
// Unsere Farben in den Auflistungen: Wertestufen (blau bis rot), Medaillenfarben, Bereichsfarben.
const ppWk = (pp, n = 1) => wk(de(pp, n), stufeWert(pp, [4.3, 3.8, 3.3, 2.4, 1.8, 1.2]));
const saisonWk = (pp, anteil = 1) => wk(de(pp), stufeWert(pp / anteil, [70, 60, 50, 35, 25, 15]));
const ppWkN = (summe, n) => wk(de(summe), stufeWert(summe / Math.max(1, n), [4.3, 3.8, 3.3, 2.4, 1.8, 1.2]));
const platzWk = (pl, von) => wk(`${pl}.`, stufeRang(pl, von));
const plusMinus = (x, n = 1) => `<span class="${x > 0 ? "auf" : x < 0 ? "ab" : "null"}">${vz(x, n)}</span>`;
const medPunkt = (pl) => pl >= 1 && pl <= 3 ? `<i class="mpk" style="background:var(--m-${["gold", "silber", "bronze"][pl - 1]})"></i>` : "";
const berStrich = (d) => `<i class="ach" style="background:${ACHSE[d.ber]}"></i>`;
const delta = (x, n = 1) => x == null ? "" : `<span class="dl ${x > 0 ? "auf" : x < 0 ? "ab" : "null"}">${x > 0 ? "▲ +" : x < 0 ? "▼ −" : "± "}${de(Math.abs(x), n)}</span>`;
const nix = `<span class="nix">–</span>`;
const zahlOderNix = (x) => x ? String(x) : nix;
const ACHSE = { POW: "var(--pow)", SPE: "var(--spe)", MEN: "var(--men)", SOC: "var(--soc)" };

// Die 20 Disziplinen: Plätze je Team (lib/data/foundationSeedDisciplines.ts), Ecke im Netz (NETZ_GRUPPEN) und die Gewichte der zwölf Attribute
// aus der gesperrten Eignungsmatrix (nur abgelesen, Summe je Disziplin 100). Eignung = Summe aus Gewicht × Attributwert / 100.
const ATTR = ["Power", "Health", "Determination", "Stamina", "Speed", "Dexterity", "Awareness", "Intelligence", "Will", "Charisma", "Spirit", "Torment"];
const ATTR_BER = ["POW", "POW", "POW", "SPE", "SPE", "SPE", "MEN", "MEN", "MEN", "SOC", "SOC", "SOC"];
const DISZ = [
  { id: "time-trial", name: "Time Trial", icon: "Time Trial", slots: 4, ber: "SPE", gruppe: "Rennen", w: [5, 0, 0, 15, 22, 25, 12, 18, 0, 0, 0, 3] },
  { id: "staffel", name: "Staffel", icon: "Staffel", slots: 3, ber: "SPE", gruppe: "Rennen", w: [0, 2, 4, 16, 24, 8, 12, 0, 8, 10, 16, 0] },
  { id: "spurt", name: "Spurt", icon: "Spurt", slots: 2, ber: "SPE", gruppe: "Antritt", w: [10, 6, 15, 4, 18, 12, 7, 0, 14, 0, 0, 14] },
  { id: "fechten", name: "Fechten", icon: "Fechten", slots: 5, ber: "SPE", gruppe: "Antritt", w: [10, 4, 6, 0, 16, 20, 15, 4, 0, 0, 0, 25] },
  { id: "climbing", name: "Climbing", icon: "Climbing", slots: 6, ber: "SPE", gruppe: "Antritt", w: [8, 10, 16, 26, 12, 12, 8, 0, 8, 0, 0, 0] },
  { id: "tennis", name: "Tennis", icon: "Tennis", slots: 3, ber: "MEN", gruppe: "Ballgefühl", w: [0, 0, 6, 12, 6, 12, 20, 22, 0, 4, 18, 0] },
  { id: "basketball", name: "Basketball", icon: "Basketball", slots: 6, ber: "SOC", gruppe: "Ballgefühl", w: [7, 0, 0, 6, 10, 8, 14, 16, 0, 11, 22, 6] },
  { id: "speed-schach", name: "Schach", icon: "Schach", slots: 2, ber: "MEN", gruppe: "Kopf", w: [0, 0, 14, 0, 10, 7, 21, 28, 14, 6, 0, 0] },
  { id: "i-spy", name: "I Spy", icon: "I Spy", slots: 6, ber: "MEN", gruppe: "Kopf", w: [0, 2, 8, 0, 8, 8, 5, 18, 12, 9, 13, 17] },
  { id: "takeshis-castle", name: "Takeshi", icon: "Takeshi", slots: 4, ber: "MEN", gruppe: "Kopf", w: [0, 4, 18, 6, 4, 6, 8, 11, 22, 14, 0, 7] },
  { id: "eiskunstlauf", name: "Eiskunst", icon: "Eiskunst", slots: 3, ber: "SOC", gruppe: "Bühne", w: [0, 0, 6, 0, 10, 18, 14, 8, 0, 28, 16, 0] },
  { id: "showcase", name: "Showcase", icon: "Showcase", slots: 5, ber: "SOC", gruppe: "Bühne", w: [11, 3, 14, 0, 8, 9, 0, 10, 0, 27, 16, 2] },
  { id: "football", name: "Football", icon: "Football", slots: 4, ber: "SOC", gruppe: "Führung", w: [6, 14, 8, 6, 0, 0, 11, 0, 10, 4, 25, 16] },
  { id: "battlefield", name: "Battlefield", icon: "Battlefield", slots: 2, ber: "SOC", gruppe: "Führung", w: [10, 8, 4, 4, 0, 0, 10, 16, 0, 20, 16, 12] },
  { id: "tdm", name: "TDM", icon: "TDM", slots: 3, ber: "POW", gruppe: "Kampf", w: [28, 20, 6, 14, 0, 0, 2, 6, 0, 10, 12, 2] },
  { id: "mini-dm", name: "Mini DM", icon: "MiniDM", slots: 2, ber: "POW", gruppe: "Kampf", w: [16, 20, 0, 16, 0, 10, 0, 0, 14, 0, 0, 24] },
  { id: "hockey", name: "Hockey", icon: "Hockey", slots: 5, ber: "POW", gruppe: "Kampf", w: [18, 18, 4, 10, 12, 4, 8, 0, 4, 0, 12, 10] },
  { id: "gewichtheben", name: "Gewichtheben", icon: "Gewichtheben", slots: 6, ber: "POW", gruppe: "Härte", w: [28, 16, 12, 2, 6, 6, 0, 0, 7, 23, 0, 0] },
  { id: "breaking", name: "Breaking", icon: "Breaking Point", slots: 4, ber: "POW", gruppe: "Härte", w: [10, 18, 10, 8, 0, 2, 0, 2, 28, 0, 0, 22] },
  { id: "wettessen", name: "Wettessen", icon: "Wettessen", slots: 5, ber: "MEN", gruppe: "Härte", w: [0, 22, 16, 22, 0, 0, 0, 8, 26, 0, 0, 6] },
];
const NETZ = [["Kampf", "POW"], ["Härte", "POW"], ["Kopf", "MEN"], ["Ballgefühl", "MEN"], ["Bühne", "SOC"], ["Führung", "SOC"], ["Rennen", "SPE"], ["Antritt", "SPE"]];
const dVon = (name) => DISZ.find((d) => d.name === name || d.icon === name || d.id === name);
const eignungAus = (attr, d) => d.w.reduce((s, g, i) => s + g * attr[i], 0) / 100;
const dName = (d, kurz) => `<img class="di" src="${DI(d.icon)}" alt="">${d.name}`;

// Hover-Auflistung: tip("Titel", [["Zeile", "Wert"], …], "Fußnote"); letzte Zeile mit drittem Eintrag true = Summenzeile.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
function tip(titel, zeilen = [], fuss = "") {
  const h = `<h4>${titel}</h4>` + zeilen.map(([a, b, sum]) => `<div class="zl${sum ? " sum" : ""}"><span>${a}</span><b>${b ?? ""}</b></div>`).join("") + (fuss ? `<p>${fuss}</p>` : "");
  return ` data-tip="${esc(h)}"`;
}
(function () {
  const el = document.createElement("div");
  el.className = "tip";
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(el));
  document.addEventListener("mouseover", (e) => {
    const z = e.target.closest?.("[data-tip]");
    if (!z) { el.classList.remove("an"); return; }
    el.innerHTML = z.dataset.tip;
    el.classList.add("an");
    const r = z.getBoundingClientRect(), b = el.getBoundingClientRect(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    let x = r.left + r.width / 2 - b.width / 2, y = r.bottom + .4 * rem;
    if (y + b.height > innerHeight - 4) y = r.top - b.height - .4 * rem;
    x = Math.max(4.4 * rem, Math.min(x, innerWidth - b.width - .5 * rem));
    el.style.left = `${x}px`; el.style.top = `${Math.max(4, y)}px`;
  });
})();

// Teams mit Wappen (Namen aus data/generated/team-logo-map.json). MEIN = aktives Team des Betrachters (im Spiel activeManagerTeamId).
const TEAMS = { "A-A": "Armageddon Aftermath", "B-B": "Blazing Beasts", "B-P": "Black Panthers", "C-C": "Cash Creators", "C-D": "Catch of the Day", "C-K": "Crownless Kings", "C-S": "Cold Steel", "D-L": "Dire Legion", "D-P": "Death Peaches", "G-G": "Golden Gladiators", "H-R": "Hell Raisers", "H-T": "Hostile Takeover", "L-B": "Late Bloomers", "L-D": "Loaded Dice", "L-K": "Lost Kingdom", "L-R": "Last Ride", "M-M": "Mayhem Mavericks", "M-S": "Mortal Sin", "N-N": "Nunchuck Ninjas", "N-W": "Natures Wrath", "P-C": "Pirate Crew", "P-I": "Pitch Invaders", "P-S": "Project Suicide", "R-C": "Royal Court", "R-L": "Raging Lunatics", "R-R": "Riptide Rivers", "S-C": "Stronghold Crusaders", "S-E": "Side Effects", "S-S": "Silver Soldiers", "T-C": "The Chantry", "T-G": "The Giants", "T-T": "Terrible Teachers", "U-A": "Undercover Agents", "V-D": "Vicious & Delicious", "V-V": "Vigorous Vikings", "V-W": "Vigilante Wranglers", "W-D": "Well Done", "W-L": "Wrecking Legionnaires", "W-W": "Wicked Wizards", "Z-H": "Zero Heroes" };
const MEIN = "D-P";
const KLASSE_BER = { Berserker: "POW", Warlord: "POW", Tank: "POW", Sprinter: "SPE", Rogue: "SPE", Charger: "SPE", Mage: "MEN", Overseer: "MEN", Templar: "MEN", Bard: "SOC", Hero: "SOC", Badass: "SOC", Tactician: "SOC" };
const wappen = (k, kl = "wp") => `<img class="${kl}" src="${LOGO(k)}" alt="" title="">`;

// Fester Zufall, damit jede Aufnahme dieselben Beispielwerte zeigt.
function zufall(saat) { let a = saat >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Rahmen der App: Seitenleiste, Kopfzeile mit den Reitern der Bestenliste und dem Schalter „Saison / Ewig".
// reiter = aktiver Reiter, zeit = "saison" oder "ewig"; ohne zeit (Awards) wählt die Seite die Saison selbst.
function rahmen(reiter, zeit) {
  const R = [["Spieler", zeit === "ewig" ? "ewig-spieler.html" : "saison-spieler.html"], ["Teams", "ewig-teams.html"], ["Awards", "saison-awards.html"], ["Rekorde"]];
  const Z = [["Saison 9", "saison", "saison-spieler.html"], ["Ewig", "ewig", reiter === "Teams" ? "ewig-teams.html" : "ewig-spieler.html"]];
  document.body.insertAdjacentHTML("afterbegin", `<div class="app">
  <aside class="rail"><b></b><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="an"></i><i></i><i></i><i></i></aside>
  <div class="top">
    <h1><small>LIGA &amp; STATISTIK</small>Bestenliste</h1>
    <div class="reiter">${R.map(([n, h]) => `<a ${h ? `href="${h}"` : ""} class="${n === reiter ? "an" : ""}">${n}</a>`).join("")}</div>
    ${zeit ? `<div class="zeit">${Z.map(([n, k, h]) => `<a href="${h}" class="${k === zeit ? "an" : ""}">${n}</a>`).join("")}</div>` : ""}
    <div class="rest"><div class="kach">Saison 9 · Spieltag<b>14 / 20</b></div><div class="kach">Kasse<b>55,3 C</b></div><div class="weiter">WEITER</div></div>
  </div>
  <main class="seite" id="seite"></main>
</div>`);
}
