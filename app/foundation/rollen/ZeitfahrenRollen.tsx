"use client";

/** Time-Trial-Inhalte fuer den allgemeinen Rollen-Bildschirm (02.01.): Etappen, Werte, Rollen, Helfer-Ziele. Rechnung: `lib/rollen/time-trial.ts` (dieselbe wie die Arena). */
import { useState } from "react";

import RollenBildschirm, { type RollenKarte } from "./RollenBildschirm";
import type { GameState } from "@/lib/data/olyDataTypes";
import { rollenZeichen, type RollenWahlen } from "@/lib/rollen/rollen-plan";
import {
  ZF_ETAPPENPUNKTE,
  ZF_GRUNDTAKTIKEN,
  ZF_ROLLEN,
  istGrundtaktik,
  loeseRollenPlan,
  zfMitmachWort,
  zfFolgtChance,
  zfUrteil,
  zfBalken,
  zfHelferKann,
  type ZfFahrer,
} from "@/lib/rollen/time-trial";
import { zfSatz } from "@/lib/rollen/time-trial-saetze";
import { zfFahrerVon } from "@/lib/rollen/time-trial-fahrer";
import { rennRollenFuer } from "@/lib/resolve/renn-rollen";
import { zeitfahrenRundfahrtSatzFuer, type RundfahrtSatz } from "@/lib/resolve/zeitfahren-rundfahrt";

export type ZeitfahrenRollenFahrer = { activePlayerId: string; name: string; portraitUrl?: string | null; kapitaen?: boolean };

/** Nur unter dem Stempel und im Team-Rennen der Rundfahrt; sonst `null` (kein Knopf). */
export function zeitfahrenRollenSatz(gameState: GameState | null | undefined, matchdayId: string): RundfahrtSatz | null {
  if (!gameState || rennRollenFuer(gameState, matchdayId) !== "neu") return null;
  const satz = zeitfahrenRundfahrtSatzFuer(gameState, matchdayId);
  return satz && satz.etappen[0].modus === "team" ? satz : null;
}

const TYP_NAME: Record<string, string> = { flach: "Flach", bergig: "Berg", kopfstein: "Kopfstein", dirt: "Dirt", klassisch: "Klassisch" };
const GEBIET_NAME: Record<string, string> = { hoellenschlund: "Höllenschlund", frostpass: "Frostpass", wuestenpfad: "Wüstenpfad", moorwald: "Moorwald" };
const PROFIL: Record<string, string> = {
  flach: "0,26 40,25 80,25.5 120,25 160,24 200,23",
  klassisch: "0,26 40,22 80,24 120,18 160,21 200,19",
  kopfstein: "0,25 30,23 60,25 90,22 120,24 150,21 200,22",
  dirt: "0,26 30,23 60,24 100,18 140,22 170,23 200,22",
  bergig: "0,32 30,28 55,10 80,26 110,27 150,22 200,2",
};
const FARBE: Record<string, string> = { flach: "#6fa8ff", klassisch: "#b8c2da", kopfstein: "#c9a4ff", dirt: "#e0a55f", bergig: "#f0746a" };
/** Welche Balken bei einer Etappe zaehlen (dieselben Namen wie in `PASST_ZU`). */
const BALKEN_BEI: Record<string, string[]> = { flach: ["sprinter", "helfer"], bergig: ["bergfahrer"], kopfstein: ["spezialist", "helfer"], dirt: ["spezialist", "helfer"], klassisch: [] };
const PASST_ZU: Record<string, string> = { flach: "Sprinter, Helfer", bergig: "Bergfahrer, Kapitän", kopfstein: "Spezialist, Helfer", dirt: "Spezialist, Helfer", klassisch: "jeder nach Stärke" };

type Props = {
  gameState: GameState;
  matchdayId: string;
  teamName: string;
  gegnerName: string | null;
  logoUrl?: string | null;
  fahrer: ZeitfahrenRollenFahrer[];
  rollen: RollenWahlen | null | undefined;
  grundtaktik: string | null | undefined;
  onAendern: (rollen: RollenWahlen, grundtaktik: string) => void;
  gesperrt?: boolean;
  onSchliessen: () => void;
};

export default function ZeitfahrenRollen(props: Props) {
  const taktik = istGrundtaktik(props.grundtaktik) ? props.grundtaktik : "kapitaen";
  const [satz] = useState(() => zeitfahrenRollenSatz(props.gameState, props.matchdayId));
  const [etappe, setEtappe] = useState<number | null>(null);
  const feld = (satz?.etappen ?? []).filter((e) => e.art !== "zeitfahren");
  const belaege = [...new Set(feld.map((e) => e.typ).filter((t) => t === "kopfstein" || t === "dirt"))].map((t) => TYP_NAME[t]);
  const gewaehlt = etappe == null ? null : satz?.etappen[etappe];
  const hell = gewaehlt && gewaehlt.art !== "zeitfahren" ? BALKEN_BEI[gewaehlt.typ] ?? [] : [];

  const spielerVon = new Map(props.gameState.players.map((p) => [p.id, p] as const));
  const kaderZeile = new Map(props.gameState.rosters.map((z) => [z.id, z.playerId]));
  const zeilen = props.fahrer.flatMap((f) => {
    const player = spielerVon.get(kaderZeile.get(f.activePlayerId) ?? f.activePlayerId);
    if (!player) return [];
    const fahrer: ZfFahrer = { ...zfFahrerVon(player, { kapitaen: f.kapitaen }), id: f.activePlayerId, name: f.name };
    return [{ ...f, fahrer }];
  });
  const alle = zeilen.map((z) => z.fahrer);
  const wahlen = props.rollen ?? {};
  const plan = loeseRollenPlan(alle, taktik, wahlen);
  const nameVon = new Map(zeilen.map((z) => [z.activePlayerId, z.name] as const));
  const bildVon = new Map(zeilen.map((z) => [z.activePlayerId, z.portraitUrl ?? null] as const));
  const kapId = alle.find((f) => plan[f.id]?.rolle === "kapitaen")?.id ?? null;

  const karten: RollenKarte[] = zeilen.map(({ activePlayerId: id, name, portraitUrl, fahrer }) => {
    const p = plan[id]!;
    const rolle = ZF_ROLLEN.find((r) => r.id === p.rolle) ?? ZF_ROLLEN[ZF_ROLLEN.length - 1]!;
    const chance = zfFolgtChance(fahrer.teamgeist, fahrer.profi);
    const helfer = alle.filter((f) => plan[f.id]?.rolle === "helfer" && plan[f.id]?.fuer === id);
    const reihen: RollenKarte["reihen"] = [];
    if (p.rolle === "helfer") {
      reihen.push({
        schluessel: "fuer",
        titel: "Helfer für wen?",
        ziele: alle
          .filter((f) => f.id !== id && plan[f.id]?.rolle !== "helfer")
          .filter((f) => f.id === kapId || plan[f.id]?.rolle === "bergfahrer" || plan[f.id]?.rolle === "sprinter" || f.id === p.fuer)
          .map((f) => ({ id: f.id, name: f.id === kapId ? "Kapitän" : ZF_ROLLEN.find((r) => r.id === plan[f.id]!.rolle)?.name ?? f.name, portraitUrl: bildVon.get(f.id), aktiv: f.id === p.fuer })),
      });
    } else {
      if (helfer.length > 0) {
        reihen.push({ schluessel: "hilfe", titel: "Hilfe von", nurAnzeige: true, ziele: helfer.map((f) => ({ id: f.id, name: f.name, portraitUrl: bildVon.get(f.id), aktiv: true })) });
      }
      const mit = alle.filter((f) => f.id !== id && plan[f.id]?.rolle === "ausreisser");
      reihen.push({
        schluessel: "gehtMit",
        titel: "Wenn ein Gegner ausreißt",
        ziele: [
          { id: "gegner", name: "» Mitgehen", aktiv: p.gehtMit === "gegner", tipp: "Springt hinterher. Bringt: kein Vorsprung für den Gegner. Kostet: Puste." },
          { id: "luecke", name: "⇥ Lücke schließen", aktiv: false, aus: true, tipp: "Macht das Feld schnell, bis der Ausreißer gestellt ist. Noch nicht im Rennen." },
          { id: "niemand", name: "‖ Ruhig bleiben", aktiv: !p.gehtMit, tipp: "Fährt den eigenen Plan. Bringt: Puste gespart. Kostet: der Ausreißer kann wegkommen." },
        ],
      });
      if (mit.length > 0) {
        reihen.push({ schluessel: "gehtMit", titel: "Mit eigenem Ausreißer mitgehen", ziele: mit.map((f) => ({ id: f.id, name: f.name, portraitUrl: bildVon.get(f.id), aktiv: p.gehtMit === f.id })) });
      }
    }
    const satz = zfSatz(fahrer, p.rolle, alle.find((f) => f.id === p.fuer), helfer.length > 0, !alle.some((h) => zfHelferKann(h, fahrer)));
    const mitmachen = zfMitmachWort(chance);
    return {
      id,
      name,
      portraitUrl,
      rolle,
      zeichen: rollenZeichen(zfUrteil(fahrer, p.rolle, plan, alle)),
      eigene: Boolean(wahlen[id]),
      faehigkeiten: (["bergfahrer", "sprinter", "spezialist", "helfer"] as const)
        .filter((b) => b !== "spezialist" || belaege.length > 0)
        .map((b) => {
          const def = ZF_ROLLEN.find((r) => r.id === b)!;
          const zielName = nameVon.get(p.rolle === "helfer" && p.fuer ? p.fuer : kapId ?? "") ?? nameVon.get([...alle].filter((f) => f.id !== id).sort((a, b) => b.eignung - a.eignung)[0]?.id ?? "") ?? "den Kapitän";
          const erklaerung = {
            bergfahrer: "Aus Tempo, Ausdauer, Intelligenz und Geschick. Zählt beim Angriff am Anstieg.",
            sprinter: "Aus Tempo, Kraft, Geschick und Aufmerksamkeit. Zählt im Schlusssprint.",
            spezialist: `Aus Aufmerksamkeit, Geschick, Ausdauer und Intelligenz. Zählt beim Angriff auf ${belaege.join(" und ")}.`,
            helfer: id === kapId && p.rolle !== "helfer"
              ? `Aus Teamgeist (${Math.round(fahrer.teamgeist)}) und Durchhalten.`
              : `Aus Teamgeist (${Math.round(fahrer.teamgeist)}) und Durchhalten. Dazu zählt, ob er schnell genug ist, um vor ${zielName} zu fahren.`,
          }[b];
          return { id: b, label: def.name, zeichen: def.zeichen, ...zfBalken(fahrer, b, plan, alle), hell: hell.includes(b), erklaerung };
        }),
      satz: satz.text,
      satzRot: satz.rot,
      optionen: ZF_ROLLEN.map((r) => {
        const roh = zfUrteil(fahrer, r.id, plan, alle);
        const keinBelag = r.id === "spezialist" && belaege.length === 0;
        const u = keinBelag ? { ...roh, koennen: "schlecht" as const, bedarf: 0 as const } : roh;
        const koennen = u.koennen === "gut" ? "gut" : u.koennen === "mittel" ? "geht" : "schwach";
        const zeilen = [
          r.id === "frei" ? "Entscheidet selbst." : keinBelag ? "Heute kein Pflaster und kein Dirt." : u.zuSchwach ? "Zu langsam für seinen Schützling." : `Können: ${koennen}.`,
          r.id === "helfer" ? `Macht er mit? ${mitmachen.text}.` : "",
          r.id === "kapitaen" && u.keiner ? "Kein Helfer hält mit." : r.id === "kapitaen" && u.ungern ? "Zu ungeduldig, fährt den Helfern davon." : "",
          u.bedarf > 0 ? "Fehlt dem Team noch." : u.bedarf < 0 ? "Ist schon besetzt." : "",
        ];
        return { rolle: r, zeichen: rollenZeichen(u), beiSpieler: zeilen.filter(Boolean).join(" ") };
      }),
      reihen,
    };
  });

  const aendere = (id: string, feld: "rolle" | "fuer" | "gehtMit", wert: string) => {
    const neu: RollenWahlen = { ...wahlen, [id]: { ...(wahlen[id] ?? {}), [feld]: wert } };
    props.onAendern(neu, taktik);
  };

  const punkte = ZF_ETAPPENPUNKTE[alle.length * 2];
  return (
    <RollenBildschirm
      ueberzeile="Taktik · Time Trial · Team-Rennen"
      titel={props.gegnerName ? `${props.teamName} gegen ${props.gegnerName}` : props.teamName}
      logoUrl={props.logoUrl}
      strecken={(satz?.etappen ?? []).map((e, i) => (
        <div key={i} className={`rl-etappe${etappe === i ? " is-an" : ""}`} onMouseEnter={() => setEtappe(i)} onMouseLeave={() => setEtappe(null)}>
          <div>
            <small>Etappe {i + 1}</small>
            <b>{e.art === "zeitfahren" ? "Zeitfahren" : TYP_NAME[e.typ]}</b>
            <span>{e.art === "zeitfahren" ? "jeder allein, keine Helfer" : PASST_ZU[e.typ]}</span>
          </div>
          <div>
            <em>{GEBIET_NAME[e.gebiet]}</em>
            <svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={`0,34 ${PROFIL[e.typ]} 200,34`} fill={FARBE[e.typ]} opacity="0.2" />
              <polyline points={PROFIL[e.typ]} fill="none" stroke={FARBE[e.typ]} strokeWidth="2" />
            </svg>
          </div>
        </div>
      ))}
      grundtaktiken={ZF_GRUNDTAKTIKEN}
      grundtaktik={taktik}
      onGrundtaktik={(g) => props.onAendern({}, g)}
      karten={karten}
      onRolle={(id, rolle) => aendere(id, "rolle", rolle)}
      onZiel={(id, reihe, ziel) => aendere(id, reihe === "fuer" ? "fuer" : "gehtMit", ziel)}
      onZuruecksetzen={() => props.onAendern({}, taktik)}
      gesperrt={props.gesperrt}
      onSchliessen={props.onSchliessen}
      fuss={
        punkte ? (
          <>
            <small>Punkte je Etappe</small>
            {punkte.map((p, i) => (
              <span key={i} className="rl-punkt">{i + 1}. <b>{p}</b></span>
            ))}
            <span>Vorn zählt viel mehr: Platz 1 statt 2 bringt +{punkte[0]! - punkte[1]!}.</span>
          </>
        ) : null
      }
    />
  );
}
