/**
 * DIE SPIELTAGSWERTUNG IN SÄTZEN (Chris 22.12., Mockup spieltagswertung-22-12): Fazit, Schlagzeile, wichtige Ergebnisse, Auf- und
 * Absteiger, „Was der Spieltag für dich heißt“. Reine Funktionen über gebuchte Werte, keine Wertung. Nichts hier braucht Eignung.
 */

export type KurzAusgang = "s" | "u" | "n";

/** Eine Disziplin eines Teams, aus seiner Sicht. */
export type KurzSeite = {
  /** Ergebnis als Text (Punkte, Zeit, Besiegte); `null`, wenn keins gebucht ist. */
  eigen: string | null;
  gegen: string | null;
  ausgang: KurzAusgang | null;
  /** Vierergruppe: Platz; `null` bei Duellen. */
  platz: number | null;
  /**
   * Gebuchter Unterschied als Anteil der größeren Zahl (77 : 76 → 0,013; 5 : 1 → 0,8), für „knappstes“ und „klarstes“ Spiel: so sind
   * Disziplinen mit verschiedenen Maßen vergleichbar. `null` ohne Unterschied.
   */
  abstand: number | null;
  /** Der Unterschied ohne Vorzeichen, wie er gezeigt wird („7 Punkte“, „1:29,7“). */
  abstandText: string | null;
};

export type KurzTeam = {
  teamId: string;
  name: string;
  /** Platz nach dem Spieltag; `null`, solange er noch gerechnet wird. */
  rang: number | null;
  /** Platz vor dem Spieltag. */
  vor: number | null;
  punkte: number | null;
  vorPunkte: number | null;
  /** Punkte an diesem Spieltag. */
  heute: number;
  d: [KurzSeite, KurzSeite];
};

export type KurzDisziplin = { name: string; slots: number; siegPunkte: number };

export type KurzPaar = { heim: KurzTeam; gast: KurzTeam };

export const kommaZahl = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");
export const punkteWort = (n: number) => (n === 1 ? "1 Punkt" : `${kommaZahl(n)} Punkte`);

/** Gewonnene Plätze; `null`, solange einer der beiden fehlt. */
export function bewegung(t: Pick<KurzTeam, "rang" | "vor">): number | null {
  return t.rang != null && t.vor != null ? t.vor - t.rang : null;
}

export function fazit(t: Pick<KurzTeam, "d">, namen: readonly string[] = []): string {
  const n = (a: KurzAusgang) => t.d.filter((s) => s.ausgang === a).length;
  const s = n("s");
  const u = n("u");
  const v = n("n");
  // Mit Gruppenplatz steht je Teil die Disziplin dabei, sonst läse sich „Platz 3“ wie der Tabellenplatz.
  if (namen.length === 2 && t.d.some((x) => x.platz != null)) {
    const wort = { s: "Sieg", u: "Remis", n: "Niederlage" } as const;
    return t.d
      .flatMap((x, i) => (x.platz != null ? [`Platz ${x.platz} in ${namen[i]}`] : x.ausgang ? [`${wort[x.ausgang]} in ${namen[i]}`] : []))
      .join(", ");
  }
  if (s + u + v < 2) {
    const plaetze = t.d.flatMap((x) => (x.platz != null ? [`Platz ${x.platz}`] : []));
    return plaetze.length ? plaetze.join(" und ") : s ? "Ein Sieg" : v ? "Eine Niederlage" : "Dein Spieltag";
  }
  if (s === 2) return "Zwei Siege";
  if (v === 2) return "Zwei Niederlagen";
  if (u === 2) return "Zwei Remis";
  if (s && v) return "Ein Sieg, eine Niederlage";
  if (s) return "Ein Sieg, ein Remis";
  return "Ein Remis, eine Niederlage";
}

/** Der eine Satz „An der Spitze“. `maxPunkte` = beide Disziplinen gewonnen. */
export function schlagzeile(liga: KurzTeam[], maxPunkte: number): string {
  const n = liga.filter((t) => t.rang != null).sort((a, b) => a.rang! - b.rang!);
  const [a, b] = n;
  if (!a || !b || a.punkte == null || b.punkte == null) return "Die Tabelle wird gerechnet.";
  const lead = a.punkte - b.punkte;
  const vorher = liga.filter((t) => t.vor != null && t.vorPunkte != null).sort((x, y) => x.vor! - y.vor!);
  const leadVor = vorher.length > 1 ? vorher[0]!.vorPunkte! - vorher[1]!.vorPunkte! : null;
  const beide = a.heute >= maxPunkte ? " gewinnt beide Spiele und" : "";
  if (a.vor != null && a.vor !== 1) {
    return `${a.name}${beide} springt von Platz ${a.vor} an die Spitze${lead > 0 ? `, ${punkteWort(lead)} vor ${b.name}.` : `, punktgleich mit ${b.name}.`}`;
  }
  if (leadVor != null && lead > leadVor) {
    return `${a.name}${beide} setzt sich an der Spitze ab. Jetzt ${punkteWort(lead)} vor ${b.name}${leadVor === 0 ? ", vorher punktgleich." : `, vorher ${punkteWort(leadVor)}.`}`;
  }
  if (leadVor != null && lead < leadVor) {
    return lead > 0 ? `${a.name} bleibt vorn, aber der Vorsprung schmilzt. Nur noch ${punkteWort(lead)} vor ${b.name}.` : `${a.name} bleibt vorn, jetzt punktgleich mit ${b.name}.`;
  }
  return lead > 0 ? `${a.name} bleibt Tabellenführer, ${punkteWort(lead)} vor ${b.name}.` : `${a.name} bleibt Tabellenführer, punktgleich mit ${b.name}.`;
}

export type WichtigesErgebnis = KurzPaar & { art: "Spitzenspiel" | "Überraschung" | "Knappstes Spiel" | "Klarster Sieg" | "Erste Punkte"; satz: string };

const ARTEN: WichtigesErgebnis["art"][] = ["Spitzenspiel", "Überraschung", "Knappstes Spiel", "Klarster Sieg", "Erste Punkte"];

/** Bis zu fünf Ergebnisse der anderen Begegnungen, jedes höchstens einmal. */
export function wichtigeErgebnisse(paare: KurzPaar[], disziplinen: [KurzDisziplin, KurzDisziplin]): WichtigesErgebnis[] {
  const frei = new Set(paare);
  const aus: WichtigesErgebnis[] = [];
  const nimm = (p: KurzPaar, art: WichtigesErgebnis["art"], satz: string) => {
    frei.delete(p);
    aus.push({ ...p, art, satz });
  };
  const beste = (wert: (p: KurzPaar) => number | null): [number, KurzPaar] | null => {
    let out: [number, KurzPaar] | null = null;
    for (const p of frei) {
      const w = wert(p);
      if (w != null && (out == null || w > out[0])) out = [w, p];
    }
    return out;
  };
  const erste = (t: KurzTeam) => t.vorPunkte === 0 && t.heute > 0;
  const x1 = beste((p) => (erste(p.heim) || erste(p.gast) ? 1 : null));
  if (x1) nimm(x1[1], "Erste Punkte", `${(erste(x1[1].heim) ? x1[1].heim : x1[1].gast).name} holt die ersten Punkte der Saison.`);
  // Knapp und klar zählen BEIDE Disziplinen (Chris 25.12.: 77 : 76 im Fechten ist knapper als 5 : 1 im Wettessen).
  const duellMit = (p: KurzPaar, besser: (a: number, b: number) => boolean): { i: 0 | 1; a: number } | null => {
    let out: { i: 0 | 1; a: number } | null = null;
    for (const i of [0, 1] as const) {
      const a = p.heim.d[i].abstand;
      if (a != null && a > 0 && (out == null || besser(a, out.a))) out = { i, a };
    }
    return out;
  };
  const knappstes = (p: KurzPaar) => duellMit(p, (a, b) => a < b);
  const klarstes = (p: KurzPaar) => duellMit(p, (a, b) => a > b);
  const knapp = beste((p) => {
    const d = knappstes(p);
    return d ? -d.a : null;
  });
  if (knapp) {
    const { i } = knappstes(knapp[1])!;
    const d = disziplinen[i];
    nimm(knapp[1], "Knappstes Spiel", `Abstand im ${d.name} nur ${knapp[1].heim.d[i].abstandText}, daran hängen ${d.siegPunkte} Tabellenpunkte.`);
  }
  const spitze = beste((p) => (p.heim.vor != null && p.gast.vor != null ? -(p.heim.vor + p.gast.vor) : null));
  if (spitze) {
    const { heim, gast } = spitze[1];
    const max = disziplinen[0].siegPunkte + disziplinen[1].siegPunkte;
    const wer = heim.heute >= max ? `${heim.name} gewinnt beide Spiele.` : gast.heute >= max ? `${gast.name} gewinnt beide Spiele.` : heim.heute > 0 && gast.heute > 0 ? "Jeder nimmt Punkte mit." : "";
    nimm(spitze[1], "Spitzenspiel", `Platz ${Math.min(heim.vor!, gast.vor!)} gegen Platz ${Math.max(heim.vor!, gast.vor!)}. ${wer}`.trim());
  }
  const sieger = (p: KurzPaar) => (p.heim.heute > p.gast.heute ? { w: p.heim, l: p.gast } : p.gast.heute > p.heim.heute ? { w: p.gast, l: p.heim } : null);
  const ueber = beste((p) => {
    const s = sieger(p);
    return s && s.w.vor != null && s.l.vor != null && s.w.vor > s.l.vor ? (s.w.vor - s.l.vor) * (s.w.heute - s.l.heute) : null;
  });
  if (ueber) {
    const s = sieger(ueber[1])!;
    nimm(ueber[1], "Überraschung", `${s.w.name} stand auf Platz ${s.w.vor}, ${s.l.name} auf Platz ${s.l.vor}.`);
  }
  const klar = beste((p) => klarstes(p)?.a ?? null);
  if (klar) {
    const { i } = klarstes(klar[1])!;
    nimm(klar[1], "Klarster Sieg", `Größter Vorsprung des Spieltags im ${disziplinen[i].name}: ${klar[1].heim.d[i].abstandText}.`);
  }
  return aus.sort((a, b) => ARTEN.indexOf(a.art) - ARTEN.indexOf(b.art));
}

export function aufUndAbsteiger(liga: KurzTeam[], anzahl = 3): { auf: KurzTeam[]; ab: KurzTeam[] } {
  const mit = liga.filter((t) => bewegung(t) != null);
  const auf = mit.filter((t) => bewegung(t)! > 0).sort((a, b) => bewegung(b)! - bewegung(a)! || a.rang! - b.rang!);
  const ab = mit.filter((t) => bewegung(t)! < 0).sort((a, b) => bewegung(a)! - bewegung(b)! || a.rang! - b.rang!);
  return { auf: auf.slice(0, anzahl), ab: ab.slice(0, anzahl) };
}

/** Die Zonen der eigenen Liga (dieselben Grenzen wie der Saisonstand). `null`, wo es keine gibt. */
export type KurzZonen = {
  /** Erster Abstiegsplatz (ab hier Abstieg). */
  abstiegVon: number | null;
  /** Letzter Aufstiegsplatz. */
  aufstiegBis: number | null;
  /** Playoff-Plätze. */
  playoff: [number, number] | null;
};

/** „Was der Spieltag für dich heißt“: höchstens vier Sätze. */
export function saetzeFuer(ich: KurzTeam, liga: KurzTeam[], disziplinen: [KurzDisziplin, KurzDisziplin], zonen: KurzZonen): string[] {
  const S: string[] = [];
  ich.d.forEach((s, i) => {
    const d = disziplinen[i]!;
    if (s.ausgang === "n") S.push(`${d.name} verloren: ein Sieg hätte **${punkteWort(d.siegPunkte)}** gebracht${d.siegPunkte >= 3 ? ` (Disziplin mit ${d.slots} Spielern)` : ""}.`);
  });
  if (ich.rang == null || ich.vor == null || ich.punkte == null) return [...S, "Dein Platz steht fest, sobald beide Disziplinen gebucht sind."];
  const andere = liga.filter((t) => t.teamId !== ich.teamId && t.rang != null && t.vor != null && t.punkte != null).sort((a, b) => a.rang! - b.rang!);
  const vorbei = andere.filter((t) => t.vor! > ich.vor! && t.rang! < ich.rang!);
  const ueberholt = andere.filter((t) => t.vor! < ich.vor! && t.rang! > ich.rang!);
  const liste = (a: KurzTeam[]) => (a.length > 3 ? `${a.slice(0, 3).map((t) => t.name).join(", ")} und ${a.length - 3} weitere` : a.map((t) => t.name).join(", "));
  if (vorbei.length) S.push(`An dir vorbeigezogen: **${liste(vorbei)}**.`);
  if (ueberholt.length) S.push(`Du hast überholt: **${liste(ueberholt)}**.`);
  const drueber = andere.filter((t) => t.rang! < ich.rang! && t.punkte! > ich.punkte!).pop();
  if (drueber) S.push(`Bis Platz ${drueber.rang} (${drueber.name}) fehlt **${punkteWort(drueber.punkte! - ich.punkte)}**.`);
  const platz = (r: number) => andere.find((t) => t.rang === r) ?? null;
  if (zonen.abstiegVon != null) {
    const erster = platz(zonen.abstiegVon);
    if (ich.rang >= zonen.abstiegVon) S.push("Du stehst auf einem Abstiegsplatz.");
    else if (zonen.playoff && ich.rang >= zonen.playoff[0]) S.push("Du stehst auf einem Playoff-Platz.");
    else if (erster) S.push(`Vorsprung auf den ersten Abstiegsplatz: **${punkteWort(ich.punkte - erster.punkte!)}**.`);
  } else if (zonen.aufstiegBis != null) {
    const letzter = platz(zonen.aufstiegBis);
    if (ich.rang <= zonen.aufstiegBis) S.push("Du stehst auf einem Aufstiegsplatz.");
    else if (zonen.playoff && ich.rang <= zonen.playoff[1]) S.push("Du stehst auf einem Playoff-Platz.");
    else if (letzter) S.push(`Bis zum Aufstiegsplatz ${zonen.aufstiegBis} fehlen **${punkteWort(letzter.punkte! - ich.punkte)}**.`);
  }
  return S.slice(0, 5);
}

/** „Du hast eine Pluskarte gelegt, der Gegner keine Formkarte.“ In Gruppen steht statt „der Gegner“ der Teamname. */
export function kartenSatzKurz(ich: Array<{ wert: number }>, gegner: Array<{ wert: number }>, gegnerName?: string | null): string {
  const wort = (k: Array<{ wert: number }>) =>
    k.length === 0 ? "keine Formkarte" : k.length === 1 ? (k[0]!.wert > 0 ? "eine Pluskarte" : "eine Minuskarte") : k.every((c) => c.wert > 0) ? "zwei Pluskarten" : k.every((c) => c.wert < 0) ? "zwei Minuskarten" : "zwei Formkarten";
  return `Du hast ${wort(ich)} gelegt, ${gegnerName || "der Gegner"} ${wort(gegner)}.`;
}
