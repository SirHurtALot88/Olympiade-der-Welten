/**
 * Deutsche Anzeigenamen der Slot-Rollen (Chris 21.12., `docs/design/einsatzliste-neu-21-12.md`). Die Namen in
 * `matchday-slot-roles.ts` und im Motor bleiben englisch (Kennungen), hier steht nur, was der Spieler liest.
 * EINE Quelle für Arena-Vorraum und Taktik, alle 20 Disziplinen (22.12.); kurz genug für die Platzkarten.
 */
const ROLLEN_DEUTSCH: Record<string, string> = {
  // TDM
  Vanguard: "Vorhut",
  Skirmisher: "Plänkler",
  Shotcaller: "Ansager",
  "Hold Line": "Linienhalter",
  "Rally Point": "Sammelpunkt",
  Breaker: "Brecher",
  // Mini DM
  Frontliner: "Frontkämpfer",
  Finisher: "Vollstrecker",
  "Trick Fighter": "Trickkämpfer",
  "Iron Guard": "Eiserne Wache",
  "Chaos Driver": "Chaostreiber",
  "Last Hit": "Letzter Schlag",
  // Battlefield
  Commander: "Kommandant",
  Spotter: "Späher",
  "Siege Core": "Rammbock",
  "Morale Anchor": "Moralanker",
  "Field Control": "Feldkontrolle",
  Disruptor: "Störer",
  // Gewichtheben
  "Power Opener": "Kraftstart",
  "Safe Lift": "Sicherheitshub",
  "Pressure Lift": "Risikohub",
  "Technical Lift": "Technikhub",
  "Grip Anchor": "Griffanker",
  "Final Attempt": "Letzter Versuch",
  // Climbing
  "Route Reader": "Routenleser",
  "Grip Specialist": "Griffkünstler",
  "Pace Climber": "Tempokletterer",
  "Endurance Wall": "Ausdauerwand",
  "Dynamic Move": "Sprungzug",
  "Summit Push": "Gipfelsturm",
  // Staffel
  "Start Runner": "Startläufer",
  "Tempo Link": "Tempohalter",
  "Baton Tech": "Wechselprofi",
  "Curve Runner": "Kurvenläufer",
  "Chase Runner": "Verfolger",
  Anchor: "Schlussläufer",
  // Zeitfahren
  Pacer: "Tempomacher",
  "Line Reader": "Linienleser",
  "Aero Drive": "Windbrecher",
  "Split Control": "Zeitwächter",
  "Risk Segment": "Risikofahrer",
  "Finish Kick": "Schlussspurt",
  // Spurt
  "Block Start": "Blockstart",
  Acceleration: "Antritt",
  "Top Speed": "Höchsttempo",
  "Lane Control": "Bahnkontrolle",
  "Drive Phase": "Druckphase",
  "Photo Finish": "Zielfoto",
  // Tennis
  Serve: "Aufschlag",
  Return: "Return",
  "Rally Control": "Ballwechsel",
  "Net Pressure": "Netzangriff",
  "Match IQ": "Spielwitz",
  "Tiebreak Clutch": "Tiebreak-Nerven",
  // Hockey
  "Power Forward": "Kraftstürmer",
  "Defensive Wall": "Abwehrriegel",
  Goaltender: "Torwart",
  Playmaker: "Spielmacher",
  "Transition Runner": "Umschalter",
  "Slot Finisher": "Torjäger",
  "Captain Line": "Antreiber",
  // Showcase
  "Stage Lead": "Hauptrolle",
  "Crowd Hook": "Publikumsmagnet",
  "Style Tech": "Detailkünstler",
  "Control Beat": "Taktgeber",
  "Big Moment": "Großer Moment",
  Finale: "Finale",
  // Schach
  "Opening Prep": "Eröffnung",
  "Pattern Read": "Mustererkenner",
  "Clock Pressure": "Zeitdruck",
  "Calculation Core": "Variantenrechner",
  "Endgame Anchor": "Endspiel-Anker",
  Gambit: "Gambit",
  // Takeshis Castle
  "Gate Crash": "Torbrecher",
  "Balance Run": "Balancelauf",
  "Trap Reader": "Fallenleser",
  "Iron Will": "Eisenwille",
  "Chaos Dodge": "Ausweichkünstler",
  "Final Wall": "Letzte Mauer",
  // Breaking: die übrigen Kennungen sind schon deutsch
  Unbroken: "Ungebrochen",
  // Wettessen
  Capacity: "Vielfraß",
  "Pace Control": "Krafteinteiler",
  "Iron Stomach": "Eisenmagen",
  "Table Focus": "Tischruhe",
  "Second Wind": "Zweite Luft",
  "Final Bite": "Letzter Bissen",
  // Basketball
  "Floor General": "Spielmacher",
  "Rim Pressure": "Korbstürmer",
  Perimeter: "Außenschütze",
  "Help Defense": "Aushelfer",
  "Clutch Shot": "Nervenwerfer",
  "Fast Break": "Schnellangriff",
  // Football
  "Line Power": "Linienblocker",
  "Route Burst": "Passfänger",
  Quarterback: "Quarterback",
  "Ball Hawk": "Balljäger",
  "Red Zone": "Rote Zone",
  "Kicker/Punter": "Kicker/Punter",
  // Eiskunstlauf
  "Edge Control": "Kantenkontrolle",
  "Jump Setup": "Sprungansatz",
  "Spin Grace": "Pirouettenkunst",
  "Program Flow": "Programmfluss",
  "Crowd Moment": "Publikumsmoment",
  "Final Pose": "Schlusspose",
  // Fechten
  Duelist: "Duellant",
  Aggressor: "Angreifer",
  Defender: "Verteidiger",
  Technician: "Techniker",
  "Counter Tempo": "Konterfechter",
  "Final Touch": "Schlusstreffer",
  // I-Spy
  Observer: "Beobachter",
  "Pattern Lock": "Kombinierer",
  "Social Read": "Menschenkenner",
  "Logic Chain": "Logikkette",
  "Quiet Move": "Leisetreter",
  Reveal: "Enthüller",
};

export function rollenName(label: string): string {
  return ROLLEN_DEUTSCH[label] ?? label;
}

/** Nur für den Test: welche Kennungen hier eingetragen sind. */
export function hatDeutschenRollenNamen(label: string): boolean {
  return label in ROLLEN_DEUTSCH;
}
