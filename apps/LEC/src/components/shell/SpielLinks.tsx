import Link from "next/link";
import { SPIELE, SPIEL_NAMEN, type Spiel } from "@/lib/parsing/cardFilter";

/** Spielfilter als Links für Server-Seiten (Chris, 29.12.2026): Standard alle Spiele; `basis` sind die übrigen Parameter der Seite. */
export function SpielLinks({ pfad, spiel, basis = {} }: { pfad: string; spiel: Spiel | null; basis?: Record<string, string> }) {
  const href = (s: Spiel | null) => {
    const q = new URLSearchParams({ ...basis, ...(s ? { spiel: s } : {}) }).toString();
    return q ? `${pfad}?${q}` : pfad;
  };
  return (
    <nav className="seg" aria-label="Spiel">
      <Link prefetch={false} className={spiel === null ? "on" : undefined} href={href(null)}>Alle Spiele</Link>
      {SPIELE.map((s) => (
        <Link key={s} prefetch={false} className={spiel === s ? "on" : undefined} href={href(s)}>{SPIEL_NAMEN[s]}</Link>
      ))}
    </nav>
  );
}
