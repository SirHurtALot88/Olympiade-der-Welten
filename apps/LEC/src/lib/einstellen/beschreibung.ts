/**
 * Fester Artikeltext für neue Angebote (Chris 27.12.2026, Wortlaut von ihm; die zwei Tippfehler hat er am 27.12. korrigieren lassen). Gilt für alle Entwürfe, die keinen eigenen
 * Text haben; er hängt nicht von einem einzelnen bestehenden Angebot ab.
 */
const ABSAETZE: { text: string; fett?: boolean }[] = [
  { text: "Sie bieten hier auf die oben abgebildete(n) YU GI OH! Karte(n)." },
  { text: "Der Zustand der Karte ist dem Bild und dem Titel zu entnehmen. In der Regel ist der Zustand Boosterfrisch - neu." },
  { text: "Die Karten werden immer knicksicher in Hülle und in einem gepolsterten Umschlag verschickt." },
  { text: "Near Mint (NM):", fett: true },
  { text: "Die Karten wurden aus dem Booster direkt in Sleeves gepackt." },
  { text: "Excellent (EX):", fett: true },
  { text: "Die Karten sind in einem sehr guten Zustand, können jedoch minimale Abnutzungsspuren aufweisen, bspw. wenige weiße Stellen an den Kartenrändern und/oder leichte Kratzer." },
  { text: "Light Played / Played (LP/PL):", fett: true },
  { text: "Die Karten sind in einem (leicht) bespielten Zustand und weisen sichtbare Nutzungsspuren auf. Dies sind bspw. abgenutzte Kartenränder und/oder Ecken, Kratzer und/oder Knicke." },
  { text: "*Für Bestellungen außerhalb Deutschlands: Kombiversand ist möglich, d.h. keine doppelten Versandkosten beim Kauf mehrerer Artikel." },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const STANDARD_BESCHREIBUNG_HTML = `<font face="Arial">${ABSAETZE.map((a) => `<p>${a.fett ? `<b>${esc(a.text)}</b>` : esc(a.text)}</p>`).join("")}</font>`;
