// MOCKUP, kein Spielcode. Beispielwelt für die Bestenlisten-Seiten (22.12.): 9 Saisons, die laufende steht nach 13 von 20 Spieltagen.
// Alle Zahlen sind erzeugte Beispielwerte, aber nach den Regeln des Spiels gebaut, damit jede Summe zu ihrer Auflistung im Hover passt:
// höchstens 1 Einsatz je Spieltag (20 je Saison), jede Disziplin höchstens zweimal je Saison, Platz je Einsatz im ganzen Starterfeld
// beider Ligen (40 Teams × Plätze der Disziplin), Player Points je Einsatz höchstens 5,0 (Platz 1).
// Namen, Klassen und Völker stammen aus data/generated/oly-player-stats.json, die Zuordnung zu Teams und alle Leistungen sind erfunden.
const LAUFEND = 9, GESPIELT = 13;
// In der laufenden Saison sind 13 Spieltage gespielt, also 26 Austragungen: sechs Disziplinen schon zweimal, vierzehn einmal.
const MAL_LAUFEND = (d) => DISZ.indexOf(d) % 10 < 3 ? 2 : 1;
const austragungen = (d) => (LAUFEND - 1) * 2 + MAL_LAUFEND(d);
const MEISTER = { 1: "R-C", 2: "D-L", 3: "G-G", 4: "W-D", 5: "G-G", 6: "S-C", 7: "B-P", 8: "V-V" };

// VORSCHLAG Medaillen-Wertung (Chris, 22.12.: Gold 5, Silber 3, Bronze 1, dahinter Kommawerte). Jeder Einsatz zählt genau einmal,
// in seiner besten Stufe. Die Zähler im Spiel (top10, top25, top50) enthalten die besseren Plätze, deshalb wird hier nach Platz gewertet.
const MP_STUFEN = [
  { k: "g", name: "Gold", lang: "Platz 1", bis: 1, wert: 5 },
  { k: "si", name: "Silber", lang: "Platz 2", bis: 2, wert: 3 },
  { k: "b", name: "Bronze", lang: "Platz 3", bis: 3, wert: 1 },
  { k: "p10", name: "Platz 4 bis 10", lang: "Platz 4 bis 10", bis: 10, wert: .5 },
  { k: "p25", name: "Platz 11 bis 25", lang: "Platz 11 bis 25", bis: 25, wert: .2 },
  { k: "p50", name: "Platz 26 bis 50", lang: "Platz 26 bis 50", bis: 50, wert: .1 },
];
const mpFuerPlatz = (pl) => { for (const st of MP_STUFEN) if (pl <= st.bis) return st.wert; return 0; };

const POOL = [["Greybeard", "Tank", "Human", "greybeard"], ["Kat", "Sprinter", "Divine", "kat"], ["Amber", "Rogue", "Human", "amber"], ["Nysha", "Overseer", "Voidborn", "nysha"], ["Lady Arthas", "Rogue", "Demon", "lady-arthas"], ["Geralt", "Templar", "Human", "geralt"], ["Olaf", "Berserker", "Human", "olaf"], ["Kitsuna", "Overseer", "Animal", "kitsuna"], ["Tahra", "Badass", "Human", "tahra"], ["Astarra", "Warlord", "Demon", "astarra"], ["Duke Mihawk", "Bard", "Human", "duke-mihawk"], ["Queen Fjorna", "Charger", "Elf", "queen-fjorna"], ["Archmage Phoenix", "Mage", "Divine", "archmage-phoenix"], ["Alistair", "Hero", "Human", "alistair"], ["Mechatron", "Berserker", "Construct", "mechatron"], ["Dusk", "Tactician", "Human", "dusk"], ["Evie", "Templar", "Human", "evie"], ["Kyori", "Rogue", "Aqua", "kyori"], ["Bonecrusher", "Warlord", "Human", "bonecrusher"], ["Enchantress", "Overseer", "Elf", "enchantress"], ["Frostveil", "Mage", "Demon", "frostveil"], ["Drax", "Tank", "Dwarf", "drax"], ["Isabella", "Rogue", "Human", "isabella"], ["Dualis", "Hero", "Divine", "dualis"], ["Ultralisk", "Charger", "Animal", "ultralisk"], ["Lyranael", "Templar", "Divine", "lyranael"], ["Lyssara", "Tactician", "Divine", "lyssara"], ["Batman", "Tactician", "Human", "batman"], ["Citrine Miri", "Warlord", "Demon", "citrine-miri"], ["King Arthur", "Templar", "Human", "king-arthur"], ["Depholia", "Tactician", "Divine", "depholia"], ["Fleshbreed", "Templar", "Demon", "fleshbreed"], ["Rotheronis", "Bard", "Animal", "rotheronis"], ["Leona", "Bard", "Divine", "leona"], ["Incuboss", "Overseer", "Demon", "incuboss"], ["Calm H Dale", "Hero", "Human", "calm-h-dale"], ["Thresh", "Tank", "Construct", "thresh"], ["Soul Reaper", "Templar", "Divine", "soul-reaper"], ["Mirrora", "Overseer", "Construct", "mirrora"], ["Captain Morrow", "Hero", "Human", "captain-morrow"], ["Malagor", "Templar", "Demon", "malagor"], ["Jump & Slash", "Charger", "Animal", "jump-slash"], ["Sir Lancelot", "Templar", "Human", "sir-lancelot"], ["White Wing", "Hero", "Divine", "white-wing"], ["Shiyome", "Bard", "Human", "shiyome"], ["Grimbeard", "Templar", "Dwarf", "grimbeard"], ["Verdant Spike", "Templar", "Animal", "verdant-spike"], ["Celestus", "Tactician", "Dragon", "celestus"], ["Watcher", "Rogue", "Lizard", "watcher"], ["Aegon", "Templar", "Human", "aegon"], ["Venyssa", "Hero", "Demon", "venyssa"], ["Bird Guardian", "Tactician", "Construct", "bird-guardian"], ["Philip Marlowe", "Overseer", "Construct", "philip-marlowe"], ["Kaelen Draugrim", "Warlord", "Human", "kaelen-draugrim"], ["Leonardo", "Badass", "Human", "leonardo"], ["Kaerie", "Bard", "Elf", "kaerie"], ["Morkel", "Tactician", "Plant", "morkel"], ["Sovereign", "Warlord", "Construct", "sovereign"], ["Vesha Mal'kira", "Overseer", "Human", "vesha-mal-kira"], ["Emperor Dracula", "Templar", "Human", "emperor-dracula"], ["Rhaegor", "Templar", "Lizard", "rhaegor"], ["Mysterio", "Rogue", "Human", "mysterio"], ["Idol", "Overseer", "Demon", "idol"], ["Skynd", "Badass", "Divine", "skynd"], ["Sir Mordred", "Warlord", "Human", "sir-mordred"], ["Pyrrhakos", "Tank", "Lizard", "pyrrhakos"], ["Amarra", "Templar", "Lizard", "amarra"], ["Viper", "Charger", "Human", "viper"], ["Vel'Zhara", "Hero", "Demon", "vel-zhara"], ["Lewis", "Warlord", "Human", "lewis"], ["Big Red Machine", "Warlord", "Demon", "big-red-machine"], ["Warchief Gralka", "Warlord", "Orc", "warchief-gralka"], ["Avalon", "Charger", "Human", "avalon"], ["Vee Valor", "Bard", "Human", "vee-valor"], ["Vader", "Bard", "Human", "vader"], ["Sunahime", "Berserker", "Human", "sunahime"], ["Sleipnir", "Charger", "Divine", "sleipnir"], ["Mister Grinwell", "Templar", "Demon", "mister-grinwell"], ["Lacriel", "Hero", "Divine", "lacriel"], ["Lok Than", "Hero", "Aqua", "lok-than"], ["Zor'ka", "Bard", "Orc", "zor-ka"], ["Tirion", "Sprinter", "Animal", "tirion"], ["Kael'Thor", "Templar", "Demon", "kael-thor"], ["Kyrion", "Overseer", "Demon", "kyrion"], ["Cari", "Charger", "Animal", "cari"], ["Vynaera", "Hero", "Dragon", "vynaera"], ["Talyra", "Tactician", "Alien", "talyra"], ["Sareth", "Templar", "Lizard", "sareth"], ["Leyla", "Bard", "Human", "leyla"], ["Greed", "Charger", "Demon", "greed"], ["Diliaai", "Mage", "Demon", "diliaai"], ["Ezekai", "Badass", "Divine", "ezekai"], ["Shagath", "Charger", "Animal", "shagath"], ["Timeus", "Charger", "Divine", "timeus"], ["Pooka", "Berserker", "Animal", "pooka"], ["Stormblade", "Rogue", "Human", "stormblade"], ["Nyxara", "Bard", "Voidborn", "nyxara"], ["Haley", "Rogue", "Elf", "haley"], ["Shen", "Bard", "Human", "shen"], ["Helena", "Hero", "Human", "helena"], ["Gearbloom", "Bard", "Elf", "gearbloom"], ["Thunderhorn", "Charger", "Animal", "thunderhorn"], ["Valindra", "Rogue", "Elf", "valindra"], ["Bree", "Hero", "Human", "bree"], ["Zahir Marketing", "Overseer", "Demon", "zahir-marketing"], ["D'Artagnon", "Hero", "Human", "d-artagnon"], ["Thompson", "Warlord", "Human", "thompson"], ["Grakthar", "Tactician", "Orc", "grakthar"], ["Septunia", "Bard", "Human", "septunia"], ["Jurok Donaito", "Rogue", "Voidborn", "jurok-donaito"], ["Shiro", "Badass", "Animal", "shiro"], ["Tririath", "Bard", "Dragon", "tririath"], ["Umbrafond", "Berserker", "Plant", "umbrafond"], ["Valyra", "Templar", "Orc", "valyra"], ["Chainbreaker", "Warlord", "Elf", "chainbreaker"], ["William Wallace", "Hero", "Human", "william-wallace"], ["Hellraiser", "Mage", "Demon", "hellraiser"], ["Col Williams", "Tactician", "Human", "col-williams"], ["Grak Steinhaut", "Tank", "Mutant", "grak-steinhaut"], ["Kurator Drusk", "Templar", "Orc", "kurator-drusk"], ["Huntress", "Rogue", "Elf", "huntress"], ["Rifle Bot-Z", "Berserker", "Construct", "rifle-bot-z"], ["King Gorak", "Templar", "Aqua", "king-gorak"], ["Fred", "Tank", "Human", "fred"], ["Brujo Oso", "Charger", "Animal", "brujo-oso"], ["Nightfang", "Rogue", "Human", "nightfang"], ["Zelvaira", "Overseer", "Divine", "zelvaira"], ["Shadowmask", "Rogue", "Human", "shadowmask"], ["Kael Rex", "Templar", "Human", "kael-rex"], ["Dreamseer", "Bard", "Elf", "dreamseer"], ["Vince Valor", "Mage", "Human", "vince-valor"], ["Calamity", "Tactician", "Construct", "calamity"], ["Vorro", "Rogue", "Human", "vorro"], ["Chaska Envy", "Overseer", "Animal", "chaska-envy"], ["Mortivane", "Bard", "Human", "mortivane"], ["Zelda", "Rogue", "Elf", "zelda"], ["Roc", "Berserker", "Animal", "roc"], ["Nysera", "Rogue", "Human", "nysera"], ["Stonespire", "Templar", "Dragon", "stonespire"], ["Zack", "Badass", "Human", "zack"], ["Tidecrusher", "Warlord", "Aqua", "tidecrusher"], ["Nyx", "Sprinter", "Human", "nyx"], ["Bastion", "Badass", "Construct", "bastion"], ["Dragonslayer", "Warlord", "Orc", "dragonslayer"], ["Vyrax", "Charger", "Tauren", "vyrax"], ["Khaleesi", "Hero", "Human", "khaleesi"], ["Monk Hans", "Berserker", "Human", "monk-hans"], ["Rikar", "Rogue", "Human", "rikar"], ["Kuro Ren", "Overseer", "Human", "kuro-ren"], ["Crusader", "Hero", "Human", "crusader"], ["Dawn", "Tactician", "Elf", "dawn"], ["Speedfrenzy", "Charger", "Orc", "speedfrenzy"], ["Mamkred", "Templar", "Elf", "mamkred"], ["Mavra", "Charger", "Orc", "mavra"], ["Bloodraven", "Rogue", "Human", "bloodraven"], ["Darkwing", "Overseer", "Demon", "darkwing"], ["Skeletor", "Rogue", "Divine", "skeletor"], ["Scytherider", "Rogue", "Divine", "scytherider"]];

const SPIELER = (function () {
  const R = zufall(20261222), zw = (a, b) => a + (b - a) * R(), ganz = (a, b) => Math.floor(zw(a, b + 1));
  const TK = Object.keys(TEAMS).filter((k) => k !== MEIN);
  const PP = [[1, 5.0], [2, 4.5], [3, 4.3], [6, 3.9], [8, 3.6], [19, 2.8], [24, 2.5], [50, 1.6], [71, 1.0], [100, .8], [150, .4], [240, .1]];
  const ppAus = (pl) => { if (pl === 1) return 5; let i = 1; while (i < PP.length - 1 && PP[i][0] < pl) i++; const [a, x] = PP[i - 1], [b, y] = PP[i]; const w = x + (y - x) * Math.min(1, (pl - a) / (b - a)); return Math.max(.1, Math.min(4.8, Math.round((w + zw(-.15, .15)) * 10) / 10)); };
  const mische = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const liste = [];
  function baue(vor, s, plan) {
    const [name, klasse, rasse, slug] = vor, ber = KLASSE_BER[klasse];
    const eigen = mische(DISZ.filter((d) => d.ber === ber)), fremd = mische(DISZ.filter((d) => d.ber !== ber)).slice(0, 6);
    const kann = [...eigen.map((d, i) => [d, [1.75, 1.5, 1.3, 1.15, 1][i]]), ...fremd.map((d) => [d, zw(.55, .9)])];
    const { von, bis, stationen, status = "aktiv", leben = 1, leben2 = false } = plan;
    const gipfel = ganz(von + 1, Math.max(von + 1, bis - 1)), eins = [];
    for (let k = von; k <= bis; k++) {
      let sk = s - .012 * Math.abs(k - gipfel) + zw(-.012, .012);
      if (leben2) sk -= .03 * Math.max(0, 3 - (k - von));
      sk = Math.min(.99, sk);
      const team = stationen.find((x) => k >= x.von && k <= x.bis).t;
      let e = k === LAUFEND ? ganz(8, 13) : R() < .12 ? ganz(6, 11) : ganz(14, 20);
      const lose = kann.flatMap(([d, aff]) => k === LAUFEND && MAL_LAUFEND(d) === 1 ? [[d, aff]] : [[d, aff], [d, aff]]);
      for (let n = 0; n < e && lose.length; n++) {
        const sum = lose.reduce((a, [, aff]) => a + aff * aff, 0); let z = R() * sum, i = 0;
        while (i < lose.length - 1 && (z -= lose[i][1] * lose[i][1]) > 0) i++;
        const [d, aff] = lose.splice(i, 1)[0], feld = d.slots * 40, pl = Math.min(feld, 1 + Math.floor((60 + .6 * feld) * (1 - sk) / aff * 3 * R()));
        eins.push({ s: k, d: d.id, t: team, pl, pp: ppAus(pl), sds: pl === 1 && R() < .4 ? 1 : 0 });
      }
    }
    liste.push({ id: liste.length, name, klasse, rasse, slug, ber, von, bis, stationen, status, leben, eins, awards: [], titel: [] });
  }
  const eineStation = (von, bis, t) => [{ t: t ?? TK[ganz(0, TK.length - 1)], von, bis }];
  function stationen(von, bis, letzte) {
    const n = bis - von >= 5 ? ganz(1, 3) : bis - von >= 2 ? ganz(1, 2) : 1, st = []; let a = von;
    for (let i = 0; i < n; i++) { const b = i === n - 1 ? bis : Math.min(bis - (n - 1 - i), a + ganz(1, Math.max(1, Math.round((bis - von) / n)))); st.push({ t: i === n - 1 && letzte ? letzte : TK[ganz(0, TK.length - 1)], von: a, bis: b }); a = b + 1; }
    return st;
  }
  const FEST = {
    "Greybeard": { von: 1, bis: 9, stationen: [{ t: "D-L", von: 1, bis: 3 }, { t: "G-G", von: 4, bis: 9 }] },
    "Amber": { s: .978, von: 1, bis: 9, stationen: [{ t: "W-D", von: 1, bis: 4 }, { t: "B-P", von: 5, bis: 7 }, { t: MEIN, von: 8, bis: 9 }] },
    "Olaf": { s: .976, von: 1, bis: 6, status: "beendet", stationen: [{ t: "V-V", von: 1, bis: 6 }] },
    "Geralt": { von: 1, bis: 7, status: "ausland", stationen: [{ t: "S-C", von: 1, bis: 7 }] },
    "Tahra": { von: 2, bis: 9, stationen: [{ t: "H-R", von: 2, bis: 5 }, { t: MEIN, von: 6, bis: 9 }] },
    "Duke Mihawk": { von: 1, bis: 6, status: "beendet", stationen: [{ t: "P-C", von: 1, bis: 6 }] },
  };
  POOL.forEach((vor, i) => {
    let plan = FEST[vor[0]];
    const s = plan?.s ?? .985 - .2 * Math.pow(i / POOL.length, .8) + zw(-.008, .008);
    if (!plan) {
      const w = R();
      if (w < .45) plan = { von: 1, bis: 9 };
      else if (w < .66) plan = { von: ganz(2, 6), bis: 9 };
      else if (w < .9) { const von = ganz(1, 3); plan = { von, bis: ganz(von + 3, 8), status: "beendet" }; }
      else { const von = ganz(1, 3); plan = { von, bis: ganz(von + 3, 8), status: "ausland" }; }
      plan.stationen = stationen(plan.von, plan.bis, plan.status ? null : i % 11 === 7 ? MEIN : null);
    }
    baue(vor, s, plan);
  });
  // Wiedergeburt: derselbe Name, neues Leben, eigener Eintrag. Das frühere Leben bleibt mit seinen Zahlen stehen.
  baue(["Olaf", "Berserker", "Human", "olaf"], .95, { von: 7, bis: 9, leben: 2, leben2: true, stationen: [{ t: "V-V", von: 7, bis: 9 }] });
  baue(["Duke Mihawk", "Bard", "Human", "duke-mihawk"], .915, { von: 7, bis: 9, leben: 2, leben2: true, stationen: [{ t: "R-C", von: 7, bis: 9 }] });
  baue(["Munara", "Tactician", "Human", "munara"], .955, { von: 8, bis: 9, stationen: [{ t: MEIN, von: 8, bis: 9 }] });
  const wieder = new Set(["Olaf", "Duke Mihawk"]);
  liste.forEach((p) => { p.leben = wieder.has(p.name) ? p.leben : 0; if (p.leben === 2) p.status = "aktiv"; });
  // Awards und Titel der abgeschlossenen Saisons, aus den erzeugten Leistungen abgeleitet.
  for (let k = 1; k < LAUFEND; k++) {
    const feld = liste.filter((p) => k >= p.von && k <= p.bis).map((p) => [p, p.eins.filter((e) => e.s === k).reduce((a, e) => a + e.pp, 0)]).sort((a, b) => b[1] - a[1]);
    feld[0][0].awards.push([k, "MVP der Saison"]);
    for (const b of ["POW", "SPE", "MEN", "SOC"]) { const im = feld.filter(([p]) => p.ber === b); im[0][0].awards.push([k, `Bester in ${{ POW: "Power", SPE: "Speed", MEN: "Mental", SOC: "Social" }[b]}`]); im.slice(0, 3).forEach(([p]) => p.awards.push([k, "All-Star-Team"])); }
    const neu = feld.filter(([p]) => p.von === k && !p.leben2); if (k > 1 && neu.length) neu[0][0].awards.push([k, "Rookie der Saison"]);
    liste.forEach((p) => { const st = p.stationen.find((x) => k >= x.von && k <= x.bis); if (st && st.t === MEISTER[k]) p.titel.push([k, st.t]); });
  }
  return liste;
})();

// Zählt eine Liste von Einsätzen zusammen. t10, t25, t50 wie im Spiel einschließlich der besseren Plätze; p10, p25, p50 nur die Stufe selbst.
function zaehle(eins) {
  const z = { e: eins.length, pp: 0, g: 0, si: 0, b: 0, p10: 0, p25: 0, p50: 0, sds: 0, mp: 0, best: 999 };
  for (const x of eins) { z.pp += x.pp; z.sds += x.sds; z.mp += mpFuerPlatz(x.pl); z.best = Math.min(z.best, x.pl); if (x.pl === 1) z.g++; else if (x.pl === 2) z.si++; else if (x.pl === 3) z.b++; else if (x.pl <= 10) z.p10++; else if (x.pl <= 25) z.p25++; else if (x.pl <= 50) z.p50++; }
  z.pp = Math.round(z.pp * 10) / 10; z.mp = Math.round(z.mp * 10) / 10; z.t10 = z.g + z.si + z.b + z.p10; z.t25 = z.t10 + z.p25; z.t50 = z.t25 + z.p50; z.schnitt = z.e ? z.pp / z.e : 0;
  return z;
}
const jeSaison = (p) => { const m = []; for (let k = p.von; k <= p.bis; k++) { const eins = p.eins.filter((e) => e.s === k); m.push({ s: k, t: p.stationen.find((x) => k >= x.von && k <= x.bis).t, ...zaehle(eins) }); } return m; };
SPIELER.forEach((p) => { p.z = zaehle(p.eins); p.sais = jeSaison(p); p.beste = p.sais.reduce((a, x) => (x.pp > a.pp ? x : a)); p.team = p.stationen[p.stationen.length - 1].t; });
const S = (k) => `S${k}`;
const spanne = (p) => p.von === p.bis ? S(p.von) : `${S(p.von)} bis ${S(p.bis)}`;
