"use client";

/** Die Wochenzellen des Kalenders in Blöcken: in der Kalendertafel klickbar, in der Einblendung „Die Saison läuft“ nur zum Sehen. */
import { Bild, punkteText } from "@/app/foundation/start-kalender/teile";
import type { KalenderBlock, KalenderZelle } from "@/lib/foundation/start-kalender/modell";

const BLOCK_REIHE: KalenderBlock[] = ["preseason", "hinrunde", "winter", "rueckrunde", "postseason"];
const PAUSEN_ZEICHEN: Record<string, string> = { preseason: "✎", winter: "❄", postseason: "★" };

function blockTitel(block: KalenderBlock, zellen: KalenderZelle[]): string {
  if (block === "preseason") return "Preseason";
  if (block === "winter") return "Winterpause";
  if (block === "postseason") return "Postseason";
  return `Spieltag ${zellen[0]?.spieltag} bis ${zellen.at(-1)?.spieltag}`;
}

export function KalenderWochen(props: { zellen: KalenderZelle[]; wahlNr?: number; offeneKarten?: number; onWahl?: (nr: number) => void }) {
  return (
    <div className="skal-wochen">
      {BLOCK_REIHE.map((block) => {
        const zellen = props.zellen.filter((z) => z.block === block);
        if (zellen.length === 0) return null;
        return (
          <div key={block} className={`skal-block is-${block}`} style={{ flexGrow: zellen.length }}>
            <span className="skal-blocktitel">{blockTitel(block, zellen)}</span>
            <div>
              {zellen.map((z) => (
                <button
                  type="button"
                  key={z.nr}
                  className={`skal-woche is-${z.stand}${z.nr === props.wahlNr ? " is-wahl" : ""}${z.derby ? " is-derby" : ""}`}
                  aria-label={`${z.titel}${z.auskunft.length ? `: ${z.auskunft.join(", ")}` : ""}`}
                  aria-pressed={z.nr === props.wahlNr}
                  title={z.auskunft.join(" · ")}
                  tabIndex={props.onWahl ? 0 : -1}
                  onClick={() => props.onWahl?.(z.nr)}
                >
                  {z.hinweis || (z.stand === "jetzt" && (props.offeneKarten ?? 0) > 0) ? <i aria-hidden="true">!</i> : null}
                  {z.spieltag != null ? (
                    <>
                      {z.gegner ? <Bild src={z.gegner.logoUrl} kuerzel={z.gegner.logoInitials} className="skal-zlogo" /> : <span className="skal-zlogo skal-leer" />}
                      <b>{z.spieltag}</b>
                      <em className={z.punkte != null && z.punkte >= 4 ? "is-gut" : ""}>
                        {z.punkte != null ? `+${punkteText(z.punkte)}` : z.stand === "jetzt" ? "jetzt" : z.derby ? (z.derbyWort ?? "Derby") : " "}
                      </em>
                    </>
                  ) : (
                    <span className="skal-zeichen" aria-hidden="true">
                      {PAUSEN_ZEICHEN[z.block]}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
