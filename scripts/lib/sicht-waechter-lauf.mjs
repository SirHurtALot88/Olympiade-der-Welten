// @ts-check
/**
 * SICHT-WAECHTER, LAUFSEITE (13.12., docs/regeln/sicht-waechter.md): oeffnet den Arena-Motor im Node-Kontext (kein Chromium) MIT der Kulissen-Datei
 * (ohne sie waehlt das Zeitfahren die alte Draufsicht, nicht die Iso-Welt) und holt die Spur eines Rennens (window.__arena.zfSichtLauf, arena-engine/64-06).
 * Die Pruefungen selbst stehen in lib/battle/sicht-waechter.ts; hier wird nur gefahren und die Spur als reines JSON zurueckgegeben.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { baueMotorKontext } from "../../lib/battle/arena-node-motor.mjs";

/** @param {string} mockupVerzeichnis Ordner mit battle-mode.rezepte.js, battle-mode.kulissen.js und battle-mode.engine.js */
export async function oeffneSichtSeite(mockupVerzeichnis) {
  const kontext = baueMotorKontext();
  vm.runInContext("window.AudioContext = undefined; window.webkitAudioContext = undefined;", kontext.fenster);
  for (const datei of ["battle-mode.rezepte.js", "battle-mode.kulissen.js", "battle-mode.engine.js"]) {
    const pfad = path.join(mockupVerzeichnis, datei);
    new vm.Script(readFileSync(pfad, "utf8"), { filename: pfad }).runInContext(kontext.fenster);
  }
  for (let i = 0; i < 2000 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  if (!kontext.fenster.__arena) throw new Error("sicht-waechter-lauf: window.__arena nicht bereit");
  return {
    /**
     * Eine Spur: ein ganzes Zeitfahren, Schritt fuer Schritt.
     * @param {{ saat?: number, kontakt?: string|null, welt?: string, kulisse?: string, schritt?: number }} [opt]
     */
    spur(opt = {}) {
      const A = kontext.fenster.__arena;
      A.setDisc("time-trial");
      A.kulisseQa(opt.kulisse ?? "etappe-vulkan");
      const roh = A.zfSichtLauf(opt.saat ?? 1337, { kontakt: opt.kontakt === undefined ? "neu" : opt.kontakt, welt: opt.welt ?? "hoellenschlund", schritt: opt.schritt ?? 3 });
      return JSON.parse(JSON.stringify(roh));
    },
    /** window.__arena (fuer Aufrufer, die zusaetzlich spieleBahn() u. a. fahren wollen). */
    arena() { return kontext.fenster.__arena; },
    schliessen() { kontext.aufraeumen(); },
  };
}
