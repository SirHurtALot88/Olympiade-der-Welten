/**
 * BEKANNTE IM KADER (23.12.): wen kennt ein fremder Spieler (Draft, Transfermarkt) aus dem eigenen Kader? Reine Anzeige, liest nur
 * `seasonState.spielerBeziehungen`.
 *
 * SCOUTING: Der eigene Spieler kennt die Person, seine Sicht ist deshalb sofort sichtbar. Die Gegensicht (was der Kandidat vom eigenen
 * Spieler hält) bleibt verdeckt, bis er voll gescoutet ist. Was verdeckt ist, taucht weder im Zeichen noch im Filter auf.
 *
 * LEISTUNG: `kaderBekannteKarte` läuft einmal je Kaderstand über den ganzen Stand, die Zeilen schlagen nur noch nach.
 */
import { familienWort } from "@/lib/beziehungen/familie";
import { beziehungsWert, stufeFuerWert, type BeziehungsStufe, type SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";

/** Beide Richtungen eines Paars Kandidat/Mitspieler; `null` = kein deutlicher Eintrag (Fremd zählt nicht). */
export type KaderPaar = { eigene: BeziehungsStufe | null; gegen: BeziehungsStufe | null };
/** Kandidat → Mitspieler → Paar. */
export type KaderBekannteKarte = Map<string, Map<string, KaderPaar>>;

export type Bekannter = {
  mateId: string;
  mateName: string;
  /** Was der eigene Spieler vom Kandidaten hält. */
  eigene: BeziehungsStufe | null;
  /** Was der Kandidat vom eigenen Spieler hält; immer `null`, solange `gegenVerdeckt`. */
  gegen: BeziehungsStufe | null;
  gegenVerdeckt: boolean;
  /** Stufe, die das Zeichen färbt: die eigene Sicht, sonst die Gegensicht. */
  stufe: BeziehungsStufe;
  freund: boolean;
  /** „Tochter“ usw.: was der Kandidat fuer den eigenen Spieler ist. */
  familie?: string;
};

const STAERKE: Record<BeziehungsStufe, number> = { erzfeind: 3, rivale: 2, reibung: 1, fremd: 0, bekannter: 1, freund: 2, bund: 3 };
const FREUND = new Set<BeziehungsStufe>(["bekannter", "freund", "bund"]);

export function kaderBekannteKarte(stand: SpielerBeziehungenStand | null | undefined, kaderIds: Iterable<string>): KaderBekannteKarte | null {
  if (!stand) return null;
  const kader = new Set(kaderIds);
  const karte: KaderBekannteKarte = new Map();
  const setze = (kandidat: string, mate: string, richtung: keyof KaderPaar, stufe: BeziehungsStufe) => {
    let mates = karte.get(kandidat);
    if (!mates) karte.set(kandidat, (mates = new Map()));
    const paar = mates.get(mate) ?? { eigene: null, gegen: null };
    paar[richtung] = stufe;
    mates.set(mate, paar);
  };
  for (const [von, zeile] of Object.entries(stand.von)) {
    const vonImKader = kader.has(von);
    for (const [zu, eintrag] of Object.entries(zeile)) {
      if (vonImKader === kader.has(zu)) continue;
      const stufe = stufeFuerWert(beziehungsWert(eintrag));
      if (stufe === "fremd") continue;
      if (vonImKader) setze(zu, von, "eigene", stufe);
      else setze(von, zu, "gegen", stufe);
    }
  }
  return karte;
}

/**
 * Sichtbare Bekannte je Kandidat. `gegensichtOffen(id)` sagt, ob der Kandidat voll gescoutet ist. Kandidaten ohne sichtbaren Eintrag
 * fehlen in der Karte.
 */
export function sichtbareBekannte(
  karte: KaderBekannteKarte | null,
  gegensichtOffen: (kandidatId: string) => boolean,
  nameVon: (mateId: string) => string,
): Map<string, Bekannter[]> | null {
  if (!karte) return null;
  const sichtbar = new Map<string, Bekannter[]>();
  for (const [kandidat, mates] of karte) {
    const offen = gegensichtOffen(kandidat);
    const liste: Bekannter[] = [];
    for (const [mateId, paar] of mates) {
      const gegen = offen ? paar.gegen : null;
      const stufe = paar.eigene ?? gegen;
      if (!stufe) continue;
      const familie = familienWort(mateId, kandidat);
      liste.push({ mateId, mateName: nameVon(mateId), eigene: paar.eigene, gegen, gegenVerdeckt: !offen, stufe, freund: FREUND.has(stufe), ...(familie ? { familie } : {}) });
    }
    if (liste.length === 0) continue;
    liste.sort((a, b) => STAERKE[b.stufe] - STAERKE[a.stufe] || Number(b.freund) - Number(a.freund) || a.mateName.localeCompare(b.mateName, "de"));
    sichtbar.set(kandidat, liste);
  }
  return sichtbar;
}
