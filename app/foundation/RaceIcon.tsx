"use client";

const RACE_ICON_BY_KEY: Record<string, string> = {
  alien: "/race-icons/Alien.svg",
  animal: "/race-icons/Animal.svg",
  aqua: "/race-icons/Aqua.svg",
  construct: "/race-icons/Construct.svg",
  demon: "/race-icons/Demon.svg",
  divine: "/race-icons/Divine.svg",
  dragon: "/race-icons/Dragon.svg",
  dwarf: "/race-icons/Dwarf.svg",
  elf: "/race-icons/Elf.svg",
  gnom: "/race-icons/Gnom.svg",
  gnome: "/race-icons/Gnom.svg",
  goblin: "/race-icons/Goblin.svg",
  human: "/race-icons/Human.svg",
  lizard: "/race-icons/Lizard.svg",
  mutant: "/race-icons/Mutant.svg",
  orc: "/race-icons/Orc.svg",
  plant: "/race-icons/Plant.svg",
  tauren: "/race-icons/Tauren.svg",
  voidborn: "/race-icons/Voidborn.svg",
};

function normalizeRaceKey(race: string | null | undefined) {
  return (race ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

export function getRaceIconSrc(race: string | null | undefined) {
  const key = normalizeRaceKey(race);
  return key ? RACE_ICON_BY_KEY[key] ?? null : null;
}

type RaceIconProps = {
  race: string | null | undefined;
  showLabel?: boolean;
  className?: string;
  iconClassName?: string;
};

export default function RaceIcon({ race, showLabel = true, className = "", iconClassName = "" }: RaceIconProps) {
  const label = race?.trim() || "—";
  const src = getRaceIconSrc(race);
  const raceKey = normalizeRaceKey(race) || "unknown";

  return (
    <span className={`race-icon-chip race-icon-${raceKey}${showLabel ? " has-label" : ""}${className ? ` ${className}` : ""}`} title={label}>
      {src ? (
        <img
          className={`race-icon${iconClassName ? ` ${iconClassName}` : ""}`}
          src={src}
          alt={label}
          width={32}
          height={32}
          loading="eager"
          decoding="async"
          fetchPriority="low"
        />
      ) : null}
      {showLabel ? <span className="race-icon-label">{label}</span> : null}
    </span>
  );
}

/** Kleines Rassen-Icon vor dem Rassennamen (Icons-Stufe, Chris 14.12.); Maße inline, siehe `DisziplinIkon`. */
export function RasseIkon({ race, size = "1.15em" }: { race: string | null | undefined; size?: string }) {
  const src = getRaceIconSrc(race);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={16}
      height={16}
      loading="lazy"
      decoding="async"
      className="rasse-ikon"
      style={{ display: "inline-block", position: "static", width: size, height: size, objectFit: "contain", flex: "none", verticalAlign: "-0.2em", marginRight: "0.3em" }}
    />
  );
}
