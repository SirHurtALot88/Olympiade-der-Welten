/**
 * DIE FAKTEN JE MELDUNG (02.01., Teil 1 des neuen Arenaboten): eine saubere Liste, die spaeter der Textschreiber bekommt.
 * Nur oeffentliche Werte (Tabelle, Ergebnisse, PP, Einsaetze, Abloese): keine Kassen, Gehaelter, Moral oder Staerken.
 */
import { einordneSpieler } from "@/lib/zeitung/einordnung";
import type { Saison, Tag, Rangzeile } from "@/lib/zeitung/lage";
import { klartext, zahl } from "@/lib/zeitung/sprache";
import type { Fakt, Meldung } from "@/lib/zeitung/typen";

export function faktenZu(
  m: Meldung,
  saison: Saison,
  tag: Tag,
  tabellen: { jetzt: Rangzeile[]; vorher: Rangzeile[] | null; andere: Rangzeile[] },
): Fakt[] {
  const aus: Fakt[] = [
    { feld: "Baustein", wert: m.z },
    { feld: "Rubrik", wert: m.rubrik },
    { feld: "Spieltag", wert: `${tag.nr} (${tag.disziplinen.map((d) => saison.disziplinName(d).name).join(" und ")})` },
    ...(m.fakten ?? []),
  ];
  for (const id of [...new Set(m.klubs)]) {
    const z = tabellen.jetzt.find((x) => x.klub.id === id) ?? tabellen.andere.find((x) => x.klub.id === id);
    if (!z) continue;
    const vorher = tabellen.vorher?.find((x) => x.klub.id === id);
    const duell = tag.paarungen.find((p) => p.a === id || p.b === id);
    const gegnerId = duell ? (duell.a === id ? duell.b : duell.a) : null;
    const gegner = gegnerId ? (saison.klubs.get(gegnerId) ?? saison.andere.get(gegnerId))?.name : null;
    const stand = duell ? (duell.a === id ? [duell.punkteA, duell.punkteB] : [duell.punkteB, duell.punkteA]) : null;
    aus.push({
      feld: `Klub ${z.klub.name}`,
      wert: [
        `Platz ${z.rang} von ${(tabellen.jetzt.includes(z) ? tabellen.jetzt : tabellen.andere).length}`,
        ...(vorher && vorher.rang !== z.rang ? [`vorher Platz ${vorher.rang}`] : []),
        `${zahl(z.punkte)} Punkte`,
        ...(gegner && stand ? [`heute ${zahl(stand[0]!)}:${zahl(stand[1]!)} gegen ${gegner}`] : []),
      ].join(", "),
    });
  }
  const ausfall = /Verletzung/.test(m.rubrik);
  // Beim Wechsel und Geruecht: was jeder am besten kann, damit der Text das Warum nennen kann.
  const markt = /Transfer|Fortsetzung|Gerücht|erwartet|Fenster/.test(m.rubrik);
  const staerkste = (id: string) => {
    const d = einordneSpieler(saison, id, tag.nr)?.staerksteDisziplin;
    return d ? [`stärkste Disziplin ${saison.disziplinName(d.id).name} ${zahl(d.pp)} PP`] : [];
  };
  for (const id of [...new Set(m.spieler)]) {
    const p = saison.spieler(id);
    if (!p) continue;
    const heute = tag.alleAuftritte.filter((a) => a.spielerId === id);
    const bisher = saison.tage.filter((t) => t.nr <= tag.nr).flatMap((t) => t.alleAuftritte.filter((a) => a.spielerId === id));
    const klubId = bisher[bisher.length - 1]?.klubId ?? p.klubId;
    const klubName = (saison.klubs.get(klubId) ?? saison.andere.get(klubId))?.name;
    aus.push({
      feld: `Spieler ${p.name}`,
      wert: [
        ...(klubName ? [klubName] : []),
        // Beim Ausfall zaehlt die Folge (Fakt „Folge“), nicht die Ausbeute.
        ...(heute.length && !ausfall ? [`heute ${heute.map((a) => `${saison.disziplinName(a.disziplinId).name} ${zahl(a.pp)} PP`).join(" und ")}`] : []),
        ...(bisher.length && !ausfall ? [`Saison ${zahl(bisher.reduce((s, a) => s + a.pp, 0))} PP in ${bisher.length} Einsätzen`] : []),
        ...(markt ? staerkste(id) : []),
      ].join(", "),
    });
  }
  // Anlass eines Geruechts: die Disziplin, fuer die der KI-Klub den Spieler will (nur KI-Plaene, nie die Liste eines Menschen).
  if (m.z === "Z31" || m.z === "K17") {
    const wunsch = (saison.gameState.seasonState.transferWishlist ?? []).find((w) => w.teamId === m.klubs[0] && w.playerId === m.spieler[0] && w.ki?.disziplinId);
    const klubName = (saison.klubs.get(m.klubs[0]!) ?? saison.andere.get(m.klubs[0]!))?.name;
    if (wunsch && klubName) aus.push({ feld: "Anlass", wert: `${klubName} suchen Verstärkung in ${saison.disziplinName(wunsch.ki!.disziplinId!).name}` });
  }
  // Wo die Meldung den Ersatz schon selbst nennt („Nächster Mann“), nicht noch einmal.
  if (ausfall && !aus.some((f) => f.feld === "Nächster Mann")) {
    for (const id of [...new Set(m.spieler)]) {
      const e = einordneSpieler(saison, id, tag.nr);
      if (!e) continue;
      const ersatz = e.ersatzId ? saison.spieler(e.ersatzId) : null;
      const folge = [
        ...(e.staerksteDisziplin ? [`fehlt vor allem in ${saison.disziplinName(e.staerksteDisziplin.id).name}`] : []),
        ...(ersatz ? [`am ehesten springt ${ersatz.name} ein`] : []),
      ];
      if (folge.length) aus.push({ feld: "Folge", wert: folge.join(", ") });
    }
  }
  if (m.lore) aus.push({ feld: "Zur Person", wert: klartext(m.lore) });
  // Die heutigen Vorlagensaetze als Beleg, was schon dasteht.
  aus.push({ feld: "Bisherige Fassung", wert: [m.titel, ...m.text].map(klartext).join(" ") });
  return aus;
}
