/** FAMILIE (2.1.): ein Zeichen fuer Ehe und Verwandtschaft (Haus mit Herz), in der Schriftfarbe der Umgebung. */
import "./familie-zeichen.css";

export function FamilieZeichen() {
  return (
    <svg className="familie-zeichen" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1 1 7h2v8h10V7h2L8 1zm0 12S4.8 10.9 4.8 8.9c0-1.9 2.3-2.4 3.2-.9.9-1.5 3.2-1 3.2.9C11.200 10.9 8 13 8 13z" fillRule="evenodd" />
    </svg>
  );
}
