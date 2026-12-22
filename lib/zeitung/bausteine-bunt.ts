/**
 * MARKT, FANS, WELT UND BUNTES (Z31 bis Z59). Privat bleibt privat: keine Kassen, keine Preise, keine Merklisten der Menschen.
 * Geruechte nennen Namen und Richtung, nie Zahlen; das Talent-Geruecht nennt nicht einmal den Namen.
 */
import { klub, naehe, sortiert, summeJeSpieler, verlauf, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { Klub } from "@/lib/zeitung/lage";
import { satz, spieltagen, streu, zahl, Zahlwort } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { weltKontinente, weltTabelle } from "@/lib/schatten/schatten-anzeige";

type Zone = "oben" | "mitte" | "unten";
function zone(lage: Lage, rang: number): Zone {
  if (rang <= 4) return "oben";
  return rang > lage.tabelle.length - 5 ? "unten" : "mitte";
}

/** Z31 Transfergeruecht: ein Plan eines KI-Klubs. Die Merkliste eines Menschen wird nie gelesen. */
function z31(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  const mensch = new Set([...lage.saison.klubs.values(), ...lage.saison.andere.values()].filter((k) => k.mensch).map((k) => k.id));
  const pp = new Map(summeJeSpieler(lage, false).map((e) => [e.spieler.id, e.pp]));
  const plaene = (gs.seasonState.transferWishlist ?? [])
    .filter((w) => w.seasonId === gs.season.id && w.teamId && !mensch.has(w.teamId))
    .filter((w) => {
      // Interessent und heutiger Klub duerfen aus beiden Ligen kommen, einer von beiden aus der eigenen.
      const s = lage.saison.spieler(w.playerId);
      const bekannt = (id: string) => lage.saison.klubs.has(id) || lage.saison.andere.has(id);
      return (
        s != null &&
        s.klubId !== w.teamId &&
        bekannt(w.teamId!) &&
        bekannt(s.klubId) &&
        (lage.saison.klubs.has(w.teamId!) || lage.saison.klubs.has(s.klubId)) &&
        (pp.get(w.playerId) ?? 0) > 0
      );
    })
    .sort((a, b) => (pp.get(b.playerId) ?? 0) - (pp.get(a.playerId) ?? 0) || a.teamId!.localeCompare(b.teamId!));
  // Ein interessierter Klub hoechstens einmal in vier Ausgaben, ein Spieler einmal in acht, solange es andere gibt.
  const klubGesperrt = new Set(lage.vorher8.geruechte.slice(-3).flat().map((g) => g.klubId));
  const spielerGesperrt = new Set(lage.vorher8.geruechte.flat().map((g) => g.spielerId));
  const frisch = plaene.filter((w) => !spielerGesperrt.has(w.playerId));
  const vorrat = frisch.length ? frisch : plaene;
  const freie = vorrat.filter((w) => !klubGesperrt.has(w.teamId!));
  // Je Klub sein auffaelligstes Ziel; die Klubs wechseln in fester Zufallsfolge.
  const jeKlub = new Map<string, (typeof plaene)[number]>();
  for (const w of freie.length ? freie : vorrat) if (!jeKlub.has(w.teamId!)) jeKlub.set(w.teamId!, w);
  // Wer am laengsten nicht genannt wurde, zuerst (zaehlt, sobald alle Interessenten schon einmal dran waren).
  const zuletzt = (klubId: string) => lage.vorher8.geruechte.reduce((j, g, i) => (g.some((x) => x.klubId === klubId) ? i : j), -1);
  const reihe = [...jeKlub.values()].sort(
    (a, b) => zuletzt(a.teamId!) - zuletzt(b.teamId!) || streu(`${lage.saison.saveId}:Z31:${lage.nr}:${a.teamId}`) - streu(`${lage.saison.saveId}:Z31:${lage.nr}:${b.teamId}`),
  );
  return reihe.slice(0, 2).map((w, i): Kandidat => {
    const P = lage.saison.spieler(w.playerId)!;
    const I = klub(lage, w.teamId!);
    const K = klub(lage, P.klubId);
    return {
      z: "Z31",
      rubrik: "Gerüchteküche",
      plaetze: ["D"],
      punkte: 40 - i * 15 + naehe(lage, K.id),
      klubs: [I.id, K.id],
      spieler: [P.id],
      baue: () => {
        const titel = lage.w(`Z31t${i}`, [satz`${I.Nom} ${I.v("hat", "haben")} ${P.n} auf dem Zettel.`, satz`${I.Nom} ${I.v("beobachtet", "beobachten")} ${P.n}.`, satz`Wird ${P.n} umworben? ${I.Nom} ${I.v("schaut", "schauen")} genau hin.`, satz`Bei ${P.n} ${I.v("wird", "werden")} ${I.nom} hellhörig.`]);
        const pointe = lage.w(`Z31p${i}`, ["Ein Angebot liegt bisher nicht auf dem Tisch.", "Auf Nachfrage gab es nur ein sehr langes Schweigen.", "Die Scouts haben jedenfalls schon Dienstreisen beantragt.", "Ob daraus etwas wird, ist völlig offen."]);
        return { titel, text: [satz`${P.ErOderName} spielt derzeit ${K.bei}. ${pointe}`], bild: P.bild, knopf: { art: "merken", spielerId: P.id, text: `${P.name} merken`, fertig: "Gemerkt" } };
      },
    };
  });
}

/** Z32 Talent-Geruecht: ein vereinsloses Talent, das noch kein Mensch gescoutet hat. Nur Wort und Richtung, nie Name oder Zahl. */
function z32(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  const imKader = new Set(gs.rosters.map((r) => r.playerId));
  const bekannt = new Set(
    [...lage.saison.klubs.values(), ...lage.saison.andere.values()].filter((k) => k.mensch).flatMap((k) => Object.keys(gs.seasonState.scoutIntelByTeamId?.[k.id] ?? {})),
  );
  const talent = new Map(Object.values(gs.playerPotential ?? {}).map((p) => [p.playerId, p.hiddenPotentialScore ?? 0]));
  // Gibt es das Alter im Spielstand, zaehlt nur Nachwuchs bis 21.
  const jungGenug = (id: string) => (alterVonSpieler(gs, id) ?? 0) <= 21;
  const beste = gs.players
    .filter((p) => !imKader.has(p.id) && !bekannt.has(p.id) && (talent.get(p.id) ?? 0) >= 70 && jungGenug(p.id))
    .sort((a, b) => (talent.get(b.id) ?? 0) - (talent.get(a.id) ?? 0) || a.id.localeCompare(b.id))
    .slice(0, 20);
  if (!beste.length) return [];
  const p = beste[(streu(`${lage.saison.saveId}:Z32`) + lage.nr * 3) % beste.length]!;
  const achsen: Array<[number, string]> = [
    [p.coreStats?.pow ?? 0, "mit roher Kraft"],
    [p.coreStats?.spe ?? 0, "mit unverschämtem Tempo"],
    [p.coreStats?.men ?? 0, "mit kühlem Kopf"],
    [p.coreStats?.soc ?? 0, "mit großem Auftritt"],
  ];
  const art = achsen.sort((a, b) => b[0] - a[0])[0]![1];
  return [
    {
      z: "Z32",
      rubrik: "Gerüchteküche",
      plaetze: ["D"],
      punkte: 34,
      klubs: [],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z32t", [satz`Die Scouts tuscheln über ein Talent.`, satz`Irgendwo wächst gerade etwas heran.`, satz`Ein Name, den noch keiner drucken will.`, satz`Da kommt jemand, sagen die Scouts.`]),
        text: [satz`Ein vereinsloses Talent soll ${art} auffallen. ${lage.w("Z32p", ["Mehr verrät niemand, das gehört zum Geschäft.", "Wer es finden will, muss suchen lassen.", "Die Scouts stehen angeblich schon Schlange.", "Die Wirte in der Gegend wissen angeblich auch Bescheid."])}`],
        knopf: { art: "scouting", text: "Zum Scouting" },
      }),
    },
  ];
}

/** Z39 Spruchband: die Kurve eines Klubs, passend zur Tabellenlage. */
function z39(lage: Lage): Kandidat[] {
  const menschen = lage.tabelle.filter((z) => z.klub.mensch);
  const extrem = [lage.tabelle[0], lage.tabelle[lage.tabelle.length - 1], ...lage.tabelle.slice(1, 4)].filter((z) => z != null);
  const fremd = extrem[streu(`${lage.saison.saveId}:Z39:${lage.nr}`) % extrem.length];
  return [...menschen, ...(fremd && !fremd.klub.mensch ? [fremd] : [])].map((z): Kandidat => {
    const K = z!.klub;
    const spruch = lage.w(
      `Z39:${K.id}`,
      {
        oben: ["Oben bleiben ist auch eine Sportart.", "Bitte nicht wecken.", "Wir haben es immer gewusst. Seit Dienstag.", "Meister der Herzen reicht uns nicht.", "Die Aussicht ist herrlich.", "Wer uns sucht: oben.", "Heute schon gewonnen? Wir schon.", "Bitte hinten anstellen."],
        mitte: ["Mittelfeld, aber mit Stil.", "Nach oben ist noch Platz.", "Weder Fisch noch Fleisch, aber warm.", "Wir kommen noch. Irgendwann.", "Platz für Verbesserungen reserviert.", "Heute so, morgen besser.", "Wir sparen uns das Beste auf.", "Die Richtung stimmt fast."],
        unten: ["Wir singen trotzdem.", "Unten ist auch eine Aussicht.", "Punkte gesucht, Finderlohn garantiert.", "Schlimmer geht immer, muss aber nicht.", "Treue ist kein Tabellenplatz.", "Von hier geht es nur bergauf.", "Wir haben Zeit. Sehr viel Zeit.", "Trotzdem unser Verein."],
      }[zone(lage, z!.rang)],
    );
    return {
      z: "Z39",
      rubrik: "Fans",
      plaetze: ["C"],
      punkte: 24 + naehe(lage, K.id),
      klubs: [K.id],
      spieler: [],
      baue: () => ({
        titel: satz`Spruchband ${K.bei}: „${spruch}“`,
        text: [satz`Rang ${z!.rang} nach ${spieltagen(lage.nr)}. ${lage.w("Z39p", ["Das Band hing vom Anpfiff bis zum Schluss.", "Der Ordnungsdienst hat gelesen, genickt und weitergearbeitet.", "Die Mannschaft hat beim Aufwärmen sehr lange hingesehen.", "Der Urheber will anonym bleiben, die Handschrift ist allerdings bekannt."])}`],
        bild: K.bild,
      }),
    };
  });
}

const anteil = (faktor: number) => Math.round((faktor - 1) * 100);
const prozentZeichen = (p: number) => (p > 0 ? `+${p} %` : p < 0 ? `−${-p} %` : "±0 %");

/**
 * Z45 Boerse: nur in der ersten Ausgabe der Saison, denn Weltfaktor und Ausblick stehen fuer die ganze Saison fest.
 * Die Zahl wird in Geld uebersetzt: was die Sponsoren wirklich zahlen (`einnahmenFaktorFuer`, Sponsor 1:1).
 */
function z45(lage: Lage): Kandidat[] {
  if (lage.tag !== lage.saison.tage[0]) return [];
  const gs = lage.saison.gameState;
  const faktoren = (gs.seasonState.seasonEconomyFactors ?? []).filter((f) => f.seasonId === gs.season.id).sort((a, b) => a.horizonIndex - b.horizonIndex);
  const [jetzt, naechste, danach] = faktoren;
  if (!jetzt || !naechste) return [];
  const d = naechste.factor - jetzt.factor;
  const trend = d <= -0.03 ? "runter" : d >= 0.03 ? "rauf" : "seit";
  return [
    {
      z: "Z45",
      rubrik: "Börse",
      plaetze: ["E"],
      punkte: 60,
      klubs: [],
      spieler: [],
      baue: () => {
        const titel = lage.w(
          `Z45${trend}`,
          {
            runter: ["Analysten erwarten für die nächste Saison Gegenwind.", "Die Börse rechnet mit mageren Zeiten.", "Das Geld dürfte nächste Saison knapper werden.", "Die Stimmung an der Börse kühlt ab."],
            rauf: ["Die Börse erwartet fettere Jahre.", "Der Ausblick zeigt nach oben.", "Die Analysten sind ausnahmsweise gut gelaunt.", "Nächste Saison soll mehr Geld fließen."],
            seit: ["An der Börse passiert wenig, und das sehr teuer.", "Der Weltfaktor soll ungefähr bleiben, wo er ist.", "Die Börse gähnt.", "Keine Aufregung am Geldmarkt."],
          }[trend],
        );
        const gezahlt = einnahmenFaktorFuer(gs, "sponsor");
        const heute = anteil(gezahlt !== 1 ? gezahlt : jetzt.factor);
        const menge = `rund ${Math.abs(heute)} Prozent`;
        const jetztSatz =
          gezahlt === 1
            ? heute === 0
              ? "Die Börse liegt in dieser Saison im normalen Bereich."
              : `Die Börse liegt in dieser Saison ${menge} ${heute > 0 ? "über" : "unter"} Normal.`
            : heute === 0
              ? "Die Sponsoren zahlen in dieser Saison so viel wie in einem normalen Jahr."
              : `Die Sponsoren zahlen in dieser Saison ${menge} ${heute > 0 ? "mehr" : "weniger"} als in einem normalen Jahr.`;
        const morgen = anteil(naechste.factor);
        const ausblick =
          morgen === 0 ? "Für die nächste Saison ist ein normales Jahr angesagt." : `Für die nächste Saison sind rund ${Math.abs(morgen)} Prozent ${morgen > 0 ? "mehr" : "weniger"} als normal angesagt.`;
        const spaeter =
          danach && Math.abs(danach.factor - naechste.factor) >= 0.08
            ? ` Für die Saison danach steht ein ${anteil(danach.factor) < 0 ? "Minus" : "Plus"} von rund ${Math.abs(anteil(danach.factor))} Prozent im Ausblick.`
            : "";
        const pointe = lage.w("Z45p", ["Dieselben Analysten haben sich schon öfter geirrt.", "Wer darauf wettet, tut es auf eigene Rechnung.", "Die Finanzabteilungen nicken und rechnen weiter.", "Prognose bleibt Prognose."]);
        return {
          titel: [titel],
          text: [satz`${jetztSatz} ${ausblick}${spaeter} ${pointe}`],
          funke: faktoren.slice(0, 5).map((f, i) => ({ marke: `S${lage.saison.nummer + i}`, wert: f.factor, schild: prozentZeichen(anteil(f.factor)), jetzt: i === 0 })),
        };
      },
    },
  ];
}

/** Z46 Gebiet der Woche: nur in Spielstaenden mit Auslandsligen. */
function z46(lage: Lage): Kandidat[] {
  const welt = weltKontinente(lage.saison.gameState);
  if (!welt.length) return [];
  const k = welt[(lage.nr + streu(lage.saison.saveId)) % welt.length]!;
  const liga = k.ligen[0]!;
  const { zeilen, gewertet } = weltTabelle(lage.saison.gameState, k.id, liga.stufe);
  const erster = zeilen[0];
  const anlass: Record<string, string> = {
    AUR: "In Aurelien wird die Krönung vorbereitet, und niemand redet von etwas anderem.",
    SOL: "In Solmara raucht der Vulkan. Gespielt wird trotzdem.",
    BRU: "In Brumeval ist Weinlese. Die Trainingszeiten haben sich entsprechend verschoben.",
    VES: "In Vesperia drückt die Sturmflut auf die Kaimauern. Die Fans kommen mit Gummistiefeln.",
  };
  return [
    {
      z: "Z46",
      rubrik: "Gebiet der Woche",
      plaetze: ["E"],
      punkte: 36,
      klubs: [],
      spieler: [],
      baue: () => ({
        titel: gewertet && erster ? satz`${k.name}: ${erster.name} an der Spitze der ${liga.name}.` : satz`Blick nach ${k.name}.`,
        text: [satz`${anlass[k.id] ?? ""}`],
      }),
    },
  ];
}

/** Z53 Zahl der Woche: die auffaelligste Zahl des Spieltags. */
function z53(lage: Lage): Kandidat[] {
  const moeglich: Array<{ zahl: string; titel: string; text: Text }> = [];
  const glatt = lage.tag.paarungen.filter((p) => {
    const e = sortiert(p);
    return !e.gleich && e.pl === 0;
  }).length;
  if (glatt >= 2) moeglich.push({ zahl: String(glatt), titel: "Duelle ohne Gegenpunkt", text: satz`${Zahlwort(glatt)} Klubs gewannen an diesem Spieltag, ohne dem Gegner einen einzigen Punkt zu lassen.` });
  if (lage.tag.verletzte.length === 0) moeglich.push({ zahl: "0", titel: "Verletzte", text: satz`Kein einziger Ausfall in der Liga. Die Sanitäter haben Karten gespielt.` });
  const ungeschlagen = [...lage.saison.klubs.values()].filter((k) => {
    const v = verlauf(lage.saison, k.id, lage.nr);
    return v.length >= 3 && v.every((x) => x.ausgang !== "n");
  });
  if (ungeschlagen.length) moeglich.push({ zahl: String(ungeschlagen.length), titel: ungeschlagen.length === 1 ? "Klub ohne Niederlage" : "Klubs ohne Niederlage", text: ungeschlagen.length === 1 ? satz`Nur ${ungeschlagen[0]!.nom} ${ungeschlagen[0]!.v("hat", "haben")} in dieser Saison noch kein Duell verloren.` : satz`So viele Klubs haben in dieser Saison noch kein Duell verloren.` });
  const spitze = lage.tabelle[0];
  const ende = lage.tabelle[lage.tabelle.length - 1];
  if (spitze && ende) moeglich.push({ zahl: String(spitze.punkte - ende.punkte), titel: "Punkte zwischen oben und unten", text: satz`So weit liegen ${spitze.klub.nom} und ${ende.klub.nom} nach ${spieltagen(lage.nr)} auseinander.` });
  const einsaetze = new Set(lage.tag.auftritte.map((a) => a.spielerId)).size;
  if (einsaetze && !moeglich.length) moeglich.push({ zahl: String(einsaetze), titel: "Spieler im Einsatz", text: satz`So viele standen an diesem Spieltag für die ${lage.saison.klubs.size} Klubs auf dem Platz.` });
  if (!moeglich.length) return [];
  const m = moeglich[(streu(`${lage.saison.saveId}:Z53`) + lage.nr) % moeglich.length]!;
  return [
    {
      z: "Z53",
      rubrik: "Zahl der Woche",
      plaetze: ["F"],
      punkte: 36,
      klubs: [],
      spieler: [],
      baue: () => ({ titel: [m.titel], unter: [m.zahl], text: [m.text] }),
    },
  ];
}

/** Z56 Leserbrief vom Fanblock eines Klubs der Menschen. */
function z56(lage: Lage): Kandidat[] {
  const menschen = lage.tabelle.filter((z) => z.klub.mensch);
  return menschen.map((z): Kandidat => {
    const K: Klub = z.klub;
    const brief = lage.w(
      `Z56:${K.id}`,
      {
        oben: ["Ich habe schon Urlaub für die Meisterfeier eingereicht. Mein Chef hat gelacht.", "Bitte jetzt nichts ändern, auch nicht die Socken.", "Ich behalte meine Dauerkarte. Wer lacht jetzt?", "Meine Stimme ist weg, mein Glaube nicht.", "Meine Familie fragt, warum ich so gut gelaunt bin. Ich sage nichts.", "Ich habe die Tabelle ausgedruckt und gerahmt.", "Bitte macht so weiter, ich habe gewettet.", "Früher habe ich gezittert, jetzt zittern die anderen."],
        mitte: ["Ich weiß nach jedem Spieltag weniger, was ich von uns halten soll.", "Wir sind auf Kurs. Ich wüsste nur gern, auf welchem.", "Ein Sieg mehr im Monat würde mein Herz schon beruhigen.", "Mein Nachbar hält zur Konkurrenz. Noch darf er das.", "Mittelfeld ist auch eine Meinung.", "Ich nehme, was kommt, und hoffe auf mehr.", "Zwei gute Abende, und ich bestelle das Trikot.", "Ich bleibe zuversichtlich, rein vorsorglich."],
        unten: ["Ich gehe trotzdem hin. Jemand muss es ja tun.", "Die Wurst im Stadion ist in Form. Immerhin.", "Liebe Mannschaft, ich bin nicht wütend, nur sehr laut.", "Nächste Saison wird alles besser. Das sage ich schon in dieser.", "Ich habe schon Schlimmeres gesehen, nur nicht oft.", "Mein Arzt rät zu einer anderen Sportart. Ich bleibe.", "Kopf hoch, sonst seht ihr den Ball nicht.", "Wir sind nicht unten, wir holen nur Schwung."],
      }[zone(lage, z.rang)],
    );
    return {
      z: "Z56",
      rubrik: "Leserbrief",
      plaetze: ["G"],
      punkte: 24 + naehe(lage, K.id),
      klubs: [K.id],
      spieler: [],
      baue: () => ({ titel: [`„${brief}“`], text: [satz`Aus der Fankurve ${K.bei}.`] }),
    };
  });
}

/** Z59 Rangliste: beste fuenf der Saison nach PP bzw. beste Einzelwertungen, immer im Wechsel. */
function z59(lage: Lage): Kandidat[] {
  const nachPp = summeJeSpieler(lage, false).slice(0, 5);
  if (!nachPp.length) return [];
  return [
    {
      z: "Z59",
      rubrik: "Rangliste",
      plaetze: ["F"],
      punkte: 40,
      klubs: [],
      spieler: [],
      baue: () => ({
        titel: satz`Die besten fünf nach PP`,
        text: [],
        liste: {
          zeilen: nachPp.map((e) => ({ name: e.spieler.n, zusatz: klub(lage, e.klubId).n, wert: zahl(e.pp) })),
          fuss: `PP aus ${spieltagen(lage.nr)} zusammengezählt.`,
        },
      }),
    },
  ];
}

export function buntKandidaten(lage: Lage): Kandidat[] {
  return [z31, z32, z39, z45, z46, z53, z56, z59].flatMap((f) => f(lage));
}

/**
 * Z57 Kleinanzeige: greift eine Meldung DIESER Ausgabe auf, sonst eine allgemeine Anzeige. Dieselbe Anzeige steht fruehestens
 * nach acht Ausgaben wieder da; ist alles verbraucht, gibt es keine.
 */
export function z57(lage: Lage, gewaehlt: ReadonlyMap<string, readonly string[]>): Kandidat | null {
  type Anzeige = [titel: string, text: Text];
  const passend: Anzeige[] = [];
  const von = (z: string) => {
    const id = gewaehlt.get(z)?.[0];
    return id ? (lage.saison.klubs.get(id) ?? null) : null;
  };
  const k39 = von("Z39");
  if (k39) passend.push(["Spruchband abzugeben", satz`Einmal benutzt, Farbe hält. Abholung in der Kurve ${k39.bei}.`]);
  const k02 = von("Z02");
  if (k02) passend.push(["Biete Trost, suche Punkte", satz`Zuschriften bitte an ${k02.akk}.`]);
  const k04 = von("Z04");
  if (k04) passend.push(["Wettschein abzugeben", satz`Leider falsch ausgefüllt. Wer auf ${k04.akk} gesetzt hat, braucht ihn nicht.`]);
  const allgemein: Anzeige[] = [
    ["Schiedsrichter gesucht", satz`Fester Stand erwünscht. Geboten werden regelmäßige Arbeit und gelegentlich Deckung.`],
    ["Tribünenplatz abzugeben", satz`Freie Sicht auf die Trainerbank und alle Ausraster.`],
    ["Tagesform entlaufen", satz`Zuletzt vor zwei Spieltagen gesehen. Finderlohn.`],
    ["Gesang für Fankurven", satz`Unterricht mit Gruppenrabatt ab zweitausend Kehlen.`],
    ["Verbandskasten, kaum gebraucht", satz`Fast vollständig. Nur die Pflaster sind aus.`],
    ["Zeugwart sucht Socken", satz`Linke bevorzugt. Rechte sind genug da.`],
    ["Maskottchen in Teilzeit", satz`Kostüm vorhanden, riecht nach Erfahrung.`],
    ["Taktiktafel mit Magneten", satz`Drei Magnete fehlen, der Plan war ohnehin anders.`],
    ["Eistonne zu vermieten", satz`Kalt, ehrlich und ohne Rückfragen.`],
    ["Trainer für gute Laune", satz`Auch für schwere Fälle. Erste Stunde im Regen.`],
  ];
  const start = streu(`${lage.saison.saveId}:Z57`) + lage.nr;
  const gedreht = allgemein.map((_, i) => allgemein[(start + i) % allgemein.length]!);
  const reihe = lage.nr % 3 !== 0 ? [...passend, ...gedreht] : [...gedreht, ...passend];
  const frei = reihe.find(([titel]) => !lage.vorher8.texte.some((t) => t.includes(titel)));
  if (!frei) return null;
  const [titel, text] = frei;
  return {
    z: "Z57",
    rubrik: "Kleinanzeige",
    plaetze: ["G"],
    punkte: 24,
    klubs: [],
    spieler: [],
    baue: () => ({ titel: [titel], text: [text] }),
  };
}
