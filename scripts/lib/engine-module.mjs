/**
 * ENGINE-MODULE (05.12., Effizienz-Auftrag "Engine aufteilen", arena-engine/CLAUDE.md).
 *
 * Die Arena-Engine `public/mockups/battle-mode.engine.js` ist EINE async-IIFE mit ~80.000 Zeilen.
 * Ihre Quelle liegt seit 05.12. in Abschnitten unter `arena-engine/` (Reihenfolge und Anker in
 * `arena-engine/reihenfolge.json`). Die Abschnitte sind KEINE eigenstaendigen JS-Module, sondern
 * Textstuecke: aneinandergehaengt ergeben sie Byte fuer Byte die Gesamtdatei. Deshalb aendert der
 * Schnitt weder Wertung noch Fingerabdruck noch den Eingabe-Hash des Vorlaufs
 * (`lib/battle/arena-eingabe-hash.ts` hasht die Gesamtdatei).
 *
 * KEINE MARKEN IN DER GESAMTDATEI. Die Grenzen stehen nur im Manifest, je Abschnitt als ANKER plus
 * DAVOR: der Anker ist der Anfang einer Zeile nahe am Abschnittsbeginn, die in der ganzen Datei genau
 * einmal am Zeilenanfang steht (meist die Titelzeile des Kopfkommentars, z. B.
 * `  // DAS SKILL-SCHEMA — und warum`); `davor` sagt, wie viele Zeilen ueber dem Anker noch zum
 * Abschnitt gehoeren (z. B. die `// ====`-Linie darueber). Damit laesst sich auch eine in einem
 * alten Branch bearbeitete Gesamtdatei wieder zerlegen: Einfuegungen und Loeschungen irgendwo im
 * Abschnitt verschieben nichts, nur die Ankerzeile selbst und die `davor`-Zeilen muessen bleiben.
 * Zeilennummern waeren dagegen schon nach der ersten eingefuegten Zeile falsch.
 *
 * Gearbeitet wird auf Buffern (nicht auf dekodiertem Text), damit kein Byte durch eine
 * UTF-8-Rundreise wandert.
 *
 * FEINSCHNITT JE DISZIPLIN (06.12.): jedes Modul traegt `disziplinen` -- Disziplin-IDs (eigener Code
 * dieser Disziplin), Chassis-Namen aus `manifest.chassis` (gemeinsam fuer alle Disziplinen des Chassis)
 * oder `kern` (alle). `moduleFuerDisziplin()` liefert daraus die Leseliste eines Arena-Auftrags
 * (`node scripts/engine-zusammensetzen.mjs --liste <disziplin>`).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MODUL_VERZEICHNIS = path.join(REPO_WURZEL, "arena-engine");
export const MANIFEST_PFAD = path.join(MODUL_VERZEICHNIS, "reihenfolge.json");

/**
 * @typedef {{ datei: string, anker: string | null, davor?: number, disziplinen?: string[], inhalt?: string }} ModulEintrag
 * @typedef {{ ziel: string, chassis?: Record<string, string[]>, aliase?: Record<string, string>, module: ModulEintrag[] }} Manifest
 * @typedef {{ datei: string, inhalt: Buffer }} Modul
 */

/** @returns {Manifest} */
export function ladeManifest(manifestPfad = MANIFEST_PFAD) {
  /** @type {Manifest} */
  const manifest = JSON.parse(readFileSync(manifestPfad, "utf8"));
  if (!Array.isArray(manifest.module) || manifest.module.length === 0) {
    throw new Error(`${manifestPfad}: "module" fehlt oder ist leer.`);
  }
  if (manifest.module[0].anker !== null) {
    throw new Error(`${manifestPfad}: das erste Modul hat keinen Anker (anker: null), es beginnt bei Byte 0.`);
  }
  for (const [i, m] of manifest.module.entries()) {
    if (i === 0) continue;
    if (typeof m.anker !== "string" || m.anker.trim() === "") {
      throw new Error(`${manifestPfad}: Modul ${m.datei} braucht einen Anker (Anfang einer eindeutigen Zeile).`);
    }
    if (m.davor !== undefined && !(Number.isInteger(m.davor) && m.davor >= 0)) {
      throw new Error(`${manifestPfad}: Modul ${m.datei}: "davor" muss eine ganze Zahl >= 0 sein.`);
    }
  }
  const bekannt = bekannteEtiketten(manifest);
  for (const m of manifest.module) {
    if (m.disziplinen === undefined) continue;
    if (!Array.isArray(m.disziplinen) || m.disziplinen.length === 0) {
      throw new Error(`${manifestPfad}: Modul ${m.datei}: "disziplinen" muss eine nicht leere Liste sein.`);
    }
    for (const t of m.disziplinen) {
      if (!bekannt.has(t)) {
        throw new Error(
          `${manifestPfad}: Modul ${m.datei}: unbekanntes Etikett ${JSON.stringify(t)} in "disziplinen" ` +
            `(erlaubt: Disziplin-IDs aus "chassis", die Chassis-Namen selbst und "kern").`,
        );
      }
    }
  }
  return manifest;
}

/** Alle erlaubten Etiketten: Disziplin-IDs, Chassis-Namen, "kern". */
export function bekannteEtiketten(manifest) {
  const chassis = manifest.chassis ?? {};
  return new Set(["kern", ...Object.keys(chassis), ...Object.values(chassis).flat()]);
}

/** Disziplin-ID zu einer Eingabe (ID oder Alias aus manifest.aliase) oder null. */
export function disziplinAus(manifest, eingabe) {
  const chassis = manifest.chassis ?? {};
  const alle = new Set(Object.values(chassis).flat());
  const roh = String(eingabe).trim().toLowerCase();
  const id = (manifest.aliase ?? {})[roh] ?? roh;
  return alle.has(id) ? id : null;
}

/**
 * Leseliste einer Disziplin: `eigen` (Module mit ihrer ID), `chassis` (Module ihres Chassis, die nicht
 * schon eigen sind) und `kern` (alles, was alle Disziplinen teilen). Wirft bei unbekannter Disziplin.
 * @returns {{ disziplin: string, chassisName: string | null, eigen: ModulEintrag[], chassis: ModulEintrag[], kern: ModulEintrag[] }}
 */
export function moduleFuerDisziplin(manifest, eingabe) {
  const disziplin = disziplinAus(manifest, eingabe);
  if (!disziplin) {
    const ids = Object.values(manifest.chassis ?? {}).flat();
    throw new Error(
      `Unbekannte Disziplin ${JSON.stringify(eingabe)}. Bekannt: ${ids.join(", ")}` +
        ` (Kurzformen: ${Object.keys(manifest.aliase ?? {}).join(", ")}).`,
    );
  }
  const chassisName = Object.entries(manifest.chassis ?? {}).find(([, ids]) => ids.includes(disziplin))?.[0] ?? null;
  const eigen = [], chassis = [], kern = [];
  for (const m of manifest.module) {
    const t = m.disziplinen ?? [];
    if (t.includes(disziplin)) eigen.push(m);
    else if (chassisName && t.includes(chassisName)) chassis.push(m);
    else if (t.includes("kern")) kern.push(m);
  }
  return { disziplin, chassisName, eigen, chassis, kern };
}

/** `.js`-Dateien im Modulverzeichnis, die das Manifest nicht kennt (z. B. alte Namen nach einem Merge). */
export function fremdeModulDateien(manifest, verzeichnis = MODUL_VERZEICHNIS) {
  if (!existsSync(verzeichnis)) return [];
  const bekannt = new Set(manifest.module.map((m) => m.datei));
  return readdirSync(verzeichnis).filter((d) => d.endsWith(".js") && !bekannt.has(d)).sort();
}

export function zielPfad(manifest) {
  return path.join(REPO_WURZEL, manifest.ziel);
}

/** Zerlegt einen Buffer in Zeilen: Startoffset und Text (ohne \n) je Zeile. */
function zeilenVon(puffer) {
  const zeilen = [];
  let start = 0;
  for (;;) {
    const nl = puffer.indexOf(0x0a, start);
    const ende = nl === -1 ? puffer.length : nl;
    zeilen.push({ start, text: puffer.toString("utf8", start, ende) });
    if (nl === -1) break;
    start = nl + 1;
  }
  return zeilen;
}

/**
 * Sucht die Abschnittsgrenzen in einer Gesamtdatei. Wirft mit einer verstaendlichen Meldung, wenn ein
 * Anker fehlt, mehrfach vorkommt oder die Reihenfolge nicht mehr stimmt.
 * @returns {{datei:string, start:number, ende:number, zeile:number, zeilen:number}[]}
 */
export function findeGrenzen(puffer, manifest) {
  const zeilen = zeilenVon(puffer);
  const starts = [0];
  for (let k = 1; k < manifest.module.length; k++) {
    const { datei, anker } = manifest.module[k];
    const davor = manifest.module[k].davor ?? 0;
    const treffer = [];
    for (let i = 0; i < zeilen.length; i++) if (zeilen[i].text.startsWith(anker)) treffer.push(i);
    if (treffer.length !== 1) {
      throw new Error(
        `Anker von ${datei} (${JSON.stringify(anker)}) steht ${treffer.length}x am Zeilenanfang` +
          (treffer.length ? ` (Zeilen ${treffer.map((i) => i + 1).join(", ")})` : "") +
          ", erwartet genau 1x. Anker in arena-engine/reihenfolge.json anpassen oder die Zeile eindeutig halten.",
      );
    }
    const startZeile = treffer[0] - davor;
    const vorige = starts[k - 1];
    if (startZeile <= vorige) {
      throw new Error(
        `Reihenfolge verletzt: ${datei} beginnt (Zeile ${startZeile + 1}) nicht hinter ${manifest.module[k - 1].datei} ` +
          `(Zeile ${vorige + 1}). Wurde Code zwischen Abschnitten verschoben?`,
      );
    }
    starts.push(startZeile);
  }
  return manifest.module.map((m, k) => {
    const start = zeilen[starts[k]].start;
    const ende = k + 1 < starts.length ? zeilen[starts[k + 1]].start : puffer.length;
    return { datei: m.datei, start, ende, zeile: starts[k] + 1, zeilen: zaehleZeilen(puffer.subarray(start, ende)) };
  });
}

/** Gesamtdatei -> Abschnitte (Buffer je Modul, in Manifest-Reihenfolge). */
export function zerlege(puffer, manifest) {
  return findeGrenzen(puffer, manifest).map((g) => ({ ...g, inhalt: puffer.subarray(g.start, g.ende) }));
}

/**
 * Liest die Abschnitte aus `arena-engine/` (oder `verzeichnis`) in Manifest-Reihenfolge.
 * @param {Manifest} manifest
 * @returns {Modul[]}
 */
export function leseModule(manifest, verzeichnis = MODUL_VERZEICHNIS) {
  return manifest.module.map((m) => {
    const pfad = path.join(verzeichnis, m.datei);
    if (!existsSync(pfad)) throw new Error(`Modul fehlt: ${path.relative(REPO_WURZEL, pfad)}`);
    return { datei: m.datei, inhalt: readFileSync(pfad) };
  });
}

/** Abschnitte -> Gesamtdatei (reines Aneinanderhaengen, kein Trenner). */
export function setzeZusammen(module) {
  return Buffer.concat(module.map((m) => m.inhalt));
}

/** Erste abweichende Stelle zweier Buffer (Byte und 1-basierte Zeile) oder null. */
export function ersteAbweichung(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  if (i === n && a.length === b.length) return null;
  let zeile = 1;
  for (let k = 0; k < i; k++) if (a[k] === 0x0a) zeile++;
  return { byte: i, zeile };
}

/**
 * Rundweg: zerlegt man die zusammengesetzte Datei wieder, muessen exakt dieselben Abschnitte
 * herauskommen. Schlaegt fehl, wenn ein Modul seinen Anker verloren hat, ein Anker doppelt vorkommt,
 * ein Modul nicht mit Zeilenende aufhoert oder Kopfzeilen (`davor`) zwischen zwei Modulen
 * verschoben wurden.
 * @returns {string[]} Liste der Abweichungen (leer = in Ordnung)
 */
export function pruefeRundweg(module, manifest) {
  const fehler = [];
  for (const m of module.slice(0, -1)) {
    if (m.inhalt.length === 0 || m.inhalt[m.inhalt.length - 1] !== 0x0a) {
      fehler.push(`${m.datei}: muss mit einem Zeilenende aufhoeren (jedes Modul ausser dem letzten).`);
    }
  }
  if (fehler.length) return fehler;
  let neu;
  try {
    neu = zerlege(setzeZusammen(module), manifest);
  } catch (f) {
    return [f instanceof Error ? f.message : String(f)];
  }
  for (let k = 0; k < module.length; k++) {
    if (!module[k].inhalt.equals(neu[k].inhalt)) {
      fehler.push(
        `${module[k].datei}: Grenze verschoben (zerlegt beginnt es in Zeile ${neu[k].zeile} der Gesamtdatei). ` +
          "Die Ankerzeile und die `davor`-Zeilen darueber muessen die ersten Zeilen des Moduls bleiben.",
      );
    }
  }
  return fehler;
}

export function zaehleZeilen(puffer) {
  let n = 0;
  for (let i = 0; i < puffer.length; i++) if (puffer[i] === 0x0a) n++;
  if (puffer.length && puffer[puffer.length - 1] !== 0x0a) n++;
  return n;
}
