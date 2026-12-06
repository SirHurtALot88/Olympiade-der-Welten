// Disziplin-Stammdaten (reine Daten). Eigenes Modul, damit Client-Code sie ohne dataAdapter
// (und damit ohne Spielerlisten-JSON) laden kann.
import type { Discipline } from "@/lib/data/olyDataTypes";

export const foundationSeedDisciplines: Discipline[] = [
  { id: "tennis", name: "Tennis", category: "mental", weight: 1.02, originalOrder: 13, displayOrder: 16, playerCount: 3, mutator1: null, mutator2: null },
  { id: "mini-dm", name: "Mini DM", category: "power", weight: 1.08, originalOrder: 2, displayOrder: 1, playerCount: 2, mutator1: null, mutator2: null },
  { id: "showcase", name: "Showcase", category: "social", weight: 0.95, originalOrder: 20, displayOrder: 9, playerCount: 5, mutator1: null, mutator2: null },
  { id: "time-trial", name: "Time Trial", category: "speed", weight: 1.06, originalOrder: 7, displayOrder: 6, playerCount: 4, mutator1: null, mutator2: null },
  { id: "spurt", name: "Spurt", category: "speed", weight: 1.08, originalOrder: 8, displayOrder: 20, playerCount: 2, mutator1: null, mutator2: null },
  { id: "basketball", name: "Basketball", category: "social", weight: 1.01, originalOrder: 16, displayOrder: 5, playerCount: 6, mutator1: null, mutator2: null },
  { id: "tdm", name: "TDM", category: "power", weight: 1.04, originalOrder: 1, displayOrder: 17, playerCount: 3, mutator1: null, mutator2: null },
  { id: "battlefield", name: "Battlefield", category: "social", weight: 1.03, originalOrder: 18, displayOrder: 15, playerCount: 2, mutator1: null, mutator2: null },
  { id: "staffel", name: "Staffel", category: "speed", weight: 1.12, originalOrder: 6, displayOrder: 14, playerCount: 3, mutator1: null, mutator2: null },
  { id: "football", name: "Football", category: "social", weight: 1.08, originalOrder: 17, displayOrder: 19, playerCount: 4, mutator1: null, mutator2: null },
  { id: "wettessen", name: "Wettessen", category: "mental", weight: 0.96, originalOrder: 15, displayOrder: 13, playerCount: 5, mutator1: null, mutator2: null },
  { id: "gewichtheben", name: "Gewichtheben", category: "power", weight: 1.14, originalOrder: 3, displayOrder: 7, playerCount: 6, mutator1: null, mutator2: null },
  { id: "speed-schach", name: "Schach", category: "mental", weight: 1.1, originalOrder: 11, displayOrder: 3, playerCount: 2, mutator1: null, mutator2: null },
  { id: "takeshis-castle", name: "Takeshi", category: "mental", weight: 1.07, originalOrder: 12, displayOrder: 11, playerCount: 4, mutator1: null, mutator2: null },
  { id: "hockey", name: "Hockey", category: "power", weight: 1.05, originalOrder: 4, displayOrder: 10, playerCount: 5, mutator1: null, mutator2: null },
  { id: "eiskunstlauf", name: "Eiskunst", category: "social", weight: 1.04, originalOrder: 19, displayOrder: 8, playerCount: 3, mutator1: null, mutator2: null },
  { id: "climbing", name: "Climbing", category: "speed", weight: 1.09, originalOrder: 9, displayOrder: 18, playerCount: 6, mutator1: null, mutator2: null },
  { id: "fechten", name: "Fechten", category: "speed", weight: 1.08, originalOrder: 10, displayOrder: 2, playerCount: 5, mutator1: null, mutator2: null },
  { id: "i-spy", name: "I Spy", category: "mental", weight: 1.01, originalOrder: 14, displayOrder: 4, playerCount: 6, mutator1: null, mutator2: null },
  { id: "breaking", name: "Breaking", category: "power", weight: 1.0, originalOrder: 5, displayOrder: 12, playerCount: 4, mutator1: null, mutator2: null },
];
