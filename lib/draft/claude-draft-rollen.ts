/**
 * ROLLENTEXTE der Teams fuer die Claude-Wahl (Chris 18.12., beschrieben im Vergleichs-Thread; Koordinator: „je Team einen kurzen Rollentext
 * als eigenen Absatz im Auftrag an Claude, gilt spaeter auch fuer Kaufen/Verkaufen“).
 *
 * Die Texte sind Chris' Worte, knapp gefasst. Sie stehen im Auftrag als eigener Absatz „Rolle des Teams“ und ergaenzen die Daten des
 * Strategieprofils (Story, Vorlieben, Team-Fit-Matrix), ersetzen sie nicht. Weitere Teams: einfach eintragen (Schluessel = `teamId`).
 * Eine Wahrheit fuer Draft, spaeter Kaufen und Verkaufen: nur hier pflegen.
 */
export const TEAM_ROLLEN: Readonly<Record<string, string>> = {
  "B-P":
    "Black Panthers (neutral gut bis rechtschaffen neutral, Spec Ops und Agenten, Gegenspieler der Nunchuck Ninjas, die mit dreckigeren Tricks arbeiten): " +
    "Das Team bleibt bewusst am unteren Ende der Kadergröße, also lieber wenige Spieler, dafür starke. Jeder soll ein Spezialist in seinem Bereich sein: " +
    "such Leute aus verschiedenen Bereichen oder mit besonders hoher Eignung in einzelnen Disziplinen, keine Allrounder-Masse.",
  "A-A":
    "Armageddon Aftermath (Endzeit-Team, wie eine Zombie-Apokalypse; gefährlich ist nicht der Zombie, sondern der Umgang mit anderen Menschen): " +
    "Das Team isoliert sich, traut niemandem und mag nur die eigenen Leute. Es traut Robotern eher, weil sie nach einem geschriebenen Code arbeiten, " +
    "Menschen dagegen unberechenbar sind. Bevorzuge Roboter (Constructs) und verschlossene, einzelgängerische Spieler; meide gesellige, unberechenbare Typen.",
  "T-T":
    "Terrible Teachers (Training ist das Thema): Achte auf Eigenschaften, die sich positiv aufs Training auswirken (z. B. fleißig, diszipliniert, lernbereit). " +
    "Das Team stellt eine Horde schwächerer, günstiger Spieler mit sehr guten Trainingswerten ein, die über mehrere Jahre ausgebildet werden. " +
    "Dazu ein Lehrer (ein Star oder Superstar) und ein Stellvertreter (Core-Player oder Star), beide am oberen Ende; der Rest bleibt günstig.",
  "D-P":
    "Death Peaches (Dark-Fantasy, fast nur Frauen, böse bis chaotische Gesinnung): Das sind keine braven Mädchen, sondern Bad Bitches: verführerisch, elegant, manipulativ und gefährlich. " +
    "Das Team gewinnt durch Charme, Gift und Intrigen, nicht durch Fürsorge. Bevorzuge Sukkubi, Dämoninnen, Vampirinnen, Assassinen, Hexen und Trickserinnen mit böser oder chaotischer Gesinnung " +
    "und Eigenschaften wie sexy, manipulativ, hinterlistig, kaltblütig, rachsüchtig, skandalös oder Diva. Meide Heilerinnen, Mönche, Priesterinnen, Engel, Ritter und Wächter, " +
    "fürsorgliche, faire, selbstlose oder ängstliche Typen und gute Gesinnungen: Sie sind für dieses Team Fehlgriffe, auch wenn sie stark sind. " +
    "Nur bei klarem Stärkevorteil darf ein solcher Spieler durchrutschen, nie als Kern des Kaders.",
  "P-S":
    "Project Suicide (angeschlagen, melancholisch, Außenseiter, gibt nie auf): Das Team besteht aus verbissenen, vernarbten Einzelgängern, die nichts mehr zu verlieren haben und gerade deshalb nie aufgeben. " +
    "Bevorzuge düstere, zähe Typen (besessen, paranoid, furchtlos, diszipliniert, kaltblütig; Isolierte, Untote, Wraiths, Zerstörer, Henker) mit chaotischer oder böser Gesinnung. " +
    "Meide Strahlemänner und Glanzfiguren: Adel, Könige und Lords, Götter, Botschafter, Ritter, Kleriker, Heiler, rechtschaffen gute Gesinnung, Publikumslieblinge, entspannte, gesunde oder eitle Typen " +
    "und Aufgeber (ängstlich, zaghaft, faul). Ein starker Spieler, der nicht in dieses Bild passt, ist ein Fehlgriff.",
};

export function rollenText(teamId: string): string | null {
  return TEAM_ROLLEN[teamId] ?? null;
}
