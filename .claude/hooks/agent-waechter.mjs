#!/usr/bin/env node
// PreToolUse-Hook auf Agent|Task (Regel-Wächter, Chris 08.12.). Fail-open: jeder interne Fehler erlaubt den Start.
import { entscheideRoh, ausgabeFuerEntscheidung } from "./waechter-kern.mjs";
import { abgleichOffene, haengeAn, leseRegister, leseStdin, syncNachFuenfEintraegen, protokolliereFelder } from "./pm-io.mjs";

try {
  const raw = leseStdin();
  let register = [];
  try {
    // Vor dem Zählen: Agenten, deren Ende nie gemeldet wurde, über ihr Transkript abschließen.
    if (abgleichOffene(leseRegister(), Date.now()) > 0) syncNachFuenfEintraegen();
    register = leseRegister();
  } catch {
    /* Register unlesbar: ohne Zählung weiter */
  }
  const e = entscheideRoh(raw, register, Date.now());
  try {
    protokolliereFelder("PreToolUse:Agent", JSON.parse(raw));
  } catch {
    /* egal */
  }
  if (e.entscheidung === "allow" && e.eintrag) {
    try {
      haengeAn("register.jsonl", e.eintrag);
      syncNachFuenfEintraegen();
    } catch (err) {
      e.warnung = `Register nicht schreibbar: ${err.message}`;
    }
  }
  const out = ausgabeFuerEntscheidung(e);
  if (out) process.stdout.write(JSON.stringify(out) + "\n");
} catch (err) {
  process.stdout.write(JSON.stringify({ systemMessage: `[regel-waechter] fail-open: ${err && err.message}` }) + "\n");
}
process.exit(0);
