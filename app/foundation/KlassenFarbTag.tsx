import { getClassColorToken, getClassIconSrc } from "./classVisuals";

/**
 * Die Klasse eines Spielers in der Farbe seiner Formkarte. Dieselbe Quelle wie der Formkarten-Code
 * (`CLASS_COLOR_BY_NAME` in classVisuals, rot POW / grün SPE / blau MEN / gelb SOC, siehe `FARB_KURZ` in
 * lib/lineups/formkarten-wirkung.ts): welche Farbe die Karte hat, die ein Spieler bringt, hängt allein an der Klasse.
 */
/** Jede Klasse trägt die Farbe ihres Bereichs (Farbkonzept Abschnitt 6): nur die Tokens `--bereich-*`, keine eigenen Hex-Werte. */
function bereich(a: "pow" | "spe" | "men" | "soc") {
  return { farbe: `var(--bereich-${a})`, grund: `color-mix(in srgb, var(--bereich-${a}) 18%, transparent)` };
}

export const FARBE: Record<"red" | "green" | "blue" | "yellow", { achse: string; farbe: string; grund: string }> = {
  red: { achse: "POW", ...bereich("pow") },
  green: { achse: "SPE", ...bereich("spe") },
  blue: { achse: "MEN", ...bereich("men") },
  yellow: { achse: "SOC", ...bereich("soc") },
};

export function klassenKartenfarbe(className: string | null | undefined) {
  const token = getClassColorToken(className);
  return token ? { token, ...FARBE[token] } : null;
}

export default function KlassenFarbTag({ className, mitAchse = true }: { className: string | null | undefined; mitAchse?: boolean }) {
  if (!className) return null;
  const f = klassenKartenfarbe(className);
  if (!f) return <span data-testid="klasse-farbe">{className}</span>;
  // Klassen-Icon vor dem Namen (Chris 14.12.): gleiche Quelle wie ClassIcon, Größe folgt der Schrift, keine Platzvergrößerung der Zeile.
  const icon = getClassIconSrc(className);
  return (
    <span
      data-testid="klasse-farbe"
      data-kartenfarbe={f.achse}
      title={`${className}: Formkarte in ${f.achse}-Farbe`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.3em",
        padding: "0 0.5em",
        borderRadius: "0.35em",
        border: `1px solid ${f.farbe}`,
        background: f.grund,
        color: f.farbe,
        fontWeight: 700,
        lineHeight: 1.5,
        whiteSpace: "nowrap",
      }}
    >
      {icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" aria-hidden="true" width={16} height={16} loading="lazy" decoding="async" style={{ width: "1.15em", height: "1.15em", objectFit: "contain", flex: "none", margin: "-0.1em 0" }} />
      ) : null}
      {className}
      {mitAchse ? <b style={{ fontSize: "0.82em", opacity: 0.85, letterSpacing: ".06em" }}>{f.achse}</b> : null}
    </span>
  );
}
