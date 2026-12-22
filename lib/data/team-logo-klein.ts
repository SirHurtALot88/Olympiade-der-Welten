/**
 * Kleine Fassung der Team-Wappen (22.12.): die Originale sind 1024 px gross (rund 280 KB), gezeigt werden sie meist
 * 20 bis 90 px gross. 256 px reichen bis 128 CSS-Pixel auf Bildschirmen mit doppelter Pixeldichte.
 * Erzeugt von `npm run team-logos:index`.
 */
export const TEAM_LOGO_KLEIN_ORDNER = "klein";
export const TEAM_LOGO_KLEIN_PX = 256;

export function kleinesTeamLogoDateiname(dateiname: string): string {
  return `${dateiname.replace(/\.[^.]+$/, "")}.webp`;
}
