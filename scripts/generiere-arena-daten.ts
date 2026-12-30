// ===================================================================================
// ARENA-DATEN GENERIEREN — statt sie abzuschreiben.
//
// Der Entwurf unter public/mockups/battle-mode.html braucht je Disziplin zwei Dinge:
// die Attribut-Gewichtsmatrix und die Slot-Rollen. Beides steht im Spiel bereits, und
// beides habe ich bisher VON HAND übertragen — erst für TDM, dann für Spurt.
//
// Das war schon bei zwei Disziplinen fehleranfällig (die Spurt-Slots fehlen laut
// Übergabe bis heute teilweise). Bei zwanzig wäre es fahrlässig: 20 Matrizen mit je
// zwölf Zahlen und 20 Slot-Sätze mit je sechs Profilen sind über 1400 Zahlen, die
// auseinanderlaufen können, ohne dass es jemand merkt.
//
// Deshalb dieses Skript. Es liest die echten Quellen —
//   lib/player-generator/official-discipline-weights.ts  (die Matrizen)
//   lib/lineups/matchday-slot-roles.ts                   (die Slot-Rollen)
// — und gibt einen fertigen JS-Block aus, der in den Entwurf kopiert wird.
//
//   npx tsx scripts/generiere-arena-daten.ts            → auf die Konsole
//   npx tsx scripts/generiere-arena-daten.ts --schreiben → direkt in den Entwurf
//
// Beim Schreiben wird nur der Bereich zwischen den beiden Markern ersetzt. Alles
// andere im Entwurf bleibt unangetastet.
// ===================================================================================

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { foundationSeedDisciplines } from "@/lib/data/dataAdapter";
import {
  officialDisciplineWeightOrder,
  playerGeneratorAttributeKeys,
} from "@/lib/player-generator/official-discipline-weights";
import { MATRIX_TAUSCH_JE_STAND, type MatrixStandNeu } from "@/lib/player-generator/matrix-stand";
import { resolveDisciplineWeightProfile } from "@/lib/player-generator/spiel-eignung-overrides";
import { resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";

const MARKER_AUF = "  // <<< GENERIERT: arena-daten — nicht von Hand ändern";
const MARKER_ZU = "  // >>> ENDE GENERIERT: arena-daten";

/**
 * SPURT-UEBERSCHREIBUNG (Produktionsanbindung 14.09., docs/design/
 * spurt-modellierung-recherche-05-09.md Abschnitt 1.3, Opus-Review PR #881 Fund F1):
 * `BAHN_ART.spurt.jeSeite` in public/mockups/battle-mode.engine.js ist jetzt 6 (Motor-
 * Feldgroesse = Saison-Maximalfeldgroesse, wie bei den anderen drei produktiv
 * angeschlossenen Bahn-Disziplinen Staffel/Takeshi's Castle/Time-Trial). Die generische
 * Formel darunter (`roh*2`, `roh = Discipline.playerCount`) liefert fuer Spurts
 * Katalogwert 2 nur 4 Slots — genau die Zahl, die vorher (fälschlich) auch `jeSeite`
 * war. `lib/lineups/matchday-slot-roles.ts` fuehrt fuer Spurt bereits sechs Rollen
 * (blockstart/acceleration/topspeed/lanecontrol/drivephase/photofinish); diese
 * Ueberschreibung sorgt dafuer, dass der Generator alle sechs auch tatsaechlich zieht,
 * statt bei den ersten vier abzuschneiden. `Discipline.playerCount` selbst bleibt bei 2
 * (das ist die TYPISCHE, nicht die maximale Feldgroesse — s. Kommentare an
 * `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`/`katalogStandardgroesse` in
 * lib/resolve/battle-mode-arena-team-points.ts), nur diese lokale Slot-Zahl wird
 * ueberschrieben.
 */
const SLOT_ZAHL_UEBERSCHREIBUNG: Partial<Record<string, number>> = {
  spurt: 6,
  // BATTLEFIELD (27.10., Chris: eigene Rollen je Kadergroesse): `ARENA_ART.battlefield.jeSeite`
  // ist jetzt 6, und SLOTS_JE_DISC.battlefield muss deshalb ALLE SECHS Rollen kennen (SLOTVON,
  // Labels, Aufstellungstafel). Welche davon bei k Spielern wirklich spielen und mit welchem
  // Profil, steht im eigenen Block BATTLEFIELD_SLOTS_JE_K darunter.
  battlefield: 6,
};

/** Wie viele Slots eine Disziplin in der Arena zeigt. */
function slotZahl(disziplinId: string): number {
  const ueberschrieben = SLOT_ZAHL_UEBERSCHREIBUNG[disziplinId];
  if (ueberschrieben != null) return ueberschrieben;
  const stamm = foundationSeedDisciplines.find((d) => d.id === disziplinId);
  // Die Stammdaten nennen für TDM 3, gebaut sind 6. Welche Zahl gilt, ist eine offene
  // Frage an Chris (siehe docs/BATTLE_ARENA_UEBERGABE.md). Bis sie beantwortet ist,
  // bleibt es bei dem, was der Entwurf zeigt: die Stammzahl verdoppelt, mindestens vier,
  // höchstens sechs. Das ist eine ANNAHME und steht deshalb hier an einer Stelle, statt
  // zwanzigmal verstreut.
  const roh = stamm?.playerCount ?? 4;
  return Math.max(4, Math.min(6, roh * 2));
}

function zahl(n: number): string {
  const g = Math.round(n * 10) / 10;
  return Number.isInteger(g) ? String(g) : g.toFixed(1);
}

function matrixBlock(): string {
  const zeilen: string[] = [];
  for (const id of officialDisciplineWeightOrder) {
    // GEWICHTSQUELLE ist resolveDisciplineWeightProfile, nicht die Matrix direkt: eine
    // Disziplin mit Spiel-Eignungs-Override (heute nur Football) speist BASIS_JE_DISC mit
    // DEREN Gewichten, damit der Motor dieselbe Rangfolge rechnet wie p.d[disziplin] im
    // Spiel (s. lib/player-generator/spiel-eignung-overrides.ts). Jede andere Disziplin
    // bekommt weiterhin die unveraenderte offizielle Matrix.
    //
    // ACHTUNG, die zugrundeliegende Tabelle ist TRANSPONIERT: sie ist nach Attribut
    // geschluesselt, nicht nach Disziplin — officialDisciplineWeightTable.power["tdm"] ist
    // 28, nicht officialDisciplineWeightTable["tdm"].power. Ich hatte es andersherum
    // angenommen und bekam zwanzig leere Matrizen — lautlos, weil eine leere Zeile kein
    // Fehler ist. resolveDisciplineWeightProfile liefert bereits nach Disziplin sortiert.
    const profil = resolveDisciplineWeightProfile(id, "alt");
    const w = Object.fromEntries(
      playerGeneratorAttributeKeys.map((k) => [k, profil[k] ?? 0]),
    ) as Record<string, number>;
    if (!Object.values(w).some((v) => v > 0)) continue;
    // Nur Attribute mit Gewicht: eine Null im Datensatz ist eine Aussage ("dieses
    // Attribut zählt hier nicht") und gehört nicht als Rauschen in die Rechnung.
    const paare = playerGeneratorAttributeKeys
      .map((k) => [k, w[k] ?? 0] as const)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}:${zahl(v)}`);
    zeilen.push(`    ${JSON.stringify(id)}: {${paare.join(",")}}`);
  }
  return `  const BASIS_JE_DISC={\n${zeilen.join(",\n")}\n  };`;
}

// EIN SLOT-EINTRAG ALS JS-OBJEKTLITERAL — geteilt zwischen slotBlock() (SLOTS_JE_DISC, alle
// zwanzig Disziplinen) und miniDmFfaSlotsJeKBlock() (MINI_DM_FFA_SLOTS_JE_K, PR 2 des
// 6-PR-Plans 21.10.: der FFA-Kampfmotor auf 6 Mini-DM-Rollen). Dieselbe Form, derselbe Weg
// zur kurzen Kennung ("tdm-6-vanguard" -> "vanguard") — nicht zweimal von Hand nachgebaut.
function rolleEintrag(r: unknown, kurzeId: string): string {
  const anyR = r as Record<string, unknown>;
  const profil = anyR.slotWeightProfile as Record<string, number> | undefined;
  const p = profil
    ? Object.entries(profil)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}:${zahl(v)}`)
        .join(",")
    : "";
  const gross = String(anyR.majorPositiveAttribute ?? "");
  const klein = String(anyR.minorPositiveAttribute ?? "");
  const last = String(anyR.strainAttribute ?? "");
  const mueh = String(anyR.fatigueProfile ?? "");
  return (
    `{id:${JSON.stringify(kurzeId)},` +
    `label:${JSON.stringify(String(anyR.label ?? ""))},` +
    `text:${JSON.stringify(String(anyR.description ?? ""))},` +
    `gross:${JSON.stringify(gross)},klein:${JSON.stringify(klein)},` +
    `last:${JSON.stringify(last)},mueh:${JSON.stringify(mueh)},` +
    `profil:{${p}}}`
  );
}

function slotBlock(): string {
  const zeilen: string[] = [];
  for (const id of officialDisciplineWeightOrder) {
    const n = slotZahl(id);
    const rollen = resolveSlotRolesForDiscipline(id, id, n, "alt");
    if (!rollen.length) continue;
    const eintraege = rollen.map((r) => {
      // KURZE KENNUNG. Die Quelle liefert "tdm-6-vanguard"; der Entwurf spricht seine
      // Slots aber als "vanguard" an — in der Aufstellung, im Rennplan, in den Befehlen.
      // Die lange Kennung hier durchzureichen hiesse, all diese Stellen zu brechen.
      const langeId = String((r as Record<string, unknown>).roleId ?? "");
      const kurzeId = langeId.replace(new RegExp(`^${id}-${n}-`), "");
      return `      ${rolleEintrag(r, kurzeId)}`;
    });
    zeilen.push(`    ${JSON.stringify(id)}:[\n${eintraege.join(",\n")}\n    ]`);
  }
  return `  const SLOTS_JE_DISC={\n${zeilen.join(",\n")}\n  };`;
}

// MINI-DM-FFA-ROLLEN JE KADERGROESSE k=2..6 (PR 2 des 6-PR-Plans, 21.10.): der FFA-
// Kampfmotor (public/mockups/battle-mode.engine.js, MINI_DM_FFA_SLOTS_JE_K) bekommt hier
// die Slot-Profile, die die Aufstellungs-UI fuer JEDE Mini-DM-Kadergroesse bereits zeigt
// (lib/lineups/matchday-slot-roles.ts, SECHS Rollen-Themen seit je: frontliner/finisher/
// trickfighter/ironguard/chaosdriver/lasthit) — "gezeigt ist gleich gespielt".
//
// BEWUSST GETRENNT von SLOTS_JE_DISC["mini-dm"], das unveraendert beim 4er-Set bleibt (die
// Dev-Arena-Anzeige und die CI-Rangtreue-Basislinie haengen daran, s. PR-Beschreibung) —
// dieser Block speist AUSSCHLIESSLICH den neuen, separaten MINI_DM_FFA_SLOTS_JE_K-Mechanismus.
function miniDmFfaSlotsJeKBlock(): string {
  const zeilen: string[] = [];
  for (let k = 2; k <= 6; k += 1) {
    const rollen = resolveSlotRolesForDiscipline("mini-dm", "mini-dm", k, "alt");
    const eintraege = rollen.map((r) => {
      const langeId = String((r as Record<string, unknown>).roleId ?? "");
      const kurzeId = langeId.replace(new RegExp(`^mini-dm-${k}-`), "");
      return `      ${rolleEintrag(r, kurzeId)}`;
    });
    zeilen.push(`    ${k}:[\n${eintraege.join(",\n")}\n    ]`);
  }
  return `  const MINI_DM_FFA_SLOTS_JE_K={\n${zeilen.join(",\n")}\n  };`;
}

// BATTLEFIELD-ROLLEN JE KADERGROESSE k=2..6 (Chris 27.10.: „es kann bei 2 spielern ja andere
// slots geben als bei 6 spielern"). Anders als bei Mini-DM ist das hier nicht nur ein anderes
// Profil derselben gekuerzten Liste, sondern eine ANDERE ZUSAMMENSETZUNG je k
// (ROLE_THEME_IDS_BY_SLOT_COUNT in lib/lineups/matchday-slot-roles.ts): bei k=2 Siege Core +
// Morale Anchor statt Commander + Spotter. Der Motor (build(), battle-mode.engine.js) waehlt
// je Seite die Liste fuer ihre tatsaechliche Kopfzahl und gibt baueEinheit() das k-Profil mit.
function battlefieldSlotsJeKBlock(): string {
  const zeilen: string[] = [];
  for (let k = 2; k <= 6; k += 1) {
    const rollen = resolveSlotRolesForDiscipline("battlefield", "battlefield", k, "alt");
    const eintraege = rollen.map((r) => {
      const langeId = String((r as Record<string, unknown>).roleId ?? "");
      const kurzeId = langeId.replace(new RegExp(`^battlefield-${k}-`), "");
      return `      ${rolleEintrag(r, kurzeId)}`;
    });
    zeilen.push(`    ${k}:[\n${eintraege.join(",\n")}\n    ]`);
  }
  return `  const BATTLEFIELD_SLOTS_JE_K={\n${zeilen.join(",\n")}\n  };`;
}

// MATRIX-STAND "speed-tdm" (30.12., lib/player-generator/matrix-stand.ts): nur die getauschten Disziplinen, als zweiter Satz.
// `matrixStandAnwenden()` im Motor legt ihn je Spiel ueber BASIS_JE_DISC und SLOTS_JE_DISC.
function matrixTauschBlock(stand: MatrixStandNeu, name: string): string {
  const zeilen = Object.keys(MATRIX_TAUSCH_JE_STAND[stand]).map((id) => {
    const profil = Object.entries(resolveDisciplineWeightProfile(id, stand))
      .filter(([, v]) => (v ?? 0) > 0)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
      .map(([k, v]) => `${k}:${zahl(v ?? 0)}`)
      .join(",");
    const n = slotZahl(id);
    const slots = resolveSlotRolesForDiscipline(id, id, n, stand).map((r) => {
      const langeId = String((r as unknown as Record<string, unknown>).roleId ?? "");
      return `        ${rolleEintrag(r, langeId.replace(new RegExp(`^${id}-${n}-`), ""))}`;
    });
    return `    ${JSON.stringify(id)}:{basis:{${profil}},slots:[\n${slots.join(",\n")}\n    ]}`;
  });
  return `  const ${name}={\n${zeilen.join(",\n")}\n  };`;
}

function bericht(): string {
  const z: string[] = [];
  z.push("Disziplin        Slots  Attribute mit Gewicht > 0 (absteigend)");
  for (const id of officialDisciplineWeightOrder) {
    const profil = resolveDisciplineWeightProfile(id, "alt");
    const w = Object.fromEntries(
      playerGeneratorAttributeKeys.map((k) => [k, profil[k] ?? 0]),
    ) as Record<string, number>;
    const oben = playerGeneratorAttributeKeys
      .map((k) => [k, w[k] ?? 0] as const)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    const summe = oben.reduce((s, [, v]) => s + v, 0);
    z.push(
      `${id.padEnd(16)} ${String(slotZahl(id)).padStart(5)}  ` +
        `${oben.length} Attribute, Summe ${zahl(summe)} — ` +
        oben
          .slice(0, 4)
          .map(([k, v]) => `${k} ${zahl(v)}`)
          .join(", "),
    );
  }
  return z.join("\n");
}

const block = [
  MARKER_AUF,
  "  // Erzeugt von scripts/generiere-arena-daten.ts aus den echten Quellen des Spiels:",
  "  //   lib/player-generator/official-discipline-weights.ts  (Gewichtsmatrizen)",
  "  //   lib/player-generator/spiel-eignung-overrides.ts      (Spiel-Eignung, heute Mini-DM)",
  "  //   lib/lineups/matchday-slot-roles.ts                   (Slot-Rollen, inkl. Mini-DM-FFA-",
  "  //     Rollen je Kadergroesse k=2..6, PR 2 des 6-PR-Plans 21.10.; Battlefield-Rollen",
  "  //     je Kadergroesse k=2..6, eigene Zusammensetzung je k, 27.10.)",
  "  // Wer hier etwas von Hand ändert, verliert es beim nächsten Lauf.",
  matrixBlock(),
  slotBlock(),
  miniDmFfaSlotsJeKBlock(),
  battlefieldSlotsJeKBlock(),
  matrixTauschBlock("speed-tdm", "MATRIX_SPEED_TDM"),
  matrixTauschBlock("tdm-power", "MATRIX_TDM_POWER"),
  matrixTauschBlock("max30", "MATRIX_MAX30"),
  MARKER_ZU,
].join("\n");

const schreiben = process.argv.includes("--schreiben");

if (!schreiben) {
  console.log(bericht());
  console.log("\n" + "=".repeat(70) + "\n");
  console.log(block);
  console.log(
    `\n${officialDisciplineWeightOrder.length} Disziplinen. Mit --schreiben landet der Block direkt im Entwurf.`,
  );
} else {
  // Seit Phase 2 (Modul-Extraktion) liegt der Motor-Code nicht mehr inline in
  // battle-mode.html, sondern in der ausgelagerten battle-mode.engine.js — die Marker
  // und der BASIS_JE_DISC-Block sind mitgewandert, s. FoundationBattleArenaHost.tsx.
  const pfad = resolve(process.cwd(), "public/mockups/battle-mode.engine.js");
  const alt = readFileSync(pfad, "utf8");
  const auf = alt.indexOf(MARKER_AUF);
  const zu = alt.indexOf(MARKER_ZU);
  if (auf < 0 || zu < 0) {
    console.error(
      "Marker nicht gefunden. Der Motor (public/mockups/battle-mode.engine.js) braucht einmalig die beiden Zeilen\n" +
        `  ${MARKER_AUF}\n  ${MARKER_ZU}\n` +
        "um den bisherigen BASIS_JE_DISC/SLOTS_JE_DISC-Block herum.",
    );
    process.exit(1);
  }
  const neu = alt.slice(0, auf) + block + alt.slice(zu + MARKER_ZU.length);
  writeFileSync(pfad, neu, "utf8");
  console.log(bericht());
  console.log(`\nGeschrieben nach ${pfad} (${officialDisciplineWeightOrder.length} Disziplinen).`);
}
