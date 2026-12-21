/**
 * Adresse des Logos eines Auslandsklubs (PixelLab, 400x400, freigestellt, ohne Schrift).
 * Die Dateien liegen unter public/sprites/ausland-logos/<klubId>.png, Herkunft in quellen.json daneben.
 */
export function auslandLogoUrl(klubId: string): string {
  return `/sprites/ausland-logos/${encodeURIComponent(klubId)}.png`;
}
