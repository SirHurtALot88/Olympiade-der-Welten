"use client";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import type { WertAnzeige } from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { MedailleZeichen } from "../start/Zeichen";
import { de } from "./hover";

export const nix = <span className="spd-nix">–</span>;

export const DisziplinName = ({ id, name }: { id: string; name: string }) => (
  <>
    <DisziplinIkon disciplineId={id} label={name} size="1.2em" />
    <span className="spd-dname">{name}</span>
  </>
);

/**
 * Wert als Kästchen nach dem Farbkonzept (Skala absolut: alle Spieler im Spiel). Verdeckt: gestrichelt, gefärbt nach der Untergrenze
 * (Bereich) bzw. der Mitte der Spanne; der wahre Wert kommt nie vor.
 */
export function WertZelle({ wert, feld, text }: { wert: WertAnzeige; feld: number[] | undefined; text?: string }) {
  if (wert.von == null) return <span className="spd-nix">{wert.text === "–" ? "–" : wert.text}</span>;
  const nebel = wert.art === "nebel";
  const farbWert = nebel && wert.bis != null && wert.bis - wert.von > 9 ? wert.von : (wert.von + (wert.bis ?? wert.von)) / 2;
  return (
    <WertKaestchen
      wert={nebel ? farbWert : wert.von}
      skala="absolut"
      {...(nebel ? { grenzen: feld ? stufe7GrenzenAusFeld(feld) : null } : { feld })}
      nebel={nebel}
      ohneHover
      text={text ?? wert.text}
    />
  );
}

/** Rang als Kästchen: „weniger ist besser“ gegen die Plätze 1 bis `von`. */
export function RangZelle({ rang, von, text }: { rang: number | null | undefined; von: number | null | undefined; text?: string }) {
  if (rang == null) return nix;
  const feld = von != null && von > 0 ? Array.from({ length: von }, (_, i) => i + 1) : undefined;
  return <WertKaestchen wert={rang} skala="absolut" feld={feld} wenigerIstBesser ohneHover text={text ?? String(rang)} />;
}

export function Delta({ x, n = 1 }: { x: number | null | undefined; n?: number }) {
  if (x == null || !Number.isFinite(x)) return nix;
  const art = x > 0.04 ? "auf" : x < -0.04 ? "ab" : "null";
  return <span className={`spd-dl spd-${art}`}>{art === "auf" ? `▲ +${de(x, n)}` : art === "ab" ? `▼ −${de(-x, n)}` : `± ${de(0, n)}`}</span>;
}

/** Medaillen der Laufbahn: Gold, Silber, Bronze bzw. „Platz 2 oder 3“ aus älteren Saisons. */
export function Medaillen({ gold, silber, bronze, podium }: { gold: number | null; silber: number | null; bronze: number | null; podium: number | null }) {
  const teile: Array<["gold" | "silber" | "bronze" | "podium", number]> =
    silber != null || bronze != null
      ? [["gold", gold ?? 0], ["silber", silber ?? 0], ["bronze", bronze ?? 0]]
      : [["gold", gold ?? 0], ["podium", podium ?? 0]];
  if (gold == null || teile.every(([, n]) => n === 0)) return nix;
  return (
    <span className="spd-mz">
      {teile.map(([art, n]) => (
        <span key={art} className={n ? undefined : "is-leer"}>
          <MedailleZeichen stufe={art} />
          {n}
        </span>
      ))}
    </span>
  );
}
