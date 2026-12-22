// MOCKUP, kein Spielcode. Die fünf weiteren Ansichten des Office (22.12.): Gespräch, Budget, Prämien, Bilanz, Kabine.
// Helfer und Daten kommen aus basis.js, rahmen.js und office.html (V, STUFEN, ZIELE, LIEB, vt). Alle Zahlen sind Beispielwerte.
const zeilen = (liste, kl = "") => `<div class="dt bew ${kl}">${liste.map(([a, b, c]) => `<div class="z"><span class="li">${a}</span><span class="t"><b class="${c || ""}">${b}</b></span></div>`).join("")}</div>`;
const kasten = (ul, wert, satz = "", kl = "", t = "") => `<div class="box ${kl}"${t}><span class="ul">${ul}</span><b>${wert}</b>${satz ? `<span>${satz}</span>` : ""}</div>`;
const GEWICHT = 6.9; // Vertrauen 5,5 × 1,25

// ---------- Gespräch ----------
function gespraech() {
  const GEGEN = [
    ["Höheres Saisonziel", "Aus Platz 8 wird Platz 7.", 8], ["Zusatzziel übernehmen", "6 Spieltage in den Tempo-Disziplinen gewinnen.", 5],
    ["Vertrauen einsetzen", "5,5 wird 5,25. Die Freigabe bleibt bei 90 %.", 3], [`${PRON[LIEB.g][3]} verlängern`, `${LIEB.n} bleibt für 12,0 C je Saison.`, 3],
    ["Gehaltsbudget einfrieren", "Bleibt bei 81,4 C, kein Umschichten.", 2], ["Zweites Gespräch abgeben", "Danach ist in dieser Saison keines mehr frei.", 2],
    ["Rücklage voll halten", "27,7 C bleiben unangetastet.", 1],
  ];
  const BITTEN = [
    ["Geld", "Freigabe anheben", "Eine Stufe mehr für die ganze Saison: aus 90 % werden 100 %.", 14, "14", true],
    ["Geld", "Sonderbudget Gehalt", "Einmalig Geld aus dem Vorbehalt in den Gehaltstopf, bis 3,9 C.", 4, "4 bis 14"],
    ["Ziele", "Ziel tauschen", "Ein Saisonziel gegen ein anderes. Der Vorstand schlägt Ersatz vor.", 6, "ab 6"],
    ["Kader", `${PRON[LIEB.g][3]} freigeben`, `${LIEB.n} verkaufen, ohne dass es Vertrauen kostet.`, 8, "8"],
    ["Geld", "Notrücklage anzapfen", "Bis zur Hälfte der Rücklage, 4 Punkte je Viertel.", 4, "4", false, "nur im Transferfenster"],
    ["Risiko", "Alles auf eine Karte", "Alles frei, dafür ein höheres Ziel.", 20, "20", false, "nur im Transferfenster"],
  ];
  const links = `<section class="tafel">
    <header><h2>${V.typ}</h2><small>dein Vorstand</small></header>
    <p class="kl"><b>Er will Ergebnisse</b> und gibt dafür eher Geld frei. ${PRON[LIEB.g][2] === "ihr" ? "Seine Lieblingsspielerin" : "Seinen Lieblingsspieler"} und ein weicheres Ziel gibt er nur ungern her.</p>
    <div class="drei" style="margin-top:.6rem">${kasten("Vertrauen", de(V.wert), "von 10")}${kasten("Dein Gewicht", de(GEWICHT), "Punkte", "an", tip("Dein Gewicht im Gespräch", [["Vertrauen", "5,5"], ["mal", "1,25"], ["Gewicht", "6,9 Punkte", true]], "Eine Bitte geht durch, wenn dein Gewicht plus deine Gegenleistungen den Preis erreichen."))}${kasten("Gespräche", "1<small>von 2</small>", "noch frei")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was du ihm anbieten kannst</span><small>Punkte beim Antreiber</small></div>
    <div class="gl">${GEGEN.map(([n, satz, pkt]) => `<div class="glz"><div><h4>${n}</h4><p>${satz}</p></div><b>+${pkt}</b></div>`).join("")}</div>
    <div class="luft rest"></div>
    <div class="zw"><span class="ul">${PRON[LIEB.g][2] === "ihr" ? "Seine Lieblingsspielerin" : "Sein Lieblingsspieler"}</span><small>fest für Saison 1</small></div>
    <div class="lieb"><div class="bild" style="background-image:url('${BILD(LIEB.slug)}')"></div><div><h4 style="color:${klFarbe(LIEB.kl)}">${LIEB.n}</h4><p>${LIEB.kl} · ${LIEB.rasse} · Vertrag bis einschl. Saison 1</p><p>Gehalt <b>12,0 C</b> je Saison · Marktwert <b>37,6 C</b></p><p>Verlängern bringt <b class="gut">+0,3</b> Vertrauen, verkaufen kostet <b class="schlecht">1,0</b>.</p></div></div>
  </section>`;
  const reich = (preis) => preis <= GEWICHT ? `<span class="gut">reicht</span><small>dein Gewicht genügt</small>` : `<span class="warn">es fehlen ${de(preis - GEWICHT)}</span><small>mit Gegenleistung möglich</small>`;
  const mitte = `<section class="tafel">
    <header><h2>Worum bittest du?</h2><small>Ein Gespräch, eine Bitte</small>
      <div class="schritte">${["Bitte", "Angebot", "Antwort", "Ergebnis"].map((n, i) => `<span class="${i === 0 ? "an" : ""}"><i>${i + 1}</i>${n}</span>`).join("")}</div></header>
    <div class="bk"><span class="ul">Bitte</span><span class="ul">Preis</span><span class="ul">Reicht dein Gewicht von 6,9?</span><span></span></div>
    <div class="bitten">${BITTEN.map(([art, n, satz, preis, ptext, wahl, zu]) => `<div class="br ${wahl ? "wahl" : ""} ${zu ? "aus" : ""}">
      <div class="zt"><div class="marken"><span class="chip ${zu ? "zu" : ""}">${art}</span>${wahl ? `<span class="chip gut">Gewählt</span>` : ""}</div><h3>${n}</h3><p>${satz}</p></div>
      <div class="zs"><b style="color:${zu ? "var(--leise)" : "var(--gold)"}">${ptext}</b><small>Punkte</small></div>
      <div class="zf">${zu ? `<div class="rest" style="margin:0"><span class="null">heute nicht möglich</span><small>${zu}</small></div>` : `<div class="waage"><i style="width:${Math.min(100, GEWICHT / 25 * 100)}%"></i><em style="left:${preis / 25 * 100}%"></em></div><div class="rest">${reich(preis)}</div>`}</div>
      <span class="${zu ? "chip zu" : "kn " + (wahl ? "voll" : "")}">${zu ? "gesperrt" : wahl ? "gewählt" : "bitten"}</span>
    </div>`).join("")}</div>
  </section>`;
  const rechts = `<section class="tafel">
    <header><h2>Seine Einschätzung</h2><small>Fragen kostet nichts</small></header>
    <div class="gegen"><div><span class="ul">Dein Gewicht</span><b>${de(GEWICHT)}</b></div><em>gegen</em><div style="text-align:right"><span class="ul">Preis der Bitte</span><b style="color:var(--gold)">14</b></div></div>
    <div class="waage gross2"><i style="width:${GEWICHT / 25 * 100}%"></i><em style="left:${14 / 25 * 100}%"></em></div>
    <div class="rlz"><span>0</span><span>5</span><span>10</span><span>15</span><span>20</span><span>25</span></div>
    <div class="warum" style="margin-top:.6rem"><b>Es fehlen 7,1 Punkte.</b> Dein Vertrauen allein reicht für die Freigabe nicht. Biete im nächsten Schritt etwas an.</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Das würde reichen</span></div>
    ${zeilen([["Höheres Saisonziel", "6,9 + 8 = 14,9", "gut"], ["Zusatzziel und Vertrauen einsetzen", "6,9 + 5 + 3 = 14,9", "gut"], [`${PRON[LIEB.g][3]} verlängern und Zusatzziel`, "6,9 + 3 + 5 = 14,9", "gut"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was sich ändert, wenn er zustimmt</span></div>
    ${zeilen([["Freigabe", "90 % → 100 %"], ["Frei für Ablösen und Gebäude", "0,0 C → 27,6 C", "gut"], ["Gilt", "für die ganze Saison 1"], ["Gespräche in dieser Saison", "1 → 0 frei"]])}
    <div class="luft rest"></div>
    <div class="sprich">WEITER ZUM ANGEBOT</div>
    <p class="unter">Erst eine Vereinbarung verbraucht ein Gespräch.</p>
  </section>`;
  return `<div class="vor gsp">${links}${mitte}${rechts}</div>`;
}

// ---------- Budget ----------
function budget() {
  const rechnung = (titel, unter, zeilenListe, summe, einheit, fuss, farbe) => `<div class="rech" style="--rf:${farbe}"><h3>${titel}</h3><span class="ul">${unter}</span>
    ${zeilen(zeilenListe)}<div class="rsum"><b>${summe}</b><small>${einheit}</small></div><p class="kl">${fuss}</p></div>`;
  const HEBEL = [
    ["Ehrgeiz", "Saisonziel", [["Angriff", "Platz 6"], ["Ehrgeizig", "Platz 7"], ["Ziel des Vorstands", "Platz 8", 1], ["Bescheiden", "Platz 10"], ["Sicherheitskurs", "Platz 12"]]],
    ["Rücklage", "bleibt liegen", [["eisern", "41,6 C"], ["vorsichtig", "34,6 C"], ["normal", "27,7 C", 1], ["locker", "20,8 C"], ["mutig", "13,9 C"]]],
    ["Gehaltsrahmen", "Topf je Saison", [["Stars", "89,5 C"], ["großzügig", "85,5 C"], ["Vorschlag", "81,4 C", 1], ["diszipliniert", "77,3 C"], ["Sparkurs", "73,3 C"]]],
    ["Geld für Gebäude", "Anteil am Topf", [["Großer Ausbau", "30 %"], ["Ausbau", "20 %"], ["Kleiner Ausbau", "10 %"], ["Alles in den Kader", "0 %", 1]]],
  ];
  const links = `<section class="tafel">
    <header><h2>${V.typ}</h2><small>antwortet nach fester Regel</small></header>
    <p class="kl"><b>Er will Ergebnisse.</b> Ein höheres Saisonziel überzeugt ihn am meisten.</p>
    <div class="drei" style="margin-top:.6rem">${kasten("Vertrauen", de(5.5))}${kasten("Finanzwert", de(5.7), "", "", tip("Finanzwert", [["Kasse, Gehälter und Einnahmen", "5,7 von 10"]], "Je höher der Finanzwert, desto kleiner darf die Rücklage sein."))}${kasten("Ehrgeiz", de(8.3), "", "", tip("Ehrgeiz des Vorstands", [["Ehrgeiz", "8,3 von 10"]], "Ein ehrgeiziger Vorstand setzt höhere Ziele und zahlt für mutige Zusagen mehr."))}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Gewicht gegen Preis</span><small>6,9 gegen 0,0</small></div>
    <div class="waage gross2"><i style="width:${GEWICHT / 25 * 100}%"></i></div>
    ${zeilen([["Vertrauen 5,5 mal 1,25", "+6,9"], ["Bitten über den Vorschlag hinaus", "0,0"], ["So viel Luft hattest du", "+6,9 Punkte", "gut"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was das Ziel fürs Vertrauen heißt</span><small>Ziel Platz 8</small></div>
    ${zeilen([["Platz 8, das Ziel", "+0,7", "gut"], ["Platz 13, wo du heute stehst", "+0,1", "gut"], ["Platz 20", "−0,7", "schlecht"], ["Jeder Platz", "±0,12"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Wo du heute stehst</span><small>nach Spieltag 4</small></div>
    <div class="zwei eins">
      <div class="box"><span class="ul">Transfertopf</span><b>297,6<small>von 297,6 C ausgegeben</small></b><div class="fuell"><i style="width:100%;background:var(--stufe-orange)"></i></div><span>Frei <b>0,0 C</b></span></div>
      <div class="box"><span class="ul">Gehaltstopf</span><b>73,7<small>von 81,4 C gebunden</small></b><div class="fuell"><i style="width:${73.7 / 81.4 * 100}%;background:var(--stufe-blau)"></i></div><span>Frei <b>7,7 C</b> je Saison</span></div>
    </div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Kader</span><small>13 Spieler · mindestens 12 · voll sind 18</small></div>
    <div class="plaetze">${Array.from({ length: 18 }, (_, i) => `<i class="${i < 13 ? "an" : ""} ${i === 11 ? "pflicht" : ""} ${i >= 16 ? "jung" : ""}"></i>`).join("")}</div>
    <p class="kl" style="margin-top:.4rem">Fünf Plätze sind frei, die letzten zwei nur für Spieler bis 23. Mit 7,7 C freiem Gehalt passt noch <b>ein weiterer Spieler</b> zum üblichen Gehalt.</p>
    <div class="luft rest"></div>
    <div class="warum" style="border-color:var(--stufe-blau);background:rgba(92,208,255,.06)"><b>Die Vereinbarung steht.</b> Neu verhandeln kannst du erst wieder im Transferfenster nach Spieltag 10.</div>
  </section>`;
  const VER = [["Freigabe", "90 % Transfer · 90 % Gehalt", "aus dem Vertrauen 5,5"], ["Saisonziel", "Platz 8 von 20", "Vertrauen nach Platz: Platz 8 bringt +0,7, Platz 13 +0,1, Platz 20 kostet 0,7"], ["Rücklage", "27,7 C · normal", "unterschreiten kostet Vertrauen, sperrt aber nichts"], ["Gehaltsrahmen", "wie vorgeschlagen", "freiwillige Zusage, kein Deckel, kein Geldabzug"], ["Geld für Gebäude", "alles in den Kader", "nichts ist zweckgebunden"], ["Zusagen", "keine weiteren", ""], ["Geführt von", "dir selbst", "Gibst du den Bereich ab, führt die KI dasselbe Gespräch nach derselben Regel."]];
  const mitte = `<section class="tafel">
    <header><h2>Vereinbarung für Saison 1</h2><small>unterschrieben vor dem Draft</small><span class="chip gut" style="margin-left:auto">✓ Vereinbart</span></header>
    <div class="oben3">
      ${rechnung("Transfertopf", "Ablösen und Gebäude · feste Grenze", [["Kasse zum Start", "358,4 C"], ["Rücklage und Gehaltspuffer", "−27,7 C"], ["Freigabe", "90 %"], ["Umschichten zwischen den Töpfen", "±0,0 C"]], "297,6", "C", "Von 358,4 C Kasse bleiben <b>60,8 C</b> auf dem Konto.", "var(--gold)")}
      ${rechnung("Gehaltstopf", "Neue Verträge und Erhöhungen · feste Grenze", [["Tragbar aus Sponsor und Zielgehalt", "79,3 C"], ["Freigabe, nie unter 75 %", "90 %"], ["Plätze für den Kader zum Marktpreis", "+6,0 C"], ["Umschichten zwischen den Töpfen", "±0,0 C"]], "81,4", "C je Saison", "Das sind <b>4,07 C</b> je Spieltag.", "var(--stufe-blau)")}
      <div class="rech" style="--rf:var(--stufe-gruen)"><h3>Was vereinbart ist</h3><span class="ul">so steht es im Spielstand</span>
        <div class="ver">${VER.map(([a, b, c]) => `<div class="vz"${c ? tip(a, [[b, ""]], c) : ""}><span class="ul">${a}</span><b>${b}</b></div>`).join("")}</div></div>
    </div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Die vier Hebel des Gesprächs</span><small>gold ist, was du gewählt hast</small></div>
    <div class="hebel">${HEBEL.map(([n, was, st]) => `<div class="hb"><h4>${n}</h4><span class="ul">${was}</span>${st.map(([a, b, an]) => `<div class="${an ? "an" : ""}"><span>${a}</span><b>${b}</b></div>`).join("")}</div>`).join("")}</div>
    <div class="luft"></div>
    <div class="unten2">
      <div><div class="zw"><span class="ul">Wie es weitergeht</span></div>
        <div class="weiterg">${[["Vor dem Draft", "Vereinbarung unterschrieben", "gut"], ["Nach Spieltag 10", "Transferfenster: neu verhandeln möglich", ""], ["Nach Spieltag 20", "Abrechnung: Ziel Platz 8", ""], ["Vor Saison 2", "Neues Budgetgespräch, Pflichttermin", ""]].map(([a, b, f]) => `<div class="${f}"><i></i><span class="ul">${a}</span><b>${b}</b></div>`).join("")}</div></div>
      <div><div class="zw"><span class="ul">Am Tisch</span><small>jeder Manager verhandelt für sich</small></div>
        <div class="weg"><div><h4>Chris · Well Done</h4><p>selbst geführt</p></div><span class="chip gut">Unterschrieben</span></div>
        <div class="weg" style="opacity:.75"><div><h4>Neu verhandeln</h4><p>Das nächste Mal im Transferfenster.</p></div><span class="chip zu">nach Spieltag 10</span></div></div>
    </div>
    <div class="luft rest"></div>
    <div class="warum" style="border-color:var(--stufe-gruen);background:rgba(98,211,148,.06)"><b>Gezeigt ist gebucht.</b> Planer, Draft und Kaufsperre rechnen mit genau diesen Zahlen.</div>
  </section>`;
  return `<div class="vor bud">${links}${mitte}</div>`;
}

// ---------- Prämien ----------
function praemien() {
  const wahl = (titel, satz, stufen, chips) => `<div class="pw"><h3>${titel}</h3><p class="kl">${satz}</p>
    <div class="stufen">${stufen.map(([a, b], i) => `<span class="${i === 0 ? "an" : ""}"><b>${a}</b><small>${b}</small></span>`).join("")}</div>
    <div class="marken" style="display:flex;gap:.4rem;margin-top:.45rem">${chips.map((c) => `<span class="chip zu">${c}</span>`).join("")}</div></div>`;
  const links = `<section class="tafel">
    <header><h2>Mannschaftsprämien</h2><small>aus dem Gehaltstopf</small></header>
    ${wahl("Siegprämie", "Für jeden Sieg bekommt jeder eingesetzte Spieler einen festen Betrag.", [["Aus", "0 C"], ["0,01 C", "je Sieg und Einsatz"], ["0,02 C", "je Sieg und Einsatz"]], ["heute 0,00 C je Saison", "keine Wirkung"])}
    <div class="luft"></div>
    ${wahl("Treueprämie", "Verlängert ein Spieler, bekommt er einen Teil seines neuen Jahresgehalts sofort.", [["Aus", "0 C"], ["5 %", "des neuen Gehalts"], ["10 %", "des neuen Gehalts"]], ["heute 0,00 C", "keine Wirkung"])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was die Stufen kosten und bringen</span></div>
    <div class="dt stufen4"><div class="kp"><span class="li">Stufe</span><span>Kosten je Saison</span><span>Moral</span></div>
      ${[["Siegprämie 0,01 C", "rund 0,6 C", "+1"], ["Siegprämie 0,02 C", "rund 1,2 C", "+2"], ["Treueprämie 5 %", "bis 3,7 C", "+5"], ["Treueprämie 10 %", "bis 7,4 C", "+10"]].map(([a, b, c]) => `<div class="z"><span class="li">${a}</span><span class="t">${b}</span><span class="t"><b class="gut">${c}</b></span></div>`).join("")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Wer es am nötigsten hat</span><small>niedrigste Moral</small></div>
    ${zeilen([...KADER].sort((a, b) => a.moral - b.moral).slice(0, 4).map((s) => [`<span style="display:inline-flex;align-items:center">${sp(s)}</span>`, wk(s.moral, moralFarbe(s.moral))]))}
    <div class="luft rest"></div>
    <p class="kl">Die Treueprämie gilt nur für die 13 Verträge, die nach Saison 1 auslaufen, und nur, wenn du verlängerst.</p>
  </section>`;
  const K = [...KADER].sort((a, b) => b.gehalt - a.gehalt);
  const mitte = `<section class="tafel">
    <header><h2>Spielerprämien</h2><small>was jeder mit den gewählten Stufen bekommt</small><span class="schild">13 Spieler</span></header>
    <div class="st t1 pt13" style="grid-template-columns: minmax(0, 1fr) 4.6rem 7.6rem 7.4rem 6.6rem 6.2rem 5.6rem">
      <div class="kp"><span class="li">Spieler</span><span class="mi">Moral</span><span class="sort">Gehalt je Saison</span><span>Vertrag bis</span><span>Siegprämie</span><span>Treueprämie</span><span>Wirkung</span></div>
      ${K.map((s) => `<div class="z"><span class="li">${sp(s)}<small>${s.kl}${s.n === LIEB.n ? ` · ${PRON[s.g][3]}` : ""}</small></span><span class="mi">${wk(s.moral, moralFarbe(s.moral))}</span><span class="t"><b>${de(s.gehalt)} C</b><small>${de(s.gehalt / 20, 2)} je ST</small></span><span>einschl. S1</span><span class="nix">–</span><span class="nix">–</span><span class="nix">–</span></div>`).join("")}
    </div>
  </section>`;
  const rechts = `<section class="tafel">
    <header><h2>Kosten und Wirkung</h2><span class="chip gut" style="margin-left:auto">Im Rahmen</span></header>
    <div class="zw" style="margin-top:0"><span class="ul">Gehaltstopf 81,4 C</span><small>Freigabe 90 %</small></div>
    <div class="stapel"><i style="flex:73.7;background:var(--stufe-blau)"></i><i style="flex:0 0 3px;background:var(--gold)"></i><i style="flex:7.7;background:#222a3a"></i></div>
    <div class="dt topf">${[["Gebunden durch Verträge", 73.7, "var(--stufe-blau)"], ["Prämien, fest geplant", 0.0, "var(--gold)"], ["Frei", 7.7, "#3a4458"]].map(([n, x, f]) => `<div class="z"><span class="li"><i style="background:${f}"></i>${n}</span><span class="t"><b>${de(x)} C</b></span></div>`).join("")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Woraus die Summe besteht</span></div>
    ${zeilen([["Siegprämie, erwartet", "0,00 C"], ["Treueprämie, falls alle bleiben", "0,00 C"], ["Schon gebucht in dieser Saison", "0,00 C"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was es bringt</span></div>
    <div class="zwei">${kasten("Moral im Kader", `<span class="wk s4">63</span>`, "mittel · ohne Prämie")}${kasten("Vorstand", "±0,0", "Vertrauen bleibt gleich")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Passt es in den Topf?</span><small>frei sind 7,7 C</small></div>
    <div class="passt">${[["Siegprämie 0,01 C", 0.6], ["Siegprämie 0,02 C", 1.2], ["Treueprämie 5 %", 3.7], ["Treueprämie 10 %", 7.4], ["Beide auf der höchsten Stufe", 8.6]].map(([a, v]) => `<div${tip(a, [["Kosten je Saison, höchstens", de(v) + " C"], ["Frei im Gehaltstopf", "7,7 C"], [v > 7.7 ? "Es fehlen" : "Es bleiben", de(Math.abs(7.7 - v)) + " C"]], v > 7.7 ? "Der Vorstand lässt die Stufe nicht zu, solange der Topf nicht reicht." : "Die Stufe passt in den Gehaltstopf.")}><span>${a}</span><div class="fuell"><i style="width:${Math.min(100, v / 8.6 * 100)}%;background:${v > 7.7 ? "var(--stufe-rot)" : "var(--gold)"}"></i><u style="left:${7.7 / 8.6 * 100}%"></u></div><b class="${v > 7.7 ? "schlecht" : ""}">${de(v)} C</b></div>`).join("")}</div>
    <p class="unter" style="text-align:left">Der Strich zeigt, was frei ist. Was darüber liegt, geht erst, wenn ein Gehalt wegfällt oder der Vorstand mehr freigibt.</p>
    <div class="luft rest"></div>
    <div class="sprich">PRÄMIEN FESTLEGEN</div>
    <p class="unter">Gilt ab dem nächsten Spieltag. Jederzeit änderbar.</p>
  </section>`;
  return `<div class="vor pra">${links}${mitte}${rechts}</div>`;
}

// ---------- Bilanz ----------
function bilanz() {
  const B = [...KADER].sort((a, b) => b.abl - a.abl).map((s) => { const soll = s.abl / 20, je = s.pp / s.eins; return { ...s, soll, je, diff: je - soll, wert: s.mw - s.abl }; });
  const trend = (x) => x.eins < 3 ? ["zu wenig gespielt", "zu"] : x.diff >= 0.3 ? ["liefert", "gut"] : x.diff > -0.35 ? ["im Soll", ""] : ["unter Soll", "warn"];
  const ppSum = sum("pp"), wertSum = 295.9 - sum("abl");
  const links = `<section class="tafel">
    <header><h2>Deine Neuzugänge</h2><small>Saison 1 · Stand nach Spieltag 4 · alle 13 kamen im Draft</small><span class="schild">Urteil nach Spieltag 10</span></header>
    <div class="st t1 pt13" style="grid-template-columns: minmax(0, 1fr) 5.4rem 5.2rem 5.2rem 4.6rem 5.6rem 4.6rem 5.2rem 5.8rem 5.2rem 4.6rem 9.6rem">
      <div class="kp"><span class="li">Spieler</span><span class="sort">Ablöse</span><span>Gehalt</span><span>Einsätze</span><span>PP</span><span>PP je Einsatz</span><span>Soll</span><span>± Soll</span><span>Marktwert</span><span>Wert ±</span><span class="mi">Moral</span><span class="li">Trend heute</span></div>
      ${B.map((x) => { const [t, f] = trend(x); return `<div class="z"${tip(x.n, [["Gekauft", "im Draft vor Spieltag 1"], ["Ablöse", `${de(x.abl)} C`], ["Erwartung beim Kauf", `${de(x.soll)} PP je Einsatz`], ["Bisher", `${de(x.pp)} PP in ${x.eins} Einsätzen`], ["Urteil des Vorstands", x.eins < 3 ? "erst ab 3 Einsätzen" : t, true]], "Die Erwartung wird beim Kauf festgehalten und ändert sich danach nicht mehr.")}><span class="li">${sp(x)}<small>${x.kl}</small></span><span class="t">${de(x.abl)}</span><span class="t">${de(x.gehalt)}</span><span class="t">${x.eins}<small>von 8</small></span><span class="t"><b>${de(x.pp)}</b></span><span class="t">${de(x.je)}</span><span class="t null">${de(x.soll)}</span><span class="t ${x.eins < 3 ? "null" : x.diff >= 0 ? "auf" : "ab"}">${vz(x.diff)}</span><span class="t">${de(x.mw)}</span><span class="t ${x.wert >= 0 ? "auf" : "ab"}">${vz(x.wert)}</span><span class="mi">${wk(x.moral, moralFarbe(x.moral))}</span><span class="li"><span class="chip ${f}">${t}</span></span></div>`; }).join("")}
      <div class="z summe"><span class="li">13 Neuzugänge</span><span class="t">${de(sum("abl"))}</span><span class="t">${de(73.7)}</span><span class="t">${sum("eins")}</span><span class="t">${de(ppSum)}</span><span class="t">${de(ppSum / sum("eins"))}</span><span></span><span></span><span class="t">${de(295.9)}</span><span class="t ab">${vz(wertSum)}</span><span class="mi">${wk(63, 4)}</span><span></span></div>
    </div>
  </section>`;
  const n = (f) => B.filter((x) => trend(x)[1] === f).length;
  const rechts = `<section class="tafel">
    <header><h2>Urteil des Vorstands</h2><small>kommt zweimal je Saison</small></header>
    <div class="zw" style="margin-top:0"><span class="ul">Bis zur Halbzeit-Bilanz</span><small>noch 6 Spieltage</small></div>
    <div class="lauf"><i style="width:40%"></i></div><div class="rlz"><span>Spieltag 4</span><span>Halbzeit nach 10</span></div>
    <div class="luft"></div>
    <div class="zwei">${kasten("Ablösen", "297,6 C", "für 13 Spieler")}${kasten("PP der Neuen", de(ppSum), "100 % der Team-PP")}${kasten("Wertzuwachs", `<span class="schlecht">${vz(wertSum)} C</span>`, "Marktwert gegen Ablöse")}${kasten("Schon ein Urteil", `${B.filter((x) => x.eins >= 3).length}<small>von 13</small>`, "ab 3 Einsätzen")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Wäre heute Halbzeit</span></div>
    <div class="trend"><div class="tl"><i></i><em style="left:${(0.05 + 0.3) / 0.6 * 100}%"></em></div><div class="rlz"><span>−0,3</span><span>±0</span><span>+0,3</span></div></div>
    ${zeilen([["Liefert", `${n("gut")} Spieler`, "gut"], ["Im Soll", `${n("")} Spieler`], ["Unter Soll", `${n("warn")} Spieler`, "warn"], ["Zu wenig gespielt", `${n("zu")} Spieler`], ["Wirkung aufs Vertrauen", "etwa +0,05", "gut"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">So urteilt er</span></div>
    ${zeilen([["Erstes Urteil", "nach Spieltag 10"], ["Zweites Urteil", "nach Spieltag 20"], ["Gezählt wird ein Spieler", "ab 3 Einsätzen"], ["Wirkung je Saison", "höchstens ±0,3"], ["Geld oder Sperre", "nie"]])}
    <div class="luft rest"></div>
    <p class="kl">Abgänge zählen nicht mit. Wer verkauft wurde, steht hier weiter mit dem Vermerk „verkauft“.</p>
  </section>`;
  return `<div class="vor bil">${links}${rechts}</div>`;
}

// ---------- Kabine (dieselbe Ansicht wie Team → Kapitän, dazu die Stimmung im Kader) ----------
function kabine() {
  const KAP = wer("Grolok Stonewhisper"), VIZE = wer("Elythra");
  const WIRK = [["Rückhalt", 5.0, "Moralverlust je Ereignis −5,0"], ["Aufrichten", 3.2, "+1,6 Moral für alle nach einem verlorenen Spieltag"], ["Kabinenfrieden", 2.8, "Ärger aus Forderungen und Bank −17 %"], ["Draht zum Vorstand", 2.6, "Vorstands-Druck −1,0"], ["Strahlkraft", 3.5, "Team-Anteil am Werbegeld +3,5 Punkte"], ["Spielplan", 2.4, "Kapitäns-Karte bis +0,5 Form", true], ["Nervenstärke", 2.2, "bis +0,3 Form im Rivalen-Duell", true], ["Härte", 0.7, "Erschöpfung baut sich 1,0 % langsamer auf"]];
  const links = `<section class="tafel">
    <header><h2>Kapitän</h2><small>für Saison 1 gewählt</small><span class="chip" style="margin-left:auto"${tip("Eine Ansicht, zwei Türen", [["Office", "Kachel Kabine"], ["Team", "Reiter Kapitän"]], "Beide öffnen dieselbe Ansicht. Die alte Kabine mit der zweiten Kapitänswahl entfällt.")}>auch unter Team</span></header>
    <div class="lieb kap"><div class="bild" style="background-image:url('${BILD(KAP.slug)}')"></div><div><h4 style="color:${klFarbe(KAP.kl)}">${KAP.n}</h4><p>${KAP.kl} · ${KAP.rasse} · Antreiber</p><p><span class="chip gut">Selbstlos</span> <span class="chip gut">Redegewandt</span></p></div></div>
    <p class="kl" style="margin-top:.5rem"><b>Vize ${VIZE.n}</b> gibt die Hälfte ${PRON[VIZE.g][2] === "ihr" ? "ihrer" : "seiner"} besten Wirkung dazu und trägt die Binde, wenn ${KAP.n} ausfällt.</p>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Was die Binde kann</span><small>Summe <b style="color:var(--gold)">+22,4</b> mit Vize</small></div>
    <div class="wirk">${WIRK.map(([n, x, satz, gold]) => `<div class="wz"><span style="${gold ? "color:var(--gold)" : ""}">${n}</span><div class="fuell"><i style="width:${x / 5 * 100}%;background:${gold ? "var(--gold)" : "var(--stufe-gruen)"}"></i></div><b class="${gold ? "" : "gut"}" style="${gold ? "color:var(--gold)" : ""}">+${de(x)}</b><small>${satz}</small></div>`).join("")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Wer es sonst könnte</span><small>Summe der Wirkungen</small></div>
    ${zeilen([[`<span style="display:inline-flex;align-items:center">${sp(VIZE)}<i class="mk">V</i></span>`, "+19,8"], [`<span style="display:inline-flex;align-items:center">${sp(wer("Dorga"))}</span>`, "+17,1"], [`<span style="display:inline-flex;align-items:center">${sp(wer("Greybeard"))}</span>`, "+15,4"]])}
    <div class="luft rest"></div>
    <div class="weg"><div><h4>Kapitän wechseln</h4><p>Einmal je Saison, kostet kein Geld.</p></div><span class="kn">wechseln</span></div>
  </section>`;
  const BEWEGT = { "Grolok Stonewhisper": ["wünscht leichtes Training", "heute mittel", "warn"], Dorga: ["8 Einsätze zugesagt", "Stand 2 · bis Spieltag 4 waren 2 nötig", ""], Runenhuhn: ["spielt wenig", "3 von 8 Einsätzen", "warn"], Sage: ["sitzt fast nur auf der Bank", "1 von 8 Einsätzen", "schlecht"], Amber: ["läuft rund", "beste Player Points im Kader", "gut"], Elythra: [`${wer("Elythra").g === "w" ? "Spielerin" : "Spieler"} des Tages`, "an Spieltag 4", "gut"] };
  const pfeil = (f) => f > 0 ? `<span class="auf">▲</span>` : f < 0 ? `<span class="ab">▼</span>` : `<span class="null">–</span>`;
  const K = [...KADER].sort((a, b) => a.moral - b.moral);
  const mitte = `<section class="tafel">
    <header><h2>Stimmung in der Kabine</h2><small>wer zufrieden ist und was jeden bewegt</small><span class="schild">Moral im Schnitt 63</span></header>
    <div class="st t1 pt13" style="grid-template-columns: minmax(0, 14rem) 4.6rem 3.6rem 5.4rem minmax(0, 1fr) 5.6rem">
      <div class="kp"><span class="li">Spieler</span><span class="mi sort hoch">Moral</span><span class="mi">Form</span><span>Einsätze</span><span class="li" style="padding-left:1rem">Was die Spieler bewegt</span><span>Vertrag</span></div>
      ${K.map((s) => { const b = BEWEGT[s.n]; return `<div class="z"><span class="li">${sp(s)}${s.n === KAP.n ? `<i class="mk du">K</i>` : s.n === VIZE.n ? `<i class="mk">V</i>` : ""}</span><span class="mi">${wk(s.moral, moralFarbe(s.moral))}</span><span class="mi">${pfeil(s.form)}</span><span class="t">${s.eins}<small>von 8</small></span><span class="li" style="padding-left:1rem">${b ? `<b class="${b[2]}" style="font-weight:600">${b[0]}</b><small>${b[1]}</small>` : `<span class="null">nichts Besonderes</span>`}</span><span class="t">läuft aus</span></div>`; }).join("")}
    </div>
  </section>`;
  const TAGE = [[1, "Black Panthers", "3:2", "+0,5", ["Kapitäns-Karte +0,5 Form"]], [2, "Vierergruppe", "–", "+0,8", ["Nervenstärke +0,5 Form", "Kapitäns-Karte +0,5 Form"]], [3, "Cold Steel", "0:5", "±0,0", ["Aufrichten +1,6 Moral"]], [4, "Crownless Kings", "2:3", "+0,2", ["Kapitäns-Karte +0,2 Form", "Aufrichten +1,6 Moral"]]];
  const rechts = `<section class="tafel">
    <header><h2>Was die Binde bewirkt hat</h2><small>gebucht, nicht gewürfelt</small></header>
    <div class="zwei">${kasten("Moral gepuffert", `<span class="gut">+0,2</span>`, "Punkte im Kader")}${kasten("Form gebucht", `<span class="gut">+3,2</span>`, "Punkte in der Wertung")}${kasten("Vorstands-Druck", `<span class="gut">−1,0</span>`, "Draht zum Vorstand")}${kasten("Werbegeld", `<span class="gut">+3,5</span>`, "Punkte Team-Anteil")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Spieltag für Spieltag</span></div>
    <div class="dt tage"><div class="kp"><span class="li">ST</span><span class="li">Gegner</span><span>Erg.</span><span>Form</span><span class="li" style="padding-left:.8rem">Wirkung</span></div>
      ${TAGE.map(([st, g, e, f, w]) => `<div class="z"><span class="li"><b>${st}</b></span><span class="li">${g}</span><span class="t">${e}</span><span class="t auf">${f}</span><span class="li" style="padding-left:.8rem;gap:.3rem;flex-wrap:wrap">${w.map((x) => `<span class="chip ${x.includes("Moral") ? "gut" : ""}" style="letter-spacing:.02em;text-transform:none;font-size:.74rem">${x}</span>`).join("")}</span></div>`).join("")}</div>
    <div class="luft"></div>
    <div class="zw"><span class="ul">Wechsel mitten in der Saison</span></div>
    ${zeilen([["Wie oft", "einmal je Saison"], ["Unruhe im Kader", "−3 Moral für zwei Spieltage", "schlecht"], ["Der Neue", "wirkt am ersten Spieltag nur halb"], ["Der Abgesetzte", "−5 Moral, Ehrgeizige bis −15", "schlecht"]])}
    <div class="luft"></div>
    <div class="zw"><span class="ul">Postfach der Kabine</span></div>
    <div class="weg"><div><h4>Kapitän ernannt</h4><p>${KAP.n} trägt die Binde, Vize ist ${VIZE.n}.</p></div><span class="chip zu">vor Spieltag 1</span></div>
    <div class="weg"><div><h4>Trainingswunsch</h4><p>${KAP.n} wünscht leichtes Training.</p></div><span class="chip warn">offen</span></div>
    <div class="luft rest"></div>
    <p class="kl">Was bisher unter „Front Office Notizen“ stand (Merkliste, Ausläufer, Entscheidungen), steht jetzt auf der Startseite unter „Was zu tun ist“.</p>
  </section>`;
  return `<div class="vor kab">${links}${mitte}${rechts}</div>`;
}
