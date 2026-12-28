/**
 * W01 „Warum eigentlich?“ (28.12., Konzept „Lebendige Welt“): das deutlichste Duell des Spieltags, mit dem Grund aus den
 * gespeicherten Anteilen. Reine Anzeige. Die Sätze stehen in `warum-saetze.ts`, die Rechnung in `warum.ts`.
 */
import { klub, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { DuellZeile, Paarung, Spieler } from "@/lib/zeitung/lage";
import { satz } from "@/lib/zeitung/sprache";
import type { Text, WarumKasten } from "@/lib/zeitung/typen";
import { bestimmeUrsache, kastenZeilen, type Befund, type Posten, type Ursache } from "@/lib/zeitung/warum";
import {
  BESTER, BITTER, BOX_TITEL, DAGEGEN, GRUND, HILFEN, TITEL, UNTER, ZEILE, ZEILEN_NAME, ZITAT, ZWEITER, type WarumKontext,
} from "@/lib/zeitung/warum-saetze";

/** Ab diesem Abstand (Skala 0–10) ist ein Duell eine Geschichte; ein Außenseitersieg schon ab dem halben. */
const KLAR_AB = 5;
const GEDREHT_AB = 2;

/** Der Posten, den der Grundsatz schon nennt (bei „gedreht“ und „Augenhöhe“ keiner). */
const HAUPT_POSTEN: Partial<Record<Ursache, Posten>> = {
  vorbereitungPlus: "vorbereitung", vorbereitungMinus: "vorbereitung", vorbereitungBeide: "vorbereitung",
  form: "form", formSchwach: "form", besetzung: "besetzung", star: "besetzung",
  kapitaen: "kapitaen", verletzung: "verletzung", frische: "frische",
};

type Fall = { p: Paarung; d: DuellZeile; siegerId: string; verliererId: string; abstand: number; befund: Befund };

function faelle(lage: Lage): Fall[] {
  return lage.tag.paarungen.flatMap((p) =>
    p.duelle.flatMap((d): Fall[] => {
      const [ta, tb] = d.teile ?? [null, null];
      if (!ta || !tb || d.punkteA === d.punkteB) return [];
      const aGewinnt = d.punkteA > d.punkteB;
      const siegerId = aGewinnt ? p.a : p.b;
      const verliererId = aGewinnt ? p.b : p.a;
      const sieger = aGewinnt ? ta : tb;
      const verlierer = aGewinnt ? tb : ta;
      const star = starDesDuells(lage, d.disziplinId, siegerId, verliererId);
      return [{ p, d, siegerId, verliererId, abstand: Math.abs(d.a - d.b), befund: bestimmeUrsache(sieger, verlierer, star != null) }];
    }),
  );
}

function auftritteVon(lage: Lage, klubId: string, disziplinId: string) {
  return lage.tag.auftritte.filter((a) => a.klubId === klubId && a.disziplinId === disziplinId);
}

/** Der beste Spieler des Siegers, wenn sein Vorsprung auf die Mitspieler größer ist als der des Siegers auf den Verlierer. */
function starDesDuells(lage: Lage, disziplinId: string, siegerId: string, verliererId: string): string | null {
  const eigene = [...auftritteVon(lage, siegerId, disziplinId)].sort((a, b) => b.wert - a.wert);
  if (eigene.length < 2) return null;
  const summe = (l: typeof eigene) => l.reduce((s, a) => s + a.wert, 0);
  const vorsprung = summe(eigene) - summe(auftritteVon(lage, verliererId, disziplinId));
  const rest = summe(eigene.slice(1)) / (eigene.length - 1);
  return vorsprung > 0 && eigene[0]!.wert - rest > vorsprung ? eigene[0]!.spielerId : null;
}

/** „10:0“ nur bei glatten Zahlen; Zeiten oder Kommawerte kämen in einer Schlagzeile nicht an. */
function ergebnisKopf(f: Fall): string {
  const z = f.d.zahlen;
  if (!z) return "";
  const [x, y] = f.siegerId === f.p.a ? z : [z[1], z[0]];
  return /^\d{1,3}$/.test(x) && /^\d{1,3}$/.test(y) ? `${x}:${y}. ` : "";
}

function kasten(lage: Lage, f: Fall, W: WarumKontext["W"], L: WarumKontext["L"]): WarumKasten {
  const offen = f.befund.ursache === "gedreht" || f.befund.ursache === "augenhoehe";
  const haupt = offen ? null : kastenZeilen(f.befund).find((z) => z.seite === "sieger")?.posten ?? null;
  return {
    titel: offen ? BOX_TITEL.offen : BOX_TITEL.vorsprung,
    zeilen: kastenZeilen(f.befund).map((z) => {
      const T = z.seite === "verlierer" ? L : W;
      return {
        name: ZEILEN_NAME[z.posten],
        satz: lage.w(`W01z-${z.posten}`, ZEILE[z.posten][z.seite].map((fn) => fn(T))),
        anteil: z.anteil,
        seite: z.seite,
        haupt: z.posten === haupt,
      };
    }),
  };
}

export function warumKandidaten(lage: Lage): Kandidat[] {
  const f = faelle(lage)
    .filter((x) => x.abstand >= (x.befund.ursache === "gedreht" ? GEDREHT_AB : KLAR_AB))
    .sort((a, b) => wichtig(b) - wichtig(a) || a.siegerId.localeCompare(b.siegerId) || a.d.disziplinId.localeCompare(b.d.disziplinId))[0];
  if (!f) return [];
  const W = klub(lage, f.siegerId);
  const L = klub(lage, f.verliererId);
  const dz = lage.saison.disziplinName(f.d.disziplinId);
  const eigene = [...auftritteVon(lage, f.siegerId, f.d.disziplinId)].sort((a, b) => b.pp - a.pp);
  const starId = f.befund.ursache === "star" ? starDesDuells(lage, f.d.disziplinId, f.siegerId, f.verliererId) : null;
  const P: Spieler | null = lage.saison.spieler(starId ?? eigene[0]?.spielerId ?? "");
  const feld = lage.tag.alleAuftritte.filter((a) => a.disziplinId === f.d.disziplinId).length;
  const bitter = auftritteVon(lage, f.verliererId, f.d.disziplinId)
    .filter((a) => a.platz >= 1 && a.platz <= Math.ceil(feld * 0.05))
    .sort((a, b) => a.platz - b.platz)[0];
  const Q = bitter ? lage.saison.spieler(bitter.spielerId) : null;
  const u = f.befund.ursache;
  const k: WarumKontext = { W, L, dz, P: P?.n ?? null };

  return [
    {
      z: "W01",
      rubrik: `Warum eigentlich? · ${dz.name}`,
      plaetze: ["A", "C"],
      sicher: true,
      punkte: 58 + Math.round(f.abstand) + (u === "gedreht" ? 6 : 0),
      klubs: [W.id, L.id],
      spieler: P ? [P.id] : [],
      baue: (platz) => {
        const schlagzeile = lage.w(`W01t-${u}`, TITEL[u].map((fn) => fn(k)));
        const titel = satz`${ergebnisKopf(f)}${schlagzeile}`;
        const unter = lage.w("W01u", UNTER.map((fn) => fn(k)));
        const grund = lage.w(`W01g-${u}`, GRUND[u].map((fn) => fn(k)));
        const bild = P?.bild ?? W.bild;
        const box = kasten(lage, f, W, L);
        if (platz !== "A") return { titel, text: [satz`${unter} ${grund}`], bild, warum: box };

        const text: Text[] = [grund];
        // Nur Posten, die auch im Kasten stehen: zweiter Grund, dann was dagegen sprach.
        const zeilen = kastenZeilen(f.befund);
        const hauptPosten = HAUPT_POSTEN[u];
        const zweiter = zeilen.find((z) => z.seite === "sieger" && z.posten !== hauptPosten && ZWEITER[z.posten]);
        if (zweiter && u !== "kleinigkeiten") text.push(lage.w(`W01s-${zweiter.posten}`, ZWEITER[zweiter.posten]!.map((fn) => fn(k))));
        const gegen = zeilen.find((z) => z.seite === "verlierer" && DAGEGEN[z.posten]);
        if (gegen && u !== "augenhoehe") {
          const haupt = Math.max(0, ...zeilen.filter((z) => z.seite === "sieger").map((z) => z.diff));
          const fassungen = DAGEGEN[gegen.posten]!;
          // „Hätte gewinnen müssen“ nur bei deutlichem Vorteil, sonst die schlichte erste Fassung.
          const passend = Math.abs(gegen.diff) >= 0.3 * haupt ? fassungen : fassungen.slice(0, 1);
          text.push(lage.w(`W01d-${gegen.posten}`, passend.map((fn) => fn(k))));
        }
        if (f.d.disziplinId === "climbing" || f.d.disziplinId === "tdm") {
          const hilfen = (id: string) => auftritteVon(lage, id, f.d.disziplinId).reduce((s, a) => s + a.support, 0);
          if (hilfen(f.siegerId) >= hilfen(f.verliererId) + 2) text.push(lage.w("W01h", HILFEN.map((fn) => fn(k))));
        }
        const zweit: Text[] = [];
        if (P && u !== "star") zweit.push(lage.w("W01b", BESTER.map((fn) => fn(k))));
        if (Q) zweit.push(lage.w("W01q", BITTER.map((fn) => fn(k, Q.n, bitter!.platz))));
        if (zweit.length) text.push(zweit.flatMap((t, i) => (i ? [" ", ...t] : t)));
        const sprueche = ZITAT[u];
        const zitat = sprueche && P ? { text: lage.w("zitat", sprueche), von: satz`${P.n}, ${P.klasse}, ${W.n}` } : undefined;
        return { titel, unter, text, bild, warum: box, ...(zitat ? { zitat } : {}) };
      },
    },
  ];
}

/** Welches Duell erzählt wird: das deutlichste; ein gedrehtes zählt mehr. */
function wichtig(f: Fall): number {
  return f.abstand + (f.befund.ursache === "gedreht" ? 4 : 0);
}
