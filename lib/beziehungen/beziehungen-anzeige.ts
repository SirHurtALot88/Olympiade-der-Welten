/**
 * SPIELER-BEZIEHUNGEN, SCHEIBE B3: ANZEIGE (16.12.). Konzept `docs/design/beziehungen-15-12.md` Abschnitt 6, Bau `docs/design/beziehungen-b3-anzeige-16-12.md`.
 *
 * REINE ANZEIGE: liest `seasonState.spielerBeziehungen` (Datenkern `spieler-beziehungen.ts`) und baut daraus, was Spielerakte und Aufstellung zeigen.
 * Es wird nichts gebucht und nichts gerechnet, das in Wertung, Moral oder Entscheidungen zurueckfliesst (Fingerabdruck bleibt gleich).
 *
 * GEZEIGT = GEBUCHT: es gibt nur Zeilen, wo der Stand einen Eintrag hat. Ohne Stand (Regel `alt`, Server-Standard bis zur Freischaltung) liefern alle Funktionen `null`,
 * die Oberflaeche zeigt dann gar nichts (kein Reiter, kein Panel).
 *
 * REGELN DER ANZEIGE (Chris): Stufe als WORT, nie eine Zahl daneben. Bund in unserem hellen Blau (nicht gelb). Nie "~Zahl".
 * NEBEL: Beziehungen eigener Spieler sind voll sichtbar; bei einem nicht voll gescouteten fremden Spieler (`nebel`) zeigt die Akte nur den Hinweis, dass Scouting sie aufdeckt.
 * ANLASS: der Stand speichert keinen Ereignis-Text. Gezeigt wird nur, was er wirklich weiss (Grund aus der Vorgeschichte, Narbe, gleiches Team, Gegenseite), nie ein erfundener Anlass.
 * Die Gründe stehen in der großen Quelldatei, nicht im Spielstand. Dieses Modul importiert sie deshalb NICHT selbst (sonst landete
 * sie auch auf Einsatzliste und Transfermarkt); die Spielerakte lädt `loreAnlass` nach und reicht es als `loreGrund` herein.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandKlubName } from "@/lib/market/ausland-direktkauf";
import { zusammenVorspann } from "@/lib/beziehungen/bekannte";
import { FAMILIE_FARBE, familienWort, familieVon } from "@/lib/beziehungen/familie";
import {
  BEZIEHUNG_STUFE_FARBE,
  BEZIEHUNG_STUFE_NAME,
  beziehungenVon,
  eintragVon,
  spielerBeziehungenVon,
  startBeziehungPaare,
  stufeFuerWert,
  type BeziehungsStufe,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";

/** Gezeigt werden Freunde ab "Bekannter" (+10) und Rivalen ab "Reibung" (-10), wie im Mockup. Fremd (-9..+9) steht nie in der Akte. */
export const ANZEIGE_SCHWELLE = 10;
/** Bis zu drei je Seite (Konzept Abschnitt 6), eingehend doppelt so viele. Die Spielerakte zeigt alle. */
export const ANZEIGE_MAX_JE_SEITE = 3;
/** In der Aufstellung zaehlen nur deutliche Paare: Freund/Bund und Reibung/Rivale/Erzfeind. */
export const AUFSTELLUNG_SCHWELLE_FREUND = 30;
export const AUFSTELLUNG_SCHWELLE_REIBUNG = -10;

export type BeziehungsSeite = "freund" | "rivale";

export type BeziehungsZeile = {
  spielerId: string;
  name: string;
  teamId: string | null;
  teamName: string | null;
  portraitUrl: string | null;
  /** Sicht dieses Spielers auf den anderen (gerichtet). Nur fuer Sortierung und Stufe, wird nie als Zahl gezeigt. */
  wert: number;
  stufe: BeziehungsStufe;
  /** Bei Verwandten das Familienwort („Tochter“), sonst die Stufe. */
  stufeName: string;
  farbe: string;
  /** „Tochter“, „Ehemann“ …: was der andere fuer diesen Spieler ist; `null` ohne Verwandtschaft. */
  familie: string | null;
  /** true: Familie, aber zerstritten. */
  zoff: boolean;
  /** Position auf der Leiste: -3 (Erzfeind) bis +3 (Bund), 0 = Mitte. */
  leiste: number;
  /** Narbe vorhanden: "alt" fuer negativ ("bleibt"), "gut" fuer positiv; null ohne Narbe. */
  narbe: "alt" | "gut" | null;
  imEigenenTeam: boolean;
  /** Was die Gegenseite von diesem Spieler haelt (Stufe als Wort), null wenn es keinen Eintrag gibt. */
  gegenStufeName: string | null;
  gegenFarbe: string | null;
  /** Ein Satz, der nur auf Tatsachen aus dem Stand beruht. */
  anlass: string;
  /** Woher man sich kennt („Zwei Saisons zusammen bei …“); `null` ohne echte Daten. */
  zusammen: { vorspann: string; klubId: string; klubName: string } | null;
};

export type BeziehungenAnzeige = {
  /** true: der Spieler ist nicht voll gescoutet, die Akte zeigt nur den Hinweis. */
  verdeckt: boolean;
  /** Verwandte und Ehepartner, vor Freunden und Rivalen; sie stehen dort nicht noch einmal. */
  familie: BeziehungsZeile[];
  freunde: BeziehungsZeile[];
  rivalen: BeziehungsZeile[];
  /** Wer diesen Spieler als Freund/Rivale sieht, ohne dass er es erwidert (kein Eintrag in seine Richtung oder deutlich anders). */
  eingehend: BeziehungsZeile[];
};

type SpielerKurz = { id: string; name: string; portraitUrl: string | null; teamId: string | null; teamName: string | null };

/** Leiste: Stufe in -3..+3. Erzfeind -3, Rivale -2, Reibung -1, Fremd/Bekannter 0, Freund +2 (Bekannter +1), Bund +3. */
export function leistenPosition(stufe: BeziehungsStufe): number {
  switch (stufe) {
    case "erzfeind":
      return -3;
    case "rivale":
      return -2;
    case "reibung":
      return -1;
    case "fremd":
      return 0;
    case "bekannter":
      return 1;
    case "freund":
      return 2;
    case "bund":
      return 3;
  }
}

function spielerTabelle(gameState: Pick<GameState, "players" | "rosters" | "teams" | "schattenWelt">): Map<string, SpielerKurz> {
  const teamName = new Map<string, string>();
  for (const team of gameState.teams ?? []) teamName.set(team.teamId, team.name);
  const teamVon = new Map<string, string>();
  for (const eintrag of gameState.rosters ?? []) teamVon.set(eintrag.playerId, eintrag.teamId);
  const tabelle = new Map<string, SpielerKurz>();
  // Auslandsklubs: Name aus dem Stand „zusammen“ bzw. dem Stamm, damit dort niemand als vertragslos erscheint.
  for (const klub of gameState.schattenWelt?.teams ?? []) {
    const name = auslandKlubName(klub.id);
    if (name) teamName.set(klub.id, name);
    for (const v of klub.spieler) if (!teamVon.has(v.p)) teamVon.set(v.p, klub.id);
  }
  for (const p of gameState.players ?? []) {
    const teamId = teamVon.get(p.id) ?? null;
    tabelle.set(p.id, { id: p.id, name: p.name, portraitUrl: p.portraitUrl ?? null, teamId, teamName: teamId ? teamName.get(teamId) ?? null : null });
  }
  return tabelle;
}

/** Grund aus der Vorgeschichte; `"laedt"`, solange die Quelldatei noch kommt (dann kein Ersatz-Satz). */
export type LoreGrund = ((a: string, b: string) => string | null) | "laedt";

export function storyAnlass(a: string, b: string, loreGrund: LoreGrund | undefined): string | null {
  const paar = startBeziehungPaare().find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
  const text = paar?.anlass ?? (typeof loreGrund === "function" ? loreGrund(a, b) : null);
  // Die Gründe stehen wortgleich in der Quelle, oft ohne Satzzeichen am Ende.
  return text ? (/[.!?…“"]$/.test(text) ? text : `${text}.`) : null;
}

function anlassText(stand: SpielerBeziehungenStand, von: string, zu: string, imEigenenTeam: boolean, stufe: BeziehungsStufe, loreGrund: LoreGrund | undefined, woher: boolean): string {
  const teile: string[] = [];
  const story = storyAnlass(von, zu, loreGrund);
  if (story) teile.push(story);
  else if (loreGrund !== "laedt" && !woher) teile.push(stufe === "bekannter" || stufe === "freund" || stufe === "bund" ? "Aus gemeinsamen Begegnungen in den Spielen gewachsen." : "Aus Zusammenstößen in den Spielen entstanden.");
  const e = eintragVon(stand, von, zu);
  // Die negative Narbe steht nicht im Satz (sie hinge an fast jeder schlechten Beziehung): `narbe` trägt sie, die Oberfläche erklärt sie beim Darüberfahren.
  if (e && e.narbe > 0 && !story) teile.push("Eine tiefe Verbindung bleibt auch über die Saisons.");
  if (imEigenenTeam) teile.push(stufe === "freund" || stufe === "bund" || stufe === "bekannter" ? "Im selben Team." : "Im selben Team, das hilft später und nie ganz.");
  return teile.join(" ");
}

function baueZeile(stand: SpielerBeziehungenStand, tabelle: Map<string, SpielerKurz>, von: string, zu: string, wert: number, narbe: number, loreGrund?: LoreGrund): BeziehungsZeile | null {
  const ziel = tabelle.get(zu);
  if (!ziel) return null;
  const quelle = tabelle.get(von);
  const stufe = stufeFuerWert(wert);
  const imEigenenTeam = Boolean(quelle?.teamId && ziel.teamId && quelle.teamId === ziel.teamId);
  const gegen = eintragVon(stand, zu, von);
  const gegenWert = gegen ? Math.round((gegen.laufend + gegen.narbe) * 100) / 100 : null;
  const gegenStufe = gegenWert != null && Math.abs(gegenWert) >= 10 ? stufeFuerWert(gegenWert) : null;
  const familie = familienWort(von, zu);
  const z = eintragVon(stand, von, zu)?.zusammen;
  return {
    spielerId: zu,
    name: ziel.name,
    teamId: ziel.teamId,
    teamName: ziel.teamName,
    portraitUrl: ziel.portraitUrl,
    wert,
    stufe,
    stufeName: familie ?? BEZIEHUNG_STUFE_NAME[stufe],
    farbe: familie ? FAMILIE_FARBE : BEZIEHUNG_STUFE_FARBE[stufe],
    familie,
    zoff: Boolean(familie) && wert <= -ANZEIGE_SCHWELLE,
    leiste: leistenPosition(stufe),
    narbe: narbe < 0 ? "alt" : narbe > 0 ? "gut" : null,
    imEigenenTeam,
    gegenStufeName: gegenStufe && !familie ? BEZIEHUNG_STUFE_NAME[gegenStufe] : null,
    gegenFarbe: gegenStufe && !familie ? BEZIEHUNG_STUFE_FARBE[gegenStufe] : null,
    anlass: anlassText(stand, von, zu, imEigenenTeam, stufe, loreGrund, z != null),
    zusammen: z ? { vorspann: zusammenVorspann(z.saisons), klubId: z.klubId, klubName: z.klubName } : null,
  };
}

/** Die Zeilen der Spielerakte. `null`, wenn es keinen Stand gibt (Regel aus): dann zeigt die Oberflaeche nichts. */
export function beziehungenAnzeigeFuer(
  gameState: Pick<GameState, "seasonState" | "players" | "rosters" | "teams" | "schattenWelt"> | null | undefined,
  spielerId: string,
  optionen: { nebel?: boolean; maxJeSeite?: number; alleEingehend?: boolean; loreGrund?: LoreGrund } = {},
): BeziehungenAnzeige | null {
  const stand = spielerBeziehungenVon(gameState);
  if (!gameState || !stand) return null;
  if (optionen.nebel) return { verdeckt: true, familie: [], freunde: [], rivalen: [], eingehend: [] };
  const maxJeSeite = optionen.maxJeSeite ?? ANZEIGE_MAX_JE_SEITE;
  const tabelle = spielerTabelle(gameState);
  const ausgehend = beziehungenVon(stand, spielerId);
  const verwandte = familieVon(spielerId);
  const familie = [...verwandte.keys()]
    .map((zu) => {
      const eintrag = eintragVon(stand, spielerId, zu);
      const wert = eintrag ? Math.round((eintrag.laufend + eintrag.narbe) * 100) / 100 : 0;
      return baueZeile(stand, tabelle, spielerId, zu, wert, eintrag?.narbe ?? 0, optionen.loreGrund);
    })
    .filter((z): z is BeziehungsZeile => z != null)
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const zeilen = (positiv: boolean) =>
    ausgehend
      .filter((b) => !verwandte.has(b.zu))
      .filter((b) => (positiv ? b.wert >= ANZEIGE_SCHWELLE : b.wert <= -ANZEIGE_SCHWELLE))
      .map((b) => baueZeile(stand, tabelle, spielerId, b.zu, b.wert, b.narbe, optionen.loreGrund))
      .filter((z): z is BeziehungsZeile => z != null)
      .slice(0, maxJeSeite);
  // Eingehend: wer diesen Spieler deutlich sieht, waehrend er selbst ihn nicht (oder anders) sieht.
  const bekannteZiele = new Set(ausgehend.filter((b) => Math.abs(b.wert) >= ANZEIGE_SCHWELLE).map((b) => b.zu));
  const eingehend: BeziehungsZeile[] = [];
  for (const [von, zeile] of Object.entries(stand.von)) {
    if (von === spielerId || bekannteZiele.has(von) || verwandte.has(von)) continue;
    const e = zeile[spielerId];
    if (!e) continue;
    const wert = Math.round((e.laufend + e.narbe) * 100) / 100;
    if (Math.abs(wert) < ANZEIGE_SCHWELLE) continue;
    const z = baueZeile(stand, tabelle, von, spielerId, wert, e.narbe, optionen.loreGrund);
    if (!z) continue;
    // Name und Bild sind die des ANDEREN (von), nicht die des Spielers.
    const andere = tabelle.get(von);
    if (!andere) continue;
    eingehend.push({ ...z, spielerId: von, name: andere.name, teamId: andere.teamId, teamName: andere.teamName, portraitUrl: andere.portraitUrl, gegenStufeName: null, gegenFarbe: null });
  }
  eingehend.sort((a, b) => Math.abs(b.wert) - Math.abs(a.wert) || a.name.localeCompare(b.name, "de"));
  if (!optionen.alleEingehend) eingehend.splice(maxJeSeite * 2);
  return { verdeckt: false, familie, freunde: zeilen(true), rivalen: zeilen(false), eingehend };
}

/** Hat der Spieler irgendeine anzeigbare Beziehung (fuer den Reiter-Punkt)? */
export function hatBeziehungen(a: BeziehungenAnzeige | null): boolean {
  return Boolean(a && (a.familie.length > 0 || a.freunde.length > 0 || a.rivalen.length > 0 || a.eingehend.length > 0));
}

export type ZusammenhaltPaar = {
  a: string;
  b: string;
  aName: string;
  bName: string;
  stufe: BeziehungsStufe;
  stufeName: string;
  farbe: string;
  freund: boolean;
  /** Stufe als Wort der Gegenrichtung, wenn sie anders ist. */
  einseitig: boolean;
};

export type ZusammenhaltAnzeige = {
  paare: ZusammenhaltPaar[];
  freundespaare: number;
  reibungspaare: number;
  /** Mensch-lesbare Folgen je Paar (Konzept Abschnitt 5, nur Neigung). */
  folgen: Array<{ ton: "freund" | "reibung"; titel: string; text: string }>;
};

/**
 * ZUSAMMENHALT einer Aufstellung (Spielerliste einer Seite oder des Teams): alle deutlichen Paare unter den gelisteten Spielern.
 * Je Paar zaehlt die staerkere der beiden Richtungen. `null` ohne Stand. Nie Zwang: reine Information.
 */
export function zusammenhaltFuer(
  gameState: Pick<GameState, "seasonState" | "players" | "rosters" | "teams" | "schattenWelt"> | null | undefined,
  spielerIds: readonly string[],
): ZusammenhaltAnzeige | null {
  const stand = spielerBeziehungenVon(gameState);
  if (!gameState || !stand) return null;
  const tabelle = spielerTabelle(gameState);
  const ids = [...new Set(spielerIds)];
  const paare: ZusammenhaltPaar[] = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const x = ids[i];
      const y = ids[j];
      const e1 = eintragVon(stand, x, y);
      const e2 = eintragVon(stand, y, x);
      const w1 = e1 ? e1.laufend + e1.narbe : 0;
      const w2 = e2 ? e2.laufend + e2.narbe : 0;
      const staerker = Math.abs(w1) >= Math.abs(w2) ? w1 : w2;
      const wert = Math.round(staerker * 100) / 100;
      const freund = wert >= AUFSTELLUNG_SCHWELLE_FREUND;
      const reibung = wert <= AUFSTELLUNG_SCHWELLE_REIBUNG;
      if (!freund && !reibung) continue;
      const stufe = stufeFuerWert(wert);
      const andere = Math.abs(w1) >= Math.abs(w2) ? w2 : w1;
      const einseitig = Math.abs(andere) < 10 || Math.sign(andere) !== Math.sign(wert);
      paare.push({
        a: x,
        b: y,
        aName: tabelle.get(x)?.name ?? x,
        bName: tabelle.get(y)?.name ?? y,
        stufe,
        stufeName: familienWort(x, y) ? "Familie" : BEZIEHUNG_STUFE_NAME[stufe],
        farbe: familienWort(x, y) ? FAMILIE_FARBE : BEZIEHUNG_STUFE_FARBE[stufe],
        freund,
        einseitig,
      });
    }
  }
  paare.sort((p, q) => Number(q.freund) - Number(p.freund) || p.aName.localeCompare(q.aName, "de"));
  const gezeigt = [...paare.filter((p) => p.freund).slice(0, 3), ...paare.filter((p) => !p.freund).slice(0, 2)];
  const folgen = gezeigt.map((p) =>
    p.freund
      ? { ton: "freund" as const, titel: `${p.aName} und ${p.bName} helfen sich eher`, text: "Hilft früher und schont sich als Gegner, nur bei echter Nähe." }
      : { ton: "reibung" as const, titel: `${p.aName} und ${p.bName} haben ${p.stufe === "reibung" ? "Reibung" : p.stufeName === "Rivale" ? "eine Rivalität" : "eine Erzfeindschaft"}`, text: "Hilft später, schaut weg, verweigert nie ganz." },
  );
  return {
    paare,
    freundespaare: paare.filter((p) => p.freund).length,
    reibungspaare: paare.filter((p) => !p.freund).length,
    folgen,
  };
}
