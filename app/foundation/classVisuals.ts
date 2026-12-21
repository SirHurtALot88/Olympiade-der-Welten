const CLASS_COLOR_BY_NAME: Record<string, "red" | "green" | "blue" | "yellow"> = {
  Berserker: "red",
  Warlord: "red",
  Tank: "red",
  Sprinter: "green",
  Rogue: "green",
  Charger: "green",
  Mage: "blue",
  Overseer: "blue",
  Templar: "blue",
  Bard: "yellow",
  Hero: "yellow",
  Badass: "yellow",
  Tactician: "yellow",
};

/**
 * Legende zu `CLASS_COLOR_BY_NAME`: welche Klassen den jeweiligen Farbstreifen am linken
 * Kartenrand tragen. Wird aus der Zuordnung oben abgeleitet, damit die Legende nie von den
 * Rahmen abweichen kann (`PortraitFrameLegend`).
 */
export const CLASS_COLOR_LEGEND: ReadonlyArray<{ token: "red" | "green" | "blue" | "yellow"; classes: string[] }> = (
  ["red", "green", "blue", "yellow"] as const
).map((token) => ({
  token,
  classes: Object.entries(CLASS_COLOR_BY_NAME)
    .filter(([, value]) => value === token)
    .map(([name]) => name),
}));

const CLASS_ICON_BY_KEY: Record<string, string> = {
  badass: "/class-icons/Badass.svg",
  bard: "/class-icons/Bard.svg",
  berserker: "/class-icons/Berserker.svg",
  charger: "/class-icons/Charger.svg",
  hero: "/class-icons/Hero.svg",
  mage: "/class-icons/Mage.svg",
  overseer: "/class-icons/Overseer.svg",
  rogue: "/class-icons/Rogue.svg",
  sprinter: "/class-icons/Sprinter.svg",
  tactician: "/class-icons/Tactician.svg",
  tank: "/class-icons/Tank.svg",
  templar: "/class-icons/Templar.svg",
  warlord: "/class-icons/Warlord.svg",
};

function normalizeClassKey(className: string | null | undefined) {
  return (className ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

export function getClassColorToken(className: string | null | undefined) {
  return className ? CLASS_COLOR_BY_NAME[className] ?? null : null;
}

export function getClassColorClassName(className: string | null | undefined, prefix = "class-color") {
  const token = getClassColorToken(className);
  return token ? `${prefix} ${prefix}-${token}` : `${prefix} ${prefix}-unknown`;
}

export function getClassIconSrc(className: string | null | undefined) {
  const key = normalizeClassKey(className);
  return key ? CLASS_ICON_BY_KEY[key] ?? null : null;
}
