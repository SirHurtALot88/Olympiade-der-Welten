"use client";

const DISCIPLINE_ICON_BY_KEY: Record<string, string> = {
  basketball: "/discipline-icons/Basketball.png",
  battlefield: "/discipline-icons/Battlefield.png",
  breaking: "/discipline-icons/Breaking Point.png",
  breakingpoint: "/discipline-icons/Breaking Point.png",
  climbing: "/discipline-icons/Climbing.png",
  eiskunst: "/discipline-icons/Eiskunst.png",
  eiskunstlauf: "/discipline-icons/Eiskunst.png",
  fechten: "/discipline-icons/Fechten.png",
  football: "/discipline-icons/Football.png",
  gewichtheben: "/discipline-icons/Gewichtheben.png",
  hockey: "/discipline-icons/Hockey.png",
  ispy: "/discipline-icons/I Spy.png",
  men: "/discipline-icons/MEN.png",
  minidm: "/discipline-icons/MiniDM.png",
  pow: "/discipline-icons/POW.png",
  schach: "/discipline-icons/Schach.png",
  speedschach: "/discipline-icons/Schach.png",
  showcase: "/discipline-icons/Showcase.png",
  soc: "/discipline-icons/SOC.png",
  spe: "/discipline-icons/SPE.png",
  spurt: "/discipline-icons/Spurt.png",
  staffel: "/discipline-icons/Staffel.png",
  tdm: "/discipline-icons/TDM.png",
  takeshi: "/discipline-icons/Takeshi.png",
  takeshiscastle: "/discipline-icons/Takeshi.png",
  tennis: "/discipline-icons/Tennis.png",
  timetrial: "/discipline-icons/Time Trial.png",
  wettessen: "/discipline-icons/Wettessen.png",
};

function normalizeDisciplineKey(value: string | null | undefined) {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

export function getDisciplineIconSrc(
  disciplineId: string | null | undefined,
  disciplineLabel?: string | null | undefined,
) {
  const candidates = [disciplineId, disciplineLabel];
  for (const candidate of candidates) {
    const key = normalizeDisciplineKey(candidate);
    if (key && DISCIPLINE_ICON_BY_KEY[key]) {
      return DISCIPLINE_ICON_BY_KEY[key]!;
    }
  }
  return null;
}

type DisciplineIconProps = {
  disciplineId?: string | null | undefined;
  label: string | null | undefined;
  showLabel?: boolean;
  className?: string;
  iconClassName?: string;
};

export default function DisciplineIcon({
  disciplineId,
  label,
  showLabel = true,
  className = "",
  iconClassName = "",
}: DisciplineIconProps) {
  const resolvedLabel = label?.trim() || "—";
  const src = getDisciplineIconSrc(disciplineId, label);
  const fallbackLabel = resolvedLabel.slice(0, 2).toUpperCase();

  return (
    <span
      className={`discipline-icon-chip${showLabel ? " has-label" : ""}${className ? ` ${className}` : ""}`}
      title={resolvedLabel}
      // Without a visible label the chip's only cue is `title` (not reliably announced),
      // so expose the discipline name to assistive tech directly.
      role={showLabel ? undefined : "img"}
      aria-label={showLabel ? undefined : resolvedLabel}
    >
      {src ? (
        <img
          className={`discipline-icon${iconClassName ? ` ${iconClassName}` : ""}`}
          src={src}
          alt={showLabel ? resolvedLabel : ""}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
        />
      ) : (
        <span className={`discipline-icon discipline-icon-fallback${iconClassName ? ` ${iconClassName}` : ""}`} aria-hidden="true">
          {fallbackLabel}
        </span>
      )}
      {showLabel ? <span className="discipline-icon-label">{resolvedLabel}</span> : null}
    </span>
  );
}

/**
 * Kleines Disziplin-Icon vor einem Namen oder Kürzel (Icons-Stufe, Chris 14.12.): Größe folgt der Schrift, Maße inline,
 * damit weder `.xyz img{display:block}` noch `position:absolute` einzelner Seiten (Home, Spieler) dazwischenfunken.
 * Ohne Icon-Datei bleibt nichts stehen (der Text daneben trägt die Bedeutung).
 */
export function DisziplinIkon({
  disciplineId,
  label,
  size = "1.15em",
  rand = "0.3em",
}: {
  disciplineId?: string | null | undefined;
  label?: string | null | undefined;
  size?: string;
  /** Abstand nach rechts; „0“ für Icon über dem Text. */
  rand?: string;
}) {
  const src = getDisciplineIconSrc(disciplineId, label);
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
      className="disz-ikon"
      style={{ display: "inline-block", position: "static", width: size, height: size, objectFit: "contain", flex: "none", verticalAlign: "-0.2em", marginRight: rand, boxSizing: "border-box", padding: "0.07em", borderRadius: "0.3em", background: "rgba(255,255,255,0.13)" }}
    />
  );
}
