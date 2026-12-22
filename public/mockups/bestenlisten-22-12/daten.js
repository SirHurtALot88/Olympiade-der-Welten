// MOCKUP, kein Spielcode. Beispielwelt für die Bestenlisten-Seiten (22.12.): 9 Saisons, die laufende steht nach 13 von 20 Spieltagen.
// Alle Zahlen sind erzeugte Beispielwerte, aber nach den Regeln des Spiels gebaut, damit jede Summe zu ihrer Auflistung im Hover passt:
// höchstens 1 Einsatz je Spieltag (20 je Saison), jede Disziplin höchstens zweimal je Saison, Platz je Einsatz im ganzen Starterfeld
// beider Ligen (40 Teams × Plätze der Disziplin), Player Points je Einsatz höchstens 5,0 (Platz 1).
// Namen, Klassen und Völker stammen aus data/generated/oly-player-stats.json, die Zuordnung zu Teams und alle Leistungen sind erfunden.
const LAUFEND = 9, GESPIELT = 13;
const S = (k) => `S${k}`;
const BERS = ["POW", "SPE", "MEN", "SOC"], BERNAME = { POW: "Power", SPE: "Speed", MEN: "Mental", SOC: "Social" };

// Spielplan der laufenden Saison: 13 Spieltage mit je zwei Disziplinen, also 26 Austragungen (sechs Disziplinen schon zweimal).
const MAL_LAUFEND = (d) => DISZ.indexOf(d) % 10 < 3 ? 2 : 1;
const austragungen = (d) => (LAUFEND - 1) * 2 + MAL_LAUFEND(d);
const SPIELPLAN = (function () {
  const R = zufall(77), lose = DISZ.flatMap((d) => Array(MAL_LAUFEND(d)).fill(d));
  for (let i = lose.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [lose[i], lose[j]] = [lose[j], lose[i]]; }
  for (let i = 0; i < lose.length; i += 2) if (lose[i] === lose[i + 1]) { const j = (i + 3) % lose.length; [lose[i + 1], lose[j]] = [lose[j], lose[i + 1]]; }
  return Array.from({ length: GESPIELT }, (_, i) => [lose[2 * i], lose[2 * i + 1]]);
})();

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
// Teams: Medaille = Platz in der Saisonwertung einer Disziplin unter allen 40 Teams. Das Feld ist kleiner, deshalb engere Stufen.
const TMP_STUFEN = [
  { k: "g", name: "Gold", lang: "Platz 1", bis: 1, wert: 5 },
  { k: "si", name: "Silber", lang: "Platz 2", bis: 2, wert: 3 },
  { k: "b", name: "Bronze", lang: "Platz 3", bis: 3, wert: 1 },
  { k: "p5", name: "Platz 4 und 5", lang: "Platz 4 und 5", bis: 5, wert: .5 },
  { k: "p10", name: "Platz 6 bis 10", lang: "Platz 6 bis 10", bis: 10, wert: .2 },
  { k: "p20", name: "Platz 11 bis 20", lang: "Platz 11 bis 20", bis: 20, wert: .1 },
];
const tmpFuerPlatz = (pl) => { for (const st of TMP_STUFEN) if (pl <= st.bis) return st.wert; return 0; };

// ---------- Teams: 40 Klubs, zwei Ligen mit je 20, drei steigen auf und ab ----------
const WELT = (function () {
  const R = zufall(4242), zw = (a, b) => a + (b - a) * R(), ids = Object.keys(TEAMS), grenze = (x, a, b) => Math.max(a, Math.min(b, x));
  const T = {};
  ids.forEach((t) => { const basis = t === MEIN ? .5 : t === "G-G" ? .86 : R(); T[t] = { id: t, name: TEAMS[t], basis, st: basis, profil: Object.fromEntries(BERS.map((b) => [b, zw(.82, 1.2)])), dprofil: Object.fromEntries(DISZ.map((d) => [d.id, zw(.86, 1.16)])), sais: [] }; });
  let liga1 = new Set([...ids].sort((a, b) => T[b].basis + zw(-.12, .12) - T[a].basis).slice(0, 20));
  if (liga1.has(MEIN)) { const raus = [...ids].filter((t) => !liga1.has(t)).sort((a, b) => T[b].basis - T[a].basis)[0]; liga1.delete(MEIN); liga1.add(raus); }
  for (let k = 1; k <= LAUFEND; k++) {
    const lauf = k === LAUFEND, plan = lauf ? SPIELPLAN.flat() : DISZ.flatMap((d) => [d, d]);
    ids.forEach((t) => { const x = T[t]; x.st = grenze(x.st + zw(-.12, .12) + (x.basis - x.st) * .15, .04, .97); });
    T[MEIN].st = [.22, .3, .26, .2, .28, .3, .36, .66, .8][k - 1]; // das eigene Team: lange Liga 2, Aufstieg nach Saison 8
    for (const liga of [1, 2]) {
      const drin = ids.filter((t) => liga1.has(t) === (liga === 1)), mittel = drin.reduce((a, t) => a + T[t].st, 0) / drin.length;
      const zeilen = drin.map((t) => {
        const x = T[t], z = { s: k, liga, p3: 0, p2: 0, u: 0, n: 0, dpp: {} };
        for (const d of plan) { const w = R(), sieg = grenze(.46 + (x.st - mittel) * 1.25, .1, .86); if (w < .08) z.u++; else if (w < .08 + sieg * .92) d.slots >= 5 ? z.p3++ : z.p2++; else z.n++; }
        z.punkte = 3 * z.p3 + 2 * z.p2 + z.u;
        for (const d of DISZ) { const mal = lauf ? MAL_LAUFEND(d) : 2, kraft = grenze(x.st - (liga === 2 ? .2 : 0), .02, 1) * x.profil[d.ber] * x.dprofil[d.id]; z.dpp[d.id] = Math.round(mal * d.slots * (.8 + 1.7 * kraft) * zw(.9, 1.1) * 10) / 10; }
        z.pp = Math.round(Object.values(z.dpp).reduce((a, b) => a + b, 0) * 10) / 10;
        x.sais.push(z); return [t, z];
      }).sort((a, b) => b[1].punkte - a[1].punkte || b[1].pp - a[1].pp);
      zeilen.forEach(([, z], i) => { z.platz = i + 1; z.gesamt = (liga - 1) * 20 + i + 1; });
      if (!lauf) { if (liga === 1) zeilen.slice(-3).forEach(([t, z]) => { z.ab = true; }); else zeilen.slice(0, 3).forEach(([t, z]) => { z.auf = true; }); }
    }
    // Plätze je Disziplin unter allen 40 Teams, daraus die Team-Medaillen der Saison
    for (const d of DISZ) [...ids].sort((a, b) => T[b].sais[k - 1].dpp[d.id] - T[a].sais[k - 1].dpp[d.id]).forEach((t, i) => { (T[t].sais[k - 1].dpl ??= {})[d.id] = i + 1; });
    if (!lauf) ids.forEach((t) => { const z = T[t].sais[k - 1]; if (z.ab) liga1.delete(t); if (z.auf) liga1.add(t); });
  }
  const meister = {}, meister2 = {};
  ids.forEach((t) => T[t].sais.forEach((z) => { if (z.s < LAUFEND && z.platz === 1) (z.liga === 1 ? meister : meister2)[z.s] = t; }));
  return { T, ids, meister, meister2 };
})();
const MEISTER = WELT.meister;
const ligaVon = (t, k) => WELT.T[t].sais[k - 1].liga;
// Zählt Saisonzeilen eines Teams zusammen; d = Disziplin-Id für die Wertung nur dieser Disziplin.
function zaehleTeam(t, d) {
  const x = WELT.T[t], z = { n: x.sais.length, punkte: 0, p3: 0, p2: 0, u: 0, nd: 0, pp: 0, g: 0, si: 0, b: 0, p5: 0, p10: 0, p20: 0, mp: 0, titel: 0, titel2: 0, auf: 0, ab: 0, liga1: 0 };
  for (const s of x.sais) {
    z.punkte += s.punkte; z.p3 += s.p3; z.p2 += s.p2; z.u += s.u; z.nd += s.n; z.pp += d ? s.dpp[d] : s.pp; if (s.liga === 1) z.liga1++;
    if (s.s === LAUFEND) continue;
    if (s.platz === 1) s.liga === 1 ? z.titel++ : z.titel2++; if (s.auf) z.auf++; if (s.ab) z.ab++;
    for (const dd of d ? [d] : DISZ.map((q) => q.id)) { const pl = s.dpl[dd]; z.mp += tmpFuerPlatz(pl); if (pl === 1) z.g++; else if (pl === 2) z.si++; else if (pl === 3) z.b++; else if (pl <= 5) z.p5++; else if (pl <= 10) z.p10++; else if (pl <= 20) z.p20++; }
  }
  z.pp = Math.round(z.pp * 10) / 10; z.mp = Math.round(z.mp * 10) / 10; z.t5 = z.g + z.si + z.b + z.p5; z.t10 = z.t5 + z.p10; z.t20 = z.t10 + z.p20;
  return z;
}
const saisonMP = (s) => Math.round(Object.values(s.dpl).reduce((a, pl) => a + tmpFuerPlatz(pl), 0) * 10) / 10;

// ---------- Spieler ----------
const POOL = [["Greybeard", "Tank", "Human", "greybeard"], ["Kat", "Sprinter", "Divine", "kat"], ["Amber", "Rogue", "Human", "amber"], ["Nysha", "Overseer", "Voidborn", "nysha"], ["Lady Arthas", "Rogue", "Demon", "lady-arthas"], ["Geralt", "Templar", "Human", "geralt"], ["Olaf", "Berserker", "Human", "olaf"], ["Kitsuna", "Overseer", "Animal", "kitsuna"], ["Tahra", "Badass", "Human", "tahra"], ["Astarra", "Warlord", "Demon", "astarra"], ["Duke Mihawk", "Bard", "Human", "duke-mihawk"], ["Queen Fjorna", "Charger", "Elf", "queen-fjorna"], ["Archmage Phoenix", "Mage", "Divine", "archmage-phoenix"], ["Alistair", "Hero", "Human", "alistair"], ["Mechatron", "Berserker", "Construct", "mechatron"], ["Dusk", "Tactician", "Human", "dusk"], ["Evie", "Templar", "Human", "evie"], ["Kyori", "Rogue", "Aqua", "kyori"], ["Bonecrusher", "Warlord", "Human", "bonecrusher"], ["Enchantress", "Overseer", "Elf", "enchantress"], ["Frostveil", "Mage", "Demon", "frostveil"], ["Drax", "Tank", "Dwarf", "drax"], ["Isabella", "Rogue", "Human", "isabella"], ["Dualis", "Hero", "Divine", "dualis"], ["Ultralisk", "Charger", "Animal", "ultralisk"], ["Lyranael", "Templar", "Divine", "lyranael"], ["Lyssara", "Tactician", "Divine", "lyssara"], ["Batman", "Tactician", "Human", "batman"], ["Citrine Miri", "Warlord", "Demon", "citrine-miri"], ["King Arthur", "Templar", "Human", "king-arthur"], ["Depholia", "Tactician", "Divine", "depholia"], ["Fleshbreed", "Templar", "Demon", "fleshbreed"], ["Rotheronis", "Bard", "Animal", "rotheronis"], ["Leona", "Bard", "Divine", "leona"], ["Incuboss", "Overseer", "Demon", "incuboss"], ["Calm H Dale", "Hero", "Human", "calm-h-dale"], ["Thresh", "Tank", "Construct", "thresh"], ["Soul Reaper", "Templar", "Divine", "soul-reaper"], ["Mirrora", "Overseer", "Construct", "mirrora"], ["Captain Morrow", "Hero", "Human", "captain-morrow"], ["Malagor", "Templar", "Demon", "malagor"], ["Jump & Slash", "Charger", "Animal", "jump-slash"], ["Sir Lancelot", "Templar", "Human", "sir-lancelot"], ["White Wing", "Hero", "Divine", "white-wing"], ["Shiyome", "Bard", "Human", "shiyome"], ["Grimbeard", "Templar", "Dwarf", "grimbeard"], ["Verdant Spike", "Templar", "Animal", "verdant-spike"], ["Celestus", "Tactician", "Dragon", "celestus"], ["Watcher", "Rogue", "Lizard", "watcher"], ["Aegon", "Templar", "Human", "aegon"], ["Venyssa", "Hero", "Demon", "venyssa"], ["Bird Guardian", "Tactician", "Construct", "bird-guardian"], ["Philip Marlowe", "Overseer", "Construct", "philip-marlowe"], ["Kaelen Draugrim", "Warlord", "Human", "kaelen-draugrim"], ["Leonardo", "Badass", "Human", "leonardo"], ["Kaerie", "Bard", "Elf", "kaerie"], ["Morkel", "Tactician", "Plant", "morkel"], ["Sovereign", "Warlord", "Construct", "sovereign"], ["Vesha Mal'kira", "Overseer", "Human", "vesha-mal-kira"], ["Emperor Dracula", "Templar", "Human", "emperor-dracula"], ["Rhaegor", "Templar", "Lizard", "rhaegor"], ["Mysterio", "Rogue", "Human", "mysterio"], ["Idol", "Overseer", "Demon", "idol"], ["Skynd", "Badass", "Divine", "skynd"], ["Sir Mordred", "Warlord", "Human", "sir-mordred"], ["Pyrrhakos", "Tank", "Lizard", "pyrrhakos"], ["Amarra", "Templar", "Lizard", "amarra"], ["Viper", "Charger", "Human", "viper"], ["Vel'Zhara", "Hero", "Demon", "vel-zhara"], ["Lewis", "Warlord", "Human", "lewis"], ["Big Red Machine", "Warlord", "Demon", "big-red-machine"], ["Warchief Gralka", "Warlord", "Orc", "warchief-gralka"], ["Avalon", "Charger", "Human", "avalon"], ["Vee Valor", "Bard", "Human", "vee-valor"], ["Vader", "Bard", "Human", "vader"], ["Sunahime", "Berserker", "Human", "sunahime"], ["Sleipnir", "Charger", "Divine", "sleipnir"], ["Mister Grinwell", "Templar", "Demon", "mister-grinwell"], ["Lacriel", "Hero", "Divine", "lacriel"], ["Lok Than", "Hero", "Aqua", "lok-than"], ["Zor'ka", "Bard", "Orc", "zor-ka"], ["Tirion", "Sprinter", "Animal", "tirion"], ["Kael'Thor", "Templar", "Demon", "kael-thor"], ["Kyrion", "Overseer", "Demon", "kyrion"], ["Cari", "Charger", "Animal", "cari"], ["Vynaera", "Hero", "Dragon", "vynaera"], ["Talyra", "Tactician", "Alien", "talyra"], ["Sareth", "Templar", "Lizard", "sareth"], ["Leyla", "Bard", "Human", "leyla"], ["Greed", "Charger", "Demon", "greed"], ["Diliaai", "Mage", "Demon", "diliaai"], ["Ezekai", "Badass", "Divine", "ezekai"], ["Shagath", "Charger", "Animal", "shagath"], ["Timeus", "Charger", "Divine", "timeus"], ["Pooka", "Berserker", "Animal", "pooka"], ["Stormblade", "Rogue", "Human", "stormblade"], ["Nyxara", "Bard", "Voidborn", "nyxara"], ["Haley", "Rogue", "Elf", "haley"], ["Shen", "Bard", "Human", "shen"], ["Helena", "Hero", "Human", "helena"], ["Gearbloom", "Bard", "Elf", "gearbloom"], ["Thunderhorn", "Charger", "Animal", "thunderhorn"], ["Valindra", "Rogue", "Elf", "valindra"], ["Bree", "Hero", "Human", "bree"], ["Zahir Marketing", "Overseer", "Demon", "zahir-marketing"], ["D'Artagnon", "Hero", "Human", "d-artagnon"], ["Thompson", "Warlord", "Human", "thompson"], ["Grakthar", "Tactician", "Orc", "grakthar"], ["Septunia", "Bard", "Human", "septunia"], ["Jurok Donaito", "Rogue", "Voidborn", "jurok-donaito"], ["Shiro", "Badass", "Animal", "shiro"], ["Tririath", "Bard", "Dragon", "tririath"], ["Umbrafond", "Berserker", "Plant", "umbrafond"], ["Valyra", "Templar", "Orc", "valyra"], ["Chainbreaker", "Warlord", "Elf", "chainbreaker"], ["William Wallace", "Hero", "Human", "william-wallace"], ["Hellraiser", "Mage", "Demon", "hellraiser"], ["Col Williams", "Tactician", "Human", "col-williams"], ["Grak Steinhaut", "Tank", "Mutant", "grak-steinhaut"], ["Kurator Drusk", "Templar", "Orc", "kurator-drusk"], ["Huntress", "Rogue", "Elf", "huntress"], ["Rifle Bot-Z", "Berserker", "Construct", "rifle-bot-z"], ["King Gorak", "Templar", "Aqua", "king-gorak"], ["Fred", "Tank", "Human", "fred"], ["Brujo Oso", "Charger", "Animal", "brujo-oso"], ["Nightfang", "Rogue", "Human", "nightfang"], ["Zelvaira", "Overseer", "Divine", "zelvaira"], ["Shadowmask", "Rogue", "Human", "shadowmask"], ["Kael Rex", "Templar", "Human", "kael-rex"], ["Dreamseer", "Bard", "Elf", "dreamseer"], ["Vince Valor", "Mage", "Human", "vince-valor"], ["Calamity", "Tactician", "Construct", "calamity"], ["Vorro", "Rogue", "Human", "vorro"], ["Chaska Envy", "Overseer", "Animal", "chaska-envy"], ["Mortivane", "Bard", "Human", "mortivane"], ["Zelda", "Rogue", "Elf", "zelda"], ["Roc", "Berserker", "Animal", "roc"], ["Nysera", "Rogue", "Human", "nysera"], ["Stonespire", "Templar", "Dragon", "stonespire"], ["Zack", "Badass", "Human", "zack"], ["Tidecrusher", "Warlord", "Aqua", "tidecrusher"], ["Nyx", "Sprinter", "Human", "nyx"], ["Bastion", "Badass", "Construct", "bastion"], ["Dragonslayer", "Warlord", "Orc", "dragonslayer"], ["Vyrax", "Charger", "Tauren", "vyrax"], ["Khaleesi", "Hero", "Human", "khaleesi"], ["Monk Hans", "Berserker", "Human", "monk-hans"], ["Rikar", "Rogue", "Human", "rikar"], ["Kuro Ren", "Overseer", "Human", "kuro-ren"], ["Crusader", "Hero", "Human", "crusader"], ["Dawn", "Tactician", "Elf", "dawn"], ["Speedfrenzy", "Charger", "Orc", "speedfrenzy"], ["Mamkred", "Templar", "Elf", "mamkred"], ["Mavra", "Charger", "Orc", "mavra"], ["Bloodraven", "Rogue", "Human", "bloodraven"], ["Darkwing", "Overseer", "Demon", "darkwing"], ["Skeletor", "Rogue", "Divine", "skeletor"], ["Scytherider", "Rogue", "Divine", "scytherider"]];

const SPIELER = (function () {
  const R = zufall(20261222), zw = (a, b) => a + (b - a) * R(), ganz = (a, b) => Math.floor(zw(a, b + 1));
  const TK = Object.keys(TEAMS).filter((k) => k !== MEIN);
  const PP = [[1, 5.0], [2, 4.5], [3, 4.3], [6, 3.9], [8, 3.6], [19, 2.8], [24, 2.5], [50, 1.6], [71, 1.0], [100, .8], [150, .4], [240, .1]];
  const ppGlatt = (pl) => { if (pl <= 1) return 5; let i = 1; while (i < PP.length - 1 && PP[i][0] < pl) i++; const [a, x] = PP[i - 1], [b, y] = PP[i]; return x + (y - x) * Math.min(1, (pl - a) / (b - a)); };
  const ppAus = (pl) => pl === 1 ? 5 : Math.max(.1, Math.min(4.8, Math.round((ppGlatt(pl) + zw(-.15, .15)) * 10) / 10));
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
      const einsatz = (d, aff, st) => { const feld = d.slots * 40, breite = (60 + .6 * feld) * (1 - sk) / aff, pl = Math.min(feld, 1 + Math.floor(breite * 3 * R())); eins.push({ s: k, st, d: d.id, t: team, pl, pp: ppAus(pl), erw: Math.round(ppGlatt(1 + breite * 1.5) * 10) / 10, sds: pl === 1 && R() < .4 ? 1 : 0 }); };
      if (k === LAUFEND) {
        // laufende Saison Spieltag für Spieltag: eine der beiden Disziplinen des Tages, wenn der Spieler sie kann
        SPIELPLAN.forEach((tag, i) => { const wahl = kann.filter(([d]) => tag.includes(d)); if (!wahl.length || R() < .07) return; const [d, aff] = wahl.sort((a, b) => b[1] - a[1])[wahl.length > 1 && R() < .25 ? 1 : 0]; einsatz(d, aff, i + 1); });
        continue;
      }
      const e = R() < .12 ? ganz(6, 11) : ganz(14, 20), lose = kann.flatMap(([d, aff]) => [[d, aff], [d, aff]]);
      for (let n = 0; n < e && lose.length; n++) {
        const sum = lose.reduce((a, [, aff]) => a + aff * aff, 0); let z = R() * sum, i = 0;
        while (i < lose.length - 1 && (z -= lose[i][1] * lose[i][1]) > 0) i++;
        const [d, aff] = lose.splice(i, 1)[0]; einsatz(d, aff, 0);
      }
    }
    liste.push({ id: liste.length, name, klasse, rasse, slug, ber, von, bis, stationen, status, leben, leben2, eins, awards: [], titel: [] });
  }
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
      else if (w < .66) plan = { von: ganz(2, 8), bis: 9 };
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
  // Neulinge der laufenden Saison (für „Rookie der Saison"). Am Ende angehängt, damit die übrigen Beispielwerte gleich bleiben.
  [[["Pandora", "Berserker", "Human", "pandora"], .93, "L-B"], [["Solesta", "Mage", "Human", "solesta"], .915, "W-L"], [["Morgana", "Bard", "Elf", "morgana"], .9, "C-K"], [["Seron", "Sprinter", "Divine", "seron"], .885, MEIN], [["Victor", "Hero", "Human", "victor"], .87, "S-S"]]
    .forEach(([vor, st, t]) => baue(vor, st, { von: LAUFEND, bis: LAUFEND, stationen: [{ t, von: LAUFEND, bis: LAUFEND }] }));
  const wieder = new Set(["Olaf", "Duke Mihawk"]);
  liste.forEach((p) => { p.leben = wieder.has(p.name) ? p.leben : 0; if (p.leben === 2) p.status = "aktiv"; });
  // Laufende Saison aufräumen: je Spieltag und Disziplin jeden Platz nur einmal, und je Spieltag genau ein Spieler des Spieltags (ein Sieger).
  const lauf = liste.flatMap((p) => p.eins.filter((e) => e.s === LAUFEND));
  for (let st = 1; st <= GESPIELT; st++) {
    const tag = lauf.filter((e) => e.st === st);
    for (const d of SPIELPLAN[st - 1]) { let frei = 0; tag.filter((e) => e.d === d.id).sort((a, b) => a.pl - b.pl).forEach((e) => { if (e.pl <= frei) { e.pl = frei + 1; e.pp = e.pl === 1 ? 5 : Math.min(4.8, Math.round(ppGlatt(e.pl) * 10) / 10); } frei = e.pl; }); }
    tag.forEach((e) => (e.sds = 0));
    const bester = [...tag].sort((a, b) => a.pl - b.pl || a.erw - b.erw)[0];
    bester.pl = 1; bester.pp = 5; bester.sds = 1;
  }
  return liste;
})();

// Zählt eine Liste von Einsätzen zusammen. t10, t25, t50 wie im Spiel einschließlich der besseren Plätze; p10, p25, p50 nur die Stufe selbst.
function zaehle(eins) {
  const z = { e: eins.length, pp: 0, g: 0, si: 0, b: 0, p10: 0, p25: 0, p50: 0, sds: 0, mp: 0, best: 999, erw: 0 };
  for (const x of eins) { z.pp += x.pp; z.erw += x.erw; z.sds += x.sds; z.mp += mpFuerPlatz(x.pl); z.best = Math.min(z.best, x.pl); if (x.pl === 1) z.g++; else if (x.pl === 2) z.si++; else if (x.pl === 3) z.b++; else if (x.pl <= 10) z.p10++; else if (x.pl <= 25) z.p25++; else if (x.pl <= 50) z.p50++; }
  z.pp = Math.round(z.pp * 10) / 10; z.erw = Math.round(z.erw * 10) / 10; z.mp = Math.round(z.mp * 10) / 10; z.t10 = z.g + z.si + z.b + z.p10; z.t25 = z.t10 + z.p25; z.t50 = z.t25 + z.p50; z.schnitt = z.e ? z.pp / z.e : 0;
  return z;
}
const jeSaison = (p) => { const m = []; for (let k = p.von; k <= p.bis; k++) { const eins = p.eins.filter((e) => e.s === k), z = zaehle(eins); for (const b of BERS) z[b] = Math.round(eins.filter((e) => dVon(e.d).ber === b).reduce((a, e) => a + e.pp, 0) * 10) / 10; m.push({ s: k, t: p.stationen.find((x) => k >= x.von && k <= x.bis).t, ...z }); } return m; };
SPIELER.forEach((p) => { p.z = zaehle(p.eins); p.sais = jeSaison(p); p.beste = p.sais.reduce((a, x) => (x.pp > a.pp ? x : a)); p.team = p.stationen[p.stationen.length - 1].t; });
const spanne = (p) => p.von === p.bis ? S(p.von) : `${S(p.von)} bis ${S(p.bis)}`;

// ---------- Awards einer Saison: je Award die ersten drei mit Wert (laufende Saison = Zwischenstand) ----------
// Namen und Messgrößen aus dem Katalog des Spiels (lib/awards/awards-katalog.ts) und dem Saisonrückblick, hier aus den Beispielwerten gerechnet.
const AWARD_CACHE = {};
function awardsDerSaison(k) {
  if (AWARD_CACHE[k]) return AWARD_CACHE[k];
  const feld = SPIELER.map((p) => ({ p, x: p.sais.find((y) => y.s === k), vor: p.sais.find((y) => y.s === k - 1) })).filter((f) => f.x && f.x.e);
  const top = (l, wert, n = 3) => l.map((f) => ({ p: f.p, t: f.x.t, wert: wert(f) })).filter((f) => f.wert > 0).sort((a, b) => b.wert - a.wert).slice(0, n);
  const A = (name, mass, einheit, st, pl, art = "spieler") => ({ name, mass, einheit, st, plaetze: pl, art });
  const stamm = feld.filter((f) => f.x.e >= (k === LAUFEND ? 7 : 12));
  const spieler = [
    A("MVP der Saison", "Meiste Player Points der Saison.", "PP", 1, top(feld, (f) => f.x.pp)),
    ...BERS.map((b) => A(`Bester in ${BERNAME[b]}`, `Meiste Player Points in den ${BERNAME[b]}-Disziplinen.`, "PP", 1, top(feld, (f) => f.x[b]))),
    A("Spieler des Spieltags", "So oft Bester eines ganzen Spieltags.", "×", 0, top(feld, (f) => f.x.sds + f.x.pp / 1000).map((q) => ({ ...q, wert: Math.floor(q.wert) }))),
    A("Disziplin-Monster", "Meiste Medaillenpunkte aus den Plätzen je Spieltag.", "Punkte", 1, top(feld, (f) => f.x.mp)),
    A("Allrounder", "Wer in seinem schwächsten Bereich noch die meisten Player Points holt.", "PP", 1, top(feld, (f) => Math.min(...BERS.map((b) => f.x[b])))),
    A("Aufsteiger", "Größter Zuwachs an Player Points je Einsatz gegenüber der Vorsaison.", "PP je Einsatz", 2, k > 1 ? top(stamm.filter((f) => f.vor && f.vor.e >= 10), (f) => f.x.schnitt - f.vor.schnitt).map((q) => ({ ...q, plus: true })) : []),
    A("Rookie der Saison", "Bester Spieler in seiner ersten Saison.", "PP", 1, k > 1 ? top(feld.filter((f) => f.p.von === k), (f) => f.x.pp) : []),
    A("Neuzugang der Saison", "Bester Spieler im ersten Jahr bei seinem neuen Team.", "PP", 1, top(feld.filter((f) => f.p.von < k && f.p.stationen.some((st) => st.von === k)), (f) => f.x.pp)),
  ];
  const allstar = BERS.map((b) => ({ ber: b, plaetze: top(feld.filter((f) => f.p.ber === b), (f) => f.x.pp) }));
  const tz = WELT.ids.map((t) => ({ t, x: WELT.T[t].sais[k - 1], vor: WELT.T[t].sais[k - 2] }));
  const ttop = (l, wert, n = 3) => l.map((f) => ({ t: f.t, wert: wert(f) })).sort((a, b) => b.wert - a.wert).slice(0, n);
  const teams = [
    A("Meisterschale", "Platz 1 bis 3 der Liga 1.", "Punkte", 0, ttop(tz.filter((f) => f.x.liga === 1), (f) => f.x.punkte), "team"),
    A("Meister der Liga 2", "Platz 1 bis 3 der Liga 2, alle drei steigen auf.", "Punkte", 0, ttop(tz.filter((f) => f.x.liga === 2), (f) => f.x.punkte), "team"),
    A("Medaillenspiegel", "Meiste Medaillenpunkte aus den 20 Disziplin-Wertungen.", "Punkte", 1, ttop(tz, (f) => saisonMP(f.x)), "team"),
    A("Team-Punkte-Krone", "Meiste Player Points aller Spieler zusammen.", "PP", 1, ttop(tz, (f) => f.x.pp), "team"),
    ...BERS.map((b) => A(`Farbmeister ${BERNAME[b]}`, `Meiste Player Points in den ${BERNAME[b]}-Disziplinen.`, "PP", 1, ttop(tz, (f) => Math.round(DISZ.filter((d) => d.ber === b).reduce((a, d) => a + f.x.dpp[d.id], 0) * 10) / 10), "team")),
    A("Aufsteiger des Jahres", "Größter Sprung in der Gesamttabelle beider Ligen.", "Plätze", 0, k > 1 ? ttop(tz, (f) => f.vor.gesamt - f.x.gesamt).map((q) => ({ ...q, plus: true })) : [], "team"),
  ];
  return (AWARD_CACHE[k] = { k, spieler, allstar, teams, feld });
}
// Award-Punkte (Chris, 22.12.: „Awards sollten auch Punkte geben, zumindest die großen"). Nur der Sieger bekommt sie,
// beim All-Star-Team alle drei je Bereich. Sie zählen in derselben Wertung wie die Medaillenpunkte.
const AWARD_PUNKTE = [
  { name: "MVP der Saison", kurz: "MVP", wert: 10, passt: (n) => n === "MVP der Saison" },
  { name: "Bester in Power, Speed, Mental, Social", kurz: "Bester je Bereich", wert: 5, passt: (n) => n.startsWith("Bester in ") },
  { name: "Aufsteiger", kurz: "Aufsteiger", wert: 5, passt: (n) => n === "Aufsteiger" },
  { name: "All-Star-Team", kurz: "All-Star-Team", wert: 3, passt: (n) => n === "All-Star-Team" },
];
const awardWert = (name) => AWARD_PUNKTE.find((a) => a.passt(name))?.wert ?? 0;
// In die Spieler eintragen (nur abgeschlossene Saisons): erste Plätze, All-Star-Team, Meistertitel.
for (let k = 1; k < LAUFEND; k++) {
  const a = awardsDerSaison(k);
  a.spieler.forEach((aw) => aw.plaetze[0]?.p.awards.push([k, aw.name]));
  a.allstar.forEach((g) => g.plaetze.forEach((q) => q.p.awards.push([k, "All-Star-Team"])));
  SPIELER.forEach((p) => { const st = p.stationen.find((x) => k >= x.von && k <= x.bis); if (st && st.t === MEISTER[k]) p.titel.push([k, st.t]); });
}
// Award-Punkte je Spieler und Saison; gp = Medaillenpunkte aus den Plätzen plus Award-Punkte.
SPIELER.forEach((p) => {
  p.sais.forEach((x) => { x.ap = p.awards.filter(([k]) => k === x.s).reduce((a, [, n]) => a + awardWert(n), 0); x.gp = Math.round((x.mp + x.ap) * 10) / 10; });
  p.z.ap = p.awards.reduce((a, [, n]) => a + awardWert(n), 0); p.z.gp = Math.round((p.z.mp + p.z.ap) * 10) / 10;
});
