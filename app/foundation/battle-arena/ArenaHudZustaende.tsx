import { KAMPF_ZUSTAND_MAX, kampfZustandTitel, type HudKampfZustand } from "@/lib/foundation/battle-arena/arena-hud-kampf";

/** Zustands-Icons im Charakterfeld: dunkle Scheibe, ablaufender Rand, Symbol aus `/ui/zustand/` (dieselben Bilder wie über der Figur). */
const UMFANG = 2 * Math.PI * 14.5;

export function ZustandIcon({ z }: { z: HudKampfZustand }) {
  return (
    <svg className="zic" viewBox="0 0 32 32" role="img" aria-label={z.name} data-zustand={z.art}>
      <title>{kampfZustandTitel(z)}</title>
      <circle cx="16" cy="16" r="15.5" fill="#0b101b" />
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="#2a3346" strokeWidth="3" />
      <circle cx="16" cy="16" r="14.5" fill="none" stroke={z.farbe} strokeWidth="3" strokeDasharray={`${UMFANG * (z.anteil ?? 1)} ${UMFANG}`} transform="rotate(-90 16 16)" />
      <image href={`/ui/zustand/${z.art}.svg`} x="5" y="5" width="22" height="22" />
    </svg>
  );
}

export function ZustandReihe({ zustaende }: { zustaende: HudKampfZustand[] | undefined }) {
  if (!zustaende?.length) return null;
  const mehr = zustaende.slice(KAMPF_ZUSTAND_MAX);
  return (
    <span className="zic-reihe" data-testid="arena-kampf-zustaende">
      {zustaende.slice(0, KAMPF_ZUSTAND_MAX).map((z) => (
        <ZustandIcon key={z.art} z={z} />
      ))}
      {mehr.length ? (
        <span className="zic-mehr" title={mehr.map(kampfZustandTitel).join("\n")}>
          +{mehr.length}
        </span>
      ) : null}
    </span>
  );
}
