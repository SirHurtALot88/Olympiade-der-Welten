import type { StarCount } from "@/lib/orders/rating";

/** Fuenf Sterne, die ersten `count` gefuellt. Ohne Wert (unvollstaendig oder Verlust) wird nichts gezeichnet. */
export function Stars({ count }: { count: StarCount | null }) {
  if (count === null) return null;
  return (
    <span className="bst-stars" role="img" aria-label={`${count} von 5 Sternen`}>
      {"★".repeat(count)}
      <span className="off">{"★".repeat(5 - count)}</span>
    </span>
  );
}
