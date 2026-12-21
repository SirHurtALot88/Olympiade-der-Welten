import { ACHSEN_FARBE_HEX } from "@/lib/market/disziplin-reihenfolge";
import { LEIDEN_ICONS, type LeidenId } from "@/lib/leiden/leiden-icons";
import { leidenDef, leidenHoverText, type LeidenStufe } from "@/lib/leiden/leiden-anzeige";

/**
 * Symbol eines Langzeit-Leidens, überall einsetzbar (Spielerprofil, Kader, Einsatzliste, Markt …).
 * Farbe nach Bereich (POW/SPE/MEN/SOC), Größe folgt `1em` bzw. `groesse` in px (lesbar ab 16 px).
 * Der Hover (`title`) erklärt das Leiden; Stufe ist optional und steht dann im Hover.
 */
export function LeidenIcon({
  id,
  stufe,
  groesse,
  hover = true,
  className,
}: {
  id: LeidenId;
  stufe?: LeidenStufe;
  /** Kantenlänge in px; ohne Angabe 1em. */
  groesse?: number;
  /** false: kein eigener Hover (z. B. wenn der Aufrufer einen Sammel-Hover setzt). */
  hover?: boolean;
  className?: string;
}) {
  const def = leidenDef(id);
  const text = leidenHoverText(id, stufe);
  const kante = groesse ? `${groesse}px` : "1em";
  return (
    <span
      className={`leiden-icon${className ? ` ${className}` : ""}`}
      data-leiden={id}
      data-testid={`leiden-icon-${id}`}
      title={hover ? text : undefined}
      role="img"
      aria-label={hover ? text : def.name}
      style={{ display: "inline-flex", flex: "none", verticalAlign: "-0.14em", color: ACHSEN_FARBE_HEX[def.bereich] }}
    >
      <svg width={kante} height={kante} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {LEIDEN_ICONS[id].map((t, i) =>
          t.t === "pfad" ? <path key={i} d={t.d} /> : <circle key={i} cx={t.cx} cy={t.cy} r={t.r} strokeDasharray={t.strich} />,
        )}
      </svg>
    </span>
  );
}
