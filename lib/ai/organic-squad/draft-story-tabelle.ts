/**
 * TABELLEN-NACHSCHÄRFUNG der schweren Teams (Stempel `kiDraftTabelle`, 20.12.): Death Peaches, Cold Steel, Silver Soldiers, Project Suicide,
 * Hostile Takeover. Anlass: Auswertung `lore-fehlgriffe-20-12.md` (Chris 20.12.: „die Tabelle ist der Hebel, besserer Fit statt mehr Einschränkung;
 * Peaches nicht komplett beschränken“). Der Code nahm Spieler OHNE jeden Gern-Treffer (Peaches: Pflanze, Mondelfe, brave Magierin), weil die
 * Tabellen nur Ja/Nein kannten und weiche Ritter, Puppen oder zaghafte Dämoninnen genauso viel zählten wie die Kernfiguren.
 *
 * Aufbau: die Werte hier werden NUR mit Stempel `neu` über `TEAM_STORY`/`TEAM_LORE` gelegt (`mischeRegel`: Listen vereinigt, Gewichte und Faktoren
 * überschrieben). Ohne Stempel (`alt`) ändert sich kein Wert, der Rückweg ist bit-gleich.
 *
 * `faktor` stuft einen Eintrag ab oder auf (Name klein geschrieben, gilt für Rasse, Klasse, Unterklasse, Eigenschaft und Wesen; Standard 1).
 * Umrechnung der Skala +5 bis −20 (Chris, 17.12.): Gern = Wert / 5; Meiden = Wert / 4 (−4 ist das Standard-Gewicht der Kategorie), höchstens 2,5.
 * Ein Name hat EINEN Faktor je Team (Rasse `Dragon` und Unterklasse `Dragon` teilen ihn).
 */
import type { StoryRegel } from "./draft-story";

/** Zusätze und Faktoren je Team für `TEAM_STORY` (Eigenschaften, Unterklassen, Rassen, Klassen, Gesinnung, Ausschluss). */
export const TEAM_STORY_TABELLE: Record<string, StoryRegel> = {
  "D-P": {
    grund: "Tabelle 20.12.: Rasse und Unterklasse tragen (Dämonin/Succubus), die Charakterschwäche (zaghaft) drückt nur leicht; Elfe, Tier, Dschungel/Druide ungern, Pflanze nur leicht.",
    gernRassen: ["Demon"],
    meidenRassen: ["Plant", "Elf", "Animal"],
    // Gern-Gewichte höher (Standard der Peaches 0,35 bis 0,4), damit ein Succubus-Treffer 1 bis 1,5 Story-Punkte wert ist und Spieler ohne jeden Gern-Treffer nicht mehr vorn liegen
    gewichte: { gernRasse: 0.6, gernUnter: 0.6, gernUnterMax: 1.2, gernEigen: 0.5, gernEigenMax: 1.0 },
    meidenUnter: ["Jungle", "Druid"],
    faktor: {
      // Rasse: Dämon +5, Elf −2, Tier −3, Pflanze nur −2 (Chris 20.12.: Ramona mag Pflanzen)
      demon: 1, elf: 0.5, animal: 0.75, plant: 0.5,
      // Unterklasse: Succubus +5, Whore/Vampire/Fallen Angel +4, Assassin/Warlock/Trickster/Ninja +3, Drainer +2; Jungle/Druid −4, Knight/Guardian/God −5
      succubus: 1, whore: 0.8, vampire: 0.8, "fallen angel": 0.8, assassin: 0.6, warlock: 0.6, trickster: 0.6, ninja: 0.6, drainer: 0.4,
      jungle: 1, druid: 1, knight: 1.25, guardian: 1.25, god: 1.25,
      // Eigenschaft: Sexy +5, Manipulative +4, Devious/Cruel/Vindictive/Diva +3; Fair/Relaxed −3; Timid/FaintHearted nur −2 (sonst fliegen drei von vier Dämoninnen raus)
      sexy: 1, manipulative: 0.8, devious: 0.6, cruel: 0.6, vindictive: 0.6, diva: 0.6, fair: 0.75, relaxed: 0.75, timid: 0.5, fainthearted: 0.5,
    },
  },
  "C-S": {
    grund: "Tabelle 20.12.: Duellanten vor weichen Priester-Rittern (Swashbuckler/Warrior vor Knight/Cleric); zaghaft, ängstlich, selbstlos ungern.",
    gernUnter: ["Ninja"],
    meidenUnter: ["Cleric"],
    meidenEigen: ["Timid", "FaintHearted", "Altruistic"],
    // Unterklassen tragen stärker (Lore-Standard 0,6), sonst gewinnt „Knight“ gegen Swashbuckler allein über Bild und Waffe
    gewichte: { gernUnter: 0.9, gernUnterMax: 1.5 },
    // Deckel höher: bei 2,4 stoßen fast alle Klingenträger an die Grenze und der Unterschied Swashbuckler/Knight geht verloren
    deckelMax: 3.2,
    faktor: {
      swashbuckler: 1, warrior: 0.8, ninja: 0.6, knight: 0.4, guardian: 0.4, cleric: 1,
      disciplined: 0.8, fair: 0.8, loyal: 0.6, diligent: 0.6, cool: 0.6,
      timid: 0.75, fainthearted: 0.75, altruistic: 0.75,
    },
  },
  "S-S": {
    grund: "Tabelle 20.12.: die echte Bot-Armee (Unterklasse Bot, Roboter-Bild) vor der breiten Rasse Konstrukt (Puppen, Golems, Mutanten).",
    gernRassen: ["Construct"],
    meidenEigen: ["Timid", "FaintHearted"],
    // Bot-Unterklasse trägt (Standard-Gewicht der Lore-Regel 0,6 -> 0,9), Rasse Konstrukt nur noch +3
    gewichte: { gernUnter: 0.9, gernUnterMax: 1.5 },
    faktor: {
      construct: 0.6,
      bot: 1, augmented: 0.8, engineer: 0.6,
      disciplined: 0.6, diligent: 0.6, cool: 0.6,
      feisty: 0.75, gambler: 0.75, timid: 0.5, fainthearted: 0.5,
    },
  },
  "P-S": {
    grund: "Tabelle 20.12.: verbissene Außenseiter; FiredUp/Renegade/Feisty ergänzt (Claude fährt damit klar besser), Undead/Wraith/Isolated vorn.",
    gernEigen: ["FiredUp", "Feisty", "Renegade"],
    gernUnter: ["Beast"],
    // Neue Einträge abgestuft (FiredUp +4, Renegade +3, Feisty +2, Beast +2); die bestehenden Unterklassen (Undead, Wraith, Isolated, Maniac ...) bleiben auf 1,
    // weil jede Abstufung unter 1 sie gegenüber dem Stand vor der Tabelle schwächte (Lernmaß der Suicide fiel von 40 auf 30 %)
    faktor: { firedup: 0.8, renegade: 0.6, feisty: 0.4, beast: 0.4 },
  },
  "H-T": {
    grund: "Tabelle 20.12.: harter Ausschluss für klare Fehlgriffe (Druid, Cleric, Guardian, Vigilante, God, Angel, Rasse Tier), damit ein hoher Alien-Wert den Abzug nicht zudeckt (Nekira, Pherrix). Die volle Tabelle von Chris (17.12.) ist bewusst NICHT eingetragen: sie senkt die Übereinstimmung mit Claude von 50 auf 21 bis 36 %.",
    ausschluss: { unter: ["Druid", "Cleric", "Guardian", "Vigilante", "God", "Angel"], rassen: ["Animal"] },
  },
};

/** Zusätze für `TEAM_LORE` (Look aus der Bildbeschreibung): Silver Soldiers neutralisieren Puppen/Mutanten/Insekten/Elementare nur leicht (kein Ausschluss). */
export const TEAM_LORE_TABELLE: Record<string, StoryRegel> = {
  "S-S": {
    meidenWesen: ["insekt", "mutant", "elementar"],
    lookGewichte: { gernWesen: 0.9 },
    faktor: { roboter_konstrukt: 1, insekt: 0.3, mutant: 0.3, elementar: 0.3 },
  },
};

const VEREINT = ["gernRassen", "meidenRassen", "gernKlassen", "meidenKlassen", "gernUnter", "meidenUnter", "gernEigen", "meidenEigen", "gernGesinnung", "meidenGesinnung", "meidenWesen", "gernWesen", "gernWaffe", "meidenWaffe", "gernGeschlecht", "meidenGeschlecht", "optikGern", "optikMeiden"] as const;

/** Legt die Tabellen-Nachschärfung über die Regel eines Teams: Listen vereinigt, Gewichte/Faktoren/Look-Gewichte überschrieben, Ausschluss vereinigt. Reine Funktion. */
export function mischeRegel(basis: StoryRegel | undefined, zusatz: StoryRegel | undefined): StoryRegel {
  if (!zusatz) return basis ?? {};
  const aus: StoryRegel = { ...(basis ?? {}) };
  const rec = aus as Record<string, unknown>;
  for (const k of VEREINT) {
    const v = [...((basis as Record<string, string[] | undefined> | undefined)?.[k] ?? []), ...((zusatz as Record<string, string[] | undefined>)[k] ?? [])];
    if (v.length) rec[k] = [...new Set(v)];
  }
  if (zusatz.gewichte) aus.gewichte = { ...(basis?.gewichte ?? {}), ...zusatz.gewichte };
  if (zusatz.lookGewichte) aus.lookGewichte = { ...(basis?.lookGewichte ?? {}), ...zusatz.lookGewichte };
  if (zusatz.faktor) aus.faktor = { ...(basis?.faktor ?? {}), ...zusatz.faktor };
  if (zusatz.ausschluss) {
    const b = basis?.ausschluss ?? {};
    const z = zusatz.ausschluss;
    aus.ausschluss = {
      unter: [...new Set([...(b.unter ?? []), ...(z.unter ?? [])])],
      eigen: [...new Set([...(b.eigen ?? []), ...(z.eigen ?? [])])],
      rassen: [...new Set([...(b.rassen ?? []), ...(z.rassen ?? [])])],
      klassen: [...new Set([...(b.klassen ?? []), ...(z.klassen ?? [])])],
      gesinnung: [...new Set([...(b.gesinnung ?? []), ...(z.gesinnung ?? [])])],
    };
  }
  if (zusatz.deckelMin != null) aus.deckelMin = zusatz.deckelMin;
  if (zusatz.deckelMax != null) aus.deckelMax = zusatz.deckelMax;
  if (zusatz.grund) aus.grund = zusatz.grund;
  return aus;
}
