"use client";

import { useState, type CSSProperties } from "react";

import { getGrossePortraetUrl } from "@/lib/data/mediaAssets";

/**
 * DAS große Spielerporträt im Profil (Chris, 19.12.: "hier sind noch nicht die hochauflösenden Bilder hinterlegt").
 * Es gibt genau diesen Baustein für jede Stelle, an der ein Porträt größer als eine Kachel gezeigt wird:
 * zuerst die 1024er-Fassung (`public/portraits-1024/<name>.webp`), fehlt sie, das 400er aus `portraitUrl`,
 * fehlt auch das, ein ruhiger Kürzel-Kasten statt einer leeren Fläche (Klasse `ersatzKlasse`).
 * Rohes `<img src={data.portraitUrl}>` für große Porträts ist verboten (Wächter `tests/bild-baustein-waechter.test.ts`).
 */
export default function GrossesPortraet({
  url,
  name,
  className,
  ersatzKlasse,
  style,
  testId,
}: {
  url: string | null | undefined;
  name: string;
  className?: string;
  /** Klasse des Kürzel-Kastens, wenn weder 1024er noch 400er laden (Standard: `className`). */
  ersatzKlasse?: string;
  style?: CSSProperties;
  testId?: string;
}) {
  const gross = getGrossePortraetUrl(url);
  // 0 = 1024er, 1 = 400er, 2 = nichts ladbar. Ohne 1024er-Fassung (z. B. fremde Adresse) geht es mit dem Original los.
  const [stufe, setStufe] = useState<0 | 1 | 2>(gross ? 0 : 1);
  const quelle = stufe === 0 ? gross : stufe === 1 ? url : null;
  if (!quelle) {
    return (
      <span className={ersatzKlasse ?? className} style={style} data-testid={testId} role="img" aria-label={name}>
        {name.trim().slice(0, 1).toUpperCase() || "?"}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      style={style}
      src={quelle}
      alt={name}
      data-testid={testId}
      onError={() => setStufe((alt) => (alt === 0 ? 1 : 2))}
    />
  );
}
