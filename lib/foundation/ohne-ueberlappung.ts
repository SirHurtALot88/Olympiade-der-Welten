/**
 * Takt ohne Überlappung (22.12.): `loadSave` verwirft jede Antwort, nach der schon eine neuere Anfrage losging („die letzte gewinnt“).
 * Ein Poller mit festem Takt, dessen Laden länger dauert als der Takt (8 MB Spielstand, Server rechnet), überholte sich deshalb selbst:
 * KEINE Antwort kam je an, der Kopf zeigte nach dem Draft bis zum Neuladen alten Cash und „kein Kader“. Darum: läuft der letzte Aufruf
 * noch, lässt der Takt diesen Schlag aus.
 */
export function ohneUeberlappung(lauf: () => Promise<unknown>): () => void {
  let laeuft = false;
  return () => {
    if (laeuft) return;
    laeuft = true;
    void lauf()
      .catch((fehler) => console.warn("Hintergrund-Abfrage fehlgeschlagen.", fehler))
      .finally(() => {
        laeuft = false;
      });
  };
}
