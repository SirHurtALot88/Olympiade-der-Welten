#!/usr/bin/env node
/**
 * Wartezeiten je Station mitschreiben und gegen Vergleichswerte halten (Regel `docs/regeln/tempo-messen.md`).
 *
 *   node scripts/tempo/zeiten-tabelle.mjs <neu.csv> [--gegen <alt.csv>] [--md <tabelle.md>] [--soll-schreiben]
 *
 * CSV: `zeit;station;sekunden;hinweis`. Die Zeile `#rechenprobe` hält fest, wie schnell der Rechner war (Sekunden).
 * Ohne `--gegen` gilt `data/generated/tempo-soll.json`. Exit 1 = mindestens eine Station deutlich langsamer.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Deutlich langsamer heißt beides: mehr als so viel Mal so lang … */
export const FAKTOR_LANGSAMER = 1.5;
/** … und mindestens so viele Sekunden mehr. */
export const MINDEST_MEHR_S = 3;
export const RECHENPROBE = "#rechenprobe";
const KOPF = "zeit;station;sekunden;hinweis";
const HIER = path.dirname(fileURLToPath(import.meta.url));
export const SOLL_DATEI = path.resolve(HIER, "../../data/generated/tempo-soll.json");

export function median(werte) {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Stationen (Name → Sekundenliste) und Rechenprobe in ms (oder null). */
export function liesCsv(datei) {
  const stationen = new Map();
  const proben = [];
  for (const zeile of readFileSync(datei, "utf8").split(/\r?\n/)) {
    const [, station, sekunden] = zeile.split(";");
    const s = Number(sekunden);
    if (!station || !sekunden || !Number.isFinite(s)) continue;
    if (station === RECHENPROBE) proben.push(s * 1000);
    else stationen.set(station, [...(stationen.get(station) ?? []), s]);
  }
  return { stationen, rechenprobeMs: proben.length ? median(proben) : null };
}

/** Vergleichswerte aus einer CSV, im Format der Soll-Datei. */
export function vergleichAus({ stationen, rechenprobeMs }) {
  return { rechenprobeMs, stationen: Object.fromEntries([...stationen].map(([n, w]) => [n, median(w)])) };
}

export const liesSoll = (datei = SOLL_DATEI) => (existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : null);

/** Verhältnis neuer zu altem Rechner (> 1: jetzt langsamer); null, wenn eine Probe fehlt. */
export const eichfaktor = (neuMs, altMs) => (neuMs > 0 && altMs > 0 ? neuMs / altMs : null);

/** Ein Wert gegen den Vergleich; `erwartet` ist schon auf den jetzigen Rechner umgerechnet. */
export function bewerte(sekunden, vergleichswert, faktor = null) {
  if (vergleichswert === undefined || vergleichswert === null) return { erwartet: null, langsamer: false };
  const erwartet = vergleichswert * (faktor ?? 1);
  return { erwartet, langsamer: sekunden > erwartet * FAKTOR_LANGSAMER && sekunden - erwartet >= MINDEST_MEHR_S };
}

const sauber = (t) => String(t ?? "").replace(/[;\r\n]+/g, ",");
const s1 = (z) => (z === null || z === undefined ? "–" : z.toFixed(1).replace(".", ","));

/** Hängt eine Zeile an und meldet sofort, wenn die Station deutlich langsamer ist. */
export function schreibeZeit({ station, sekunden, hinweis = "", datei, sollDatei = SOLL_DATEI, melde = console.warn }) {
  mkdirSync(path.dirname(path.resolve(datei)), { recursive: true });
  if (!existsSync(datei)) writeFileSync(datei, KOPF + "\n");
  const name = sauber(station);
  let urteil = { erwartet: null, langsamer: false };
  const soll = name === RECHENPROBE ? null : liesSoll(sollDatei);
  if (soll) urteil = bewerte(sekunden, soll.stationen[name], eichfaktor(liesCsv(datei).rechenprobeMs, soll.rechenprobeMs));
  const text = [sauber(hinweis), urteil.langsamer ? "LANGSAMER" : ""].filter(Boolean).join(" ");
  appendFileSync(datei, `${new Date().toISOString()};${name};${sekunden.toFixed(1)};${text}\n`);
  if (urteil.langsamer) melde(`LANGSAMER: ${name} ${s1(sekunden)} s statt etwa ${s1(urteil.erwartet)} s`);
  return urteil;
}

/** Läuft die Rechenprobe (dauert einige Sekunden) und hält sie in der CSV fest. */
export function schreibeRechenprobe(datei) {
  const ms = Number(execFileSync(process.execPath, [path.join(HIER, "rechenprobe.mjs")], { encoding: "utf8" }).trim().split(/\s+/)[0]);
  schreibeZeit({ station: RECHENPROBE, sekunden: ms / 1000, datei });
  return ms;
}

/** Tabelle je Station; `vergleich` darf null sein. */
export function tabelle(neu, vergleich) {
  const faktor = vergleich ? eichfaktor(neu.rechenprobeMs, vergleich.rechenprobeMs) : null;
  const zeilen = [...neu.stationen].map(([station, w]) => {
    const mitte = median(w);
    const vgl = vergleich?.stationen[station];
    const u = bewerte(mitte, vgl, faktor);
    return { station, anzahl: w.length, kurz: Math.min(...w), mitte, lang: Math.max(...w), ...u };
  });
  return { faktor, zeilen, auffaellig: zeilen.filter((z) => z.langsamer) };
}

export function alsMarkdown({ faktor, zeilen }, vergleich) {
  const kopf = !vergleich
    ? "Noch kein Vergleichswert."
    : faktor === null
      ? "Ungeeicht verglichen: die Rechenprobe fehlt in einem der beiden Läufe."
      : `Geeicht: Vergleichswerte mal ${faktor.toFixed(2).replace(".", ",")} (Rechenprobe).`;
  const reihen = zeilen.map((z) => {
    const hinweis = z.langsamer ? "**langsamer**" : vergleich && z.erwartet === null ? "kein Vergleichswert" : "";
    return `| ${z.station.replace(/\|/g, "/")} | ${z.anzahl} | ${s1(z.kurz)} | ${s1(z.mitte)} | ${s1(z.lang)} | ${s1(z.erwartet)} | ${hinweis} |`;
  });
  return [kopf, "", "| Station | Anzahl | kürzeste | mittlere | längste | Vergleichswert | Hinweis |", "|---|---|---|---|---|---|---|", ...reihen, ""].join("\n");
}

export function schreibeSoll(neu, datei = SOLL_DATEI) {
  const soll = {
    datum: new Date().toISOString().slice(0, 10),
    rechner: `${os.cpus().length} × ${os.cpus()[0]?.model ?? "unbekannt"}, ${Math.round(os.totalmem() / 2 ** 30)} GB`,
    ...vergleichAus(neu),
  };
  writeFileSync(datei, JSON.stringify(soll, null, 2) + "\n");
  return soll;
}

export function kommando(argv, { sollDatei = SOLL_DATEI, sage = console.log } = {}) {
  const werte = { "--gegen": null, "--md": null };
  let csv = null;
  let sollSchreiben = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--soll-schreiben") sollSchreiben = true;
    else if (a in werte && argv[i + 1]) werte[a] = argv[++i];
    else if (!a.startsWith("--") && !csv) csv = a;
    else throw new Error(`Unbekanntes oder unvollständiges Argument: ${a}`);
  }
  if (!csv) throw new Error("Aufruf: zeiten-tabelle.mjs <neu.csv> [--gegen <alt.csv>] [--md <tabelle.md>] [--soll-schreiben]");
  const neu = liesCsv(csv);
  if (sollSchreiben) {
    if (!neu.stationen.size) throw new Error(`Keine Zeiten in ${csv}`);
    const soll = schreibeSoll(neu, sollDatei);
    sage(`Soll geschrieben: ${sollDatei} (${Object.keys(soll.stationen).length} Stationen${soll.rechenprobeMs ? "" : ", OHNE Rechenprobe"})`);
    return 0;
  }
  const vergleich = werte["--gegen"] ? vergleichAus(liesCsv(werte["--gegen"])) : liesSoll(sollDatei);
  const ergebnis = tabelle(neu, vergleich);
  const md = alsMarkdown(ergebnis, vergleich);
  if (werte["--md"]) writeFileSync(werte["--md"], md);
  else sage(md);
  sage(!vergleich ? "Noch kein Vergleichswert (keine Soll-Datei)." : `${ergebnis.auffaellig.length} Station(en) deutlich langsamer.`);
  for (const z of ergebnis.auffaellig) sage(`LANGSAMER: ${z.station} ${s1(z.mitte)} s statt etwa ${s1(z.erwartet)} s`);
  return ergebnis.auffaellig.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = kommando(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
  }
}
