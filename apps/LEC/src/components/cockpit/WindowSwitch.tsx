import type { SaleWindowKey } from "@/lib/parsing/date";
import { WINDOW_OPTIONS } from "@/lib/cockpit/viewModel";
import { SPIELE, SPIEL_NAMEN, type Spiel } from "@/lib/parsing/cardFilter";

/** Fenster- und Spiel-Umschalter als Links -- die Seite rendert serverseitig, kein Client-State. */
export function WindowSwitch({ current, spiel = null }: { current: SaleWindowKey; spiel?: Spiel | null }) {
  const sp = (s: Spiel | null) => (s ? `&spiel=${s}` : "");
  return (
    <>
      <nav className="ck-seg" aria-label="Spiel">
        <a href={`/cockpit?fenster=${current}`} aria-current={spiel === null ? "true" : undefined}>
          Alle Spiele
        </a>
        {SPIELE.map((s) => (
          <a key={s} href={`/cockpit?fenster=${current}${sp(s)}`} aria-current={s === spiel ? "true" : undefined}>
            {SPIEL_NAMEN[s]}
          </a>
        ))}
      </nav>
      <nav className="ck-seg" aria-label="Zeitfenster">
        {WINDOW_OPTIONS.map((o) => (
          <a key={o.key} href={`/cockpit?fenster=${o.key}${sp(spiel)}`} aria-current={o.key === current ? "true" : undefined}>
            {o.label}
          </a>
        ))}
      </nav>
    </>
  );
}
