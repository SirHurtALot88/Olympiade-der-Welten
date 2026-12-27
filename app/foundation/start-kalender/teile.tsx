"use client";

/** Kleine Bausteine, die Seite und Kalenderwochen gemeinsam nutzen. */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";

export function Bild({ src, kuerzel, className }: { src: string | null; kuerzel: string; className: string }) {
  const leer = (
    <span aria-hidden="true" className={`${className} skal-leer`}>
      {kuerzel}
    </span>
  );
  return src ? <OptimizedMediaImage src={src} alt="" className={className} loading="eager" fallback={leer} /> : leer;
}

export const punkteText = (wert: number) => wert.toLocaleString("de-DE", { maximumFractionDigits: 1 });
