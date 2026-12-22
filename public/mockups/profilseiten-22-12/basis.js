// MOCKUP, kein Spielcode. Gemeinsame Helfer der vier Profilseiten (22.12.). Alle Zahlen in den Seiten sind Beispielwerte.
const P = new URLSearchParams(location.search);
const de = (x, n = 1) => x == null ? "–" : x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
const vz = (x, n = 1) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${de(Math.abs(x), n)}`;
const DI = (n) => `../../discipline-icons/${encodeURIComponent(n)}.png`;
const LOGO = (k) => `../../team-logos/${k}.jpg`;
const med = (f) => `<svg viewBox="0 0 24 24"><path d="M7 2h4l1 6H9z" fill="#5d7fc9"/><path d="M17 2h-4l-1 6h3z" fill="#c95d5d"/><circle cx="12" cy="15" r="7" fill="var(--m-${f})"/><circle cx="12" cy="15" r="4.2" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.4"/></svg>`;
const POKAL = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1.2 1.8zm10 0v2.8A2 2 0 0 0 18 8V7z"/></svg>`;
const KREUZ = `<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="var(--stufe-rot)"/><path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z" fill="#fff"/></svg>`;
const STERN = `<svg viewBox="0 0 24 24" fill="var(--m-gold)"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z"/></svg>`;
const KRONE = `<svg viewBox="0 0 24 24" fill="var(--m-gold)"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>`;
const BINDE = `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" fill="var(--creme)"/><path d="M15.6 9.6a4 4 0 1 0 0 4.8" fill="none" stroke="#141923" stroke-width="2.4" stroke-linecap="round"/></svg>`;

// Stufen nach Farbkonzept: Rang (kleiner ist besser) über den Anteil im Feld, Werte über feste Schwellen der Beispieldaten.
const stufeRang = (r, von) => { const p = r / von; return p <= .1 ? 1 : p <= .2 ? 2 : p <= .3 ? 3 : p <= .7 ? 4 : p <= .8 ? 5 : p <= .9 ? 6 : 7; };
const stufeWert = (x, gr) => { for (let i = 0; i < gr.length; i++) if (x >= gr[i]) return i + 1; return 7; };
const stufeEignung = (x) => stufeWert(x, [72, 66, 62, 52, 48, 44]);
const stufeStaerke = (x) => stufeWert(x, [70, 66, 62, 50, 46, 42]);
const FARBE = ["#8f9bb0", "var(--stufe-blau)", "var(--stufe-gruen)", "rgba(98,211,148,.55)", "var(--stufe-gelb)", "rgba(247,154,62,.6)", "var(--stufe-orange)", "var(--stufe-rot)"];
const wk = (text, stufe) => `<span class="wk s${stufe}">${text}</span>`;
const delta = (x, n = 1) => x == null ? "" : `<span class="dl ${x > 0 ? "auf" : x < 0 ? "ab" : "null"}">${x > 0 ? "▲ +" : x < 0 ? "▼ −" : "± "}${de(Math.abs(x), n)}</span>`;
const nix = `<span class="nix">–</span>`;
const zahlOderNix = (x) => x ? String(x) : nix;
const ACHSE = { POW: "var(--pow)", SPE: "var(--spe)", MEN: "var(--men)", SOC: "var(--soc)" };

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

// Rahmen der App (Seitenleiste, Kopfzeile mit Reitern). aktiv = Name des Reiters.
function rahmen(aktiv, saisonKachel) {
  const R = [["Überblick"], ["Disziplinen", "disziplinen.html"], ["Leistung", "leistung.html"], ["Entwicklung", "entwicklung.html"], ["Vertrag"], ["Karriere", "../karriereseite-22-12.html"], ["Awards", "awards.html"], ["Charakter"]];
  document.body.insertAdjacentHTML("afterbegin", `<div class="app">
  <aside class="rail"><b></b><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="an"></i><i></i><i></i><i></i><i></i><i></i><i></i></aside>
  <div class="top">
    <h1><small>TEAM</small>Spieler</h1>
    <div class="reiter">${R.map(([n, h]) => h ? `<a href="${h}${location.search}" class="${n === aktiv ? "an" : ""}">${n}</a>` : `<span>${n}</span>`).join("")}</div>
    <div class="blatt"><i>‹</i><i>⌃</i><b>2 von 14 im Kader</b><i>⌄</i></div>
    <div class="rest"><div class="kach">${saisonKachel}</div><div class="kach">Kasse<b>55,3 C</b></div><div class="weiter">WEITER</div></div>
  </div>
  <main class="seite" id="seite"></main>
</div>`);
}
const werKopf = (extra = "") => `<div class="wer"><div class="bild" style="background-image:url(../../portraits-1024/amber.webp)"></div><div><h3>Amber</h3><p><span class="klasse"><img src="../../class-icons/Rogue.png" alt="">ROGUE</span>Human · Death Peaches · 30 J.${extra}</p></div></div>`;
