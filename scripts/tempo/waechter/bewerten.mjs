/**
 * Schwellen und Bericht des Tempo-Wächters. Begründung der Zahlen: `docs/regeln/tempo-waechter.md`.
 * Feste Zahlen sind hart (rot). Zeiten sind nur bei sehr deutlichem Verlust rot, sonst eine Warnung.
 */
export const GRENZEN = {
  // Zählungen: in jedem Lauf gleich, deshalb keine Luft.
  gelesen: { rel: 0, abs: 0 },
  geschrieben: { rel: 0, abs: 0 },
  // Geschriebene Zeilen, Bytes und Antworten: Streuung gemessen unter 0,001 %. Luft für kleine neue Felder.
  zeilen: { rel: 0.1, abs: 20 },
  schreibBytes: { rel: 0.1, abs: 500_000 },
  antwortBytes: { rel: 0.1, abs: 200_000 },
  // Speicher: Heap streut 2 %, Spitzen 6 %.
  heapMb: { rel: 0.15, abs: 40 },
  spitzeMb: { rel: 0.2, abs: 200 },
  kindSpitzeMb: { rel: 0.2, abs: 150 },
  // Spielstand: in jedem Lauf gleich.
  standNachherKb: { rel: 0.05, abs: 200 },
  standVorherKb: { rel: 0.05, abs: 200 },
  wechselSpitzeMb: { rel: 0.2, abs: 200 },
  standNachWechselKb: { rel: 0.05, abs: 200 },
};
/** Zeit je Klick gegen denselben Lauf auf main: rot nur, wenn BEIDES zutrifft. */
export const ZEIT_ROT = { faktor: 1.5, ms: 1500 };
export const ZEIT_WARNUNG = { faktor: 1.25, ms: 500 };

const JE_KLICK = ["gelesen", "geschrieben", "zeilen", "schreibBytes", "antwortBytes"];
const GESAMT = ["heapMb", "spitzeMb", "kindSpitzeMb", "standVorherKb", "standNachherKb", "wechselSpitzeMb", "standNachWechselKb"];
const NAME = {
  gelesen: "ganzer Spielstand gelesen",
  geschrieben: "ganzer Spielstand gespeichert",
  zeilen: "geschriebene Datenbankzeilen",
  schreibBytes: "geschriebene Datenmenge",
  antwortBytes: "an den Browser geschickte Datenmenge",
  heapMb: "Arbeitsspeicher, der nach dem Spieltag belegt bleibt",
  spitzeMb: "größter Arbeitsspeicher während des Spieltags",
  kindSpitzeMb: "größter Arbeitsspeicher des Rechenprozesses im Hintergrund",
  standVorherKb: "Größe des Spielstands",
  standNachherKb: "Größe des Spielstands nach dem Spieltag",
  wechselSpitzeMb: "größter Arbeitsspeicher beim Saisonwechsel",
  standNachWechselKb: "Größe des Spielstands nach dem Saisonwechsel",
  ms: "Wartezeit",
  ruhigMs: "Zeit, bis der Server fertig gerechnet hat",
};

export function median(werte) {
  const s = [...werte].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

const zahl = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
export function schoen(art, wert) {
  if (art === "ms" || art === "ruhigMs") return `${zahl(wert / 1000)} s`;
  if (art === "schreibBytes" || art === "antwortBytes") return `${zahl(wert / 1e6)} MB`;
  if (art.endsWith("Mb")) return `${zahl(wert)} MB`;
  if (art.endsWith("Kb")) return `${zahl(wert / 1024)} MB`;
  return zahl(wert);
}

const grenze = (art, soll) => soll + Math.max(soll * GRENZEN[art].rel, GRENZEN[art].abs);

export function sollAus(gemessen, grund, alt) {
  const teile = { ...alt?.teile };
  for (const [teil, laeufe] of Object.entries(gemessen)) {
    const m = (f) => Math.round(median(laeufe.map(f)));
    teile[teil] = {
      schritte: laeufe[0].schritte.map((s, i) => ({ name: s.name, ...Object.fromEntries(JE_KLICK.filter((art) => s[art] !== undefined).map((art) => [art, m((l) => l.schritte[i][art])])) })),
      gesamt: Object.fromEntries(GESAMT.filter((art) => laeufe[0][art] !== undefined).map((art) => [art, m((l) => l[art])])),
    };
  }
  return {
    hinweis: "Sollwerte des Tempo-Wächters. Nur bewusst ändern: node scripts/tempo/waechter/waechter.mjs --soll-schreiben --grund \"…\" (docs/regeln/tempo-waechter.md).",
    geschrieben: new Date().toISOString().slice(0, 10),
    grund,
    fruehereGruende: [...(alt ? [`${alt.geschrieben}: ${alt.grund}`] : []), ...(alt?.fruehereGruende ?? [])].slice(0, 10),
    teile,
  };
}

export function bewerte({ soll, hier, basis }) {
  const rot = [];
  const warnung = [];
  const besser = [];
  const zeiten = [];
  const namen = hier[0].schritte.map((s) => s.name);
  if (namen.join() !== soll.schritte.map((s) => s.name).join()) rot.push("Die Klickfolge passt nicht mehr zu den Sollwerten.");
  const pruefe = (wo, art, ist, sollWert) => {
    if (sollWert === undefined) return;
    if (ist > grenze(art, sollWert)) rot.push(`${wo}: ${NAME[art]} Sollwert ${schoen(art, sollWert)} → jetzt ${schoen(art, ist)}`);
    else if (ist < sollWert - Math.max(sollWert * GRENZEN[art].rel, GRENZEN[art].abs)) besser.push(`${wo}: ${NAME[art]} Sollwert ${schoen(art, sollWert)} → jetzt ${schoen(art, ist)}`);
  };
  namen.forEach((name, i) => {
    for (const f of new Set(hier.flatMap((l) => l.schritte[i].fehler))) rot.push(`${name}: Klick schlägt fehl (${f})`);
    const s = soll.schritte.find((x) => x.name === name);
    for (const art of JE_KLICK) pruefe(name, art, median(hier.map((l) => l.schritte[i][art])), s?.[art]);
    for (const art of ["ms", "ruhigMs"]) {
      const ist = median(hier.map((l) => l.schritte[i][art]));
      const alt = basis.map((l) => l.schritte.find((x) => x.name === name)).filter((x) => x && !x.fehler.length).map((x) => x[art]);
      const vorher = alt.length ? median(alt) : null;
      if (art === "ms") zeiten.push({ name, vorher, ist });
      if (vorher === null) continue;
      const text = `${name}: ${NAME[art]} ${schoen(art, vorher)} → ${schoen(art, ist)} (${zahl(ist / Math.max(1, vorher))}-mal so lang)`;
      // „Ruhig“ doppelt nicht melden, wenn schon die Wartezeit selbst gemeldet ist.
      if ([...rot, ...warnung].some((t) => t.startsWith(`${name}: Wartezeit`))) continue;
      if (ist > vorher * ZEIT_ROT.faktor && ist - vorher > ZEIT_ROT.ms) rot.push(text);
      else if (ist > vorher * ZEIT_WARNUNG.faktor && ist - vorher > ZEIT_WARNUNG.ms) warnung.push(text);
    }
  });
  for (const art of GESAMT) if (hier[0][art] !== undefined) pruefe("Insgesamt", art, median(hier.map((l) => l[art])), soll.gesamt[art]);
  return { rot, warnung, besser, zeiten };
}

export function bericht({ rot, warnung, besser, zeiten }, { teil, laeufe, mitBasis }) {
  const titel = teil === "spieltag" ? "Ein Spieltag" : "Saisonwechsel";
  const z = [`## Tempo-Wächter, ${titel}: ${rot.length ? "ROT" : warnung.length ? "grün mit Warnung" : "grün"}`, ""];
  if (rot.length) z.push("**Schlechter geworden:**", ...rot.map((t) => `- ${t}`), "");
  if (warnung.length) z.push("**Warnung (kann Messschwankung sein):**", ...warnung.map((t) => `- ${t}`), "");
  if (besser.length) z.push("**Besser geworden (Sollwerte dürfen nachgezogen werden):**", ...besser.map((t) => `- ${t}`), "");
  z.push(`| Klick | ${mitBasis ? "main | " : ""}dieser Stand |`, `|---|${mitBasis ? "---|" : ""}---|`);
  for (const k of zeiten) z.push(`| ${k.name} | ${mitBasis ? `${k.vorher === null ? "–" : schoen("ms", k.vorher)} | ` : ""}${schoen("ms", k.ist)} |`);
  z.push("", `${laeufe} ${laeufe === 1 ? "Lauf" : "Läufe"} je Seite${laeufe > 1 ? ", Median" : ""}.`);
  if (rot.length) z.push("Ist die Verschlechterung gewollt: Sollwerte mit Begründung neu schreiben (`docs/regeln/tempo-waechter.md`).");
  return z.join("\n");
}
