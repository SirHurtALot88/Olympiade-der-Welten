"use client";

/** SAISONSTAND, die acht Kacheln zur Lage der Liga (Vorlage: Mockup 22.12., `.kopf8`). Nur Anzeige. */
import { Kachel, TipInhalt, type TipZeile } from "@/app/foundation/bestenliste/teile";
import { DIkon, mitVorzeichen, TeamWappen, TeamWappenLink, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { ZONEN_NAME } from "@/lib/season/saisonstand-liga-modell";
import { TeamLink } from "@/components/foundation/broadcast";

const liste = (titel: string, teams: readonly Team[], wert: (t: Team) => string, fuss?: string) => (
  <TipInhalt titel={titel} zeilen={teams.map((t) => ({ l: <><TeamWappen team={t} />{t.platz}. {t.zeile.teamName}</>, w: wert(t) }))} fuss={fuss} />
);

export default function Kacheln({ ctx, eigenes }: { ctx: SaisonKontext; eigenes: { team: Team; liga: 1 | 2; linie: number; fuehrer: Team | null; linienTeam: Team | null } | null }) {
  const { modell, naechster, liga, linie, gespielt, gesamt, restPunkte } = ctx;
  const teams = modell.teams;
  const erster = teams.at(0) ?? null;
  const zweiter = teams.at(1) ?? null;
  const gewertet = gespielt > 0 && erster?.punkte != null;
  const max = naechster?.maxPunkte ?? 0;
  const offen = [...ctx.plan.values()].filter((p) => p.nr > gespielt);
  const restZeilen: TipZeile[] = offen.map((p) => ({ l: `Spieltag ${p.nr} · ${p.disziplinen.map((d) => d.name).join(" und ")}`, w: `bis ${p.maxPunkte}` }));

  // Verfolger des Ersten: höchstens so viele Punkte zurück, wie der nächste Spieltag hergibt.
  const jagd = gewertet && naechster ? teams.filter((t) => t.platz > 1 && t.abstand != null && t.abstand <= max) : [];
  // Liga 1: wer nach einem schlechten Spieltag unter der Linie stehen kann. Liga 2: wer noch an die Aufstiegsplätze kommt.
  const grenzTeam = teams[liga === 1 ? linie : linie - 1] ?? null;
  const keller =
    gewertet && naechster && grenzTeam?.punkte != null
      ? liga === 1
        ? teams.filter((t) => t.punkte != null && t.punkte <= grenzTeam.punkte! + max)
        : teams.filter((t) => t.platz > linie && t.punkte != null && grenzTeam.punkte! - t.punkte <= max)
      : [];

  const form = [...teams].filter((t) => t.punkte3 != null).sort((a, b) => b.punkte3! - a.punkte3! || a.platz - b.platz);
  const letzte = modell.gewertet.slice(-3);
  const max3 = letzte.reduce((s, nr) => s + (ctx.plan.get(nr)?.maxPunkte ?? 0), 0);
  const spruenge = [...teams].filter((t) => t.wechsel != null).sort((a, b) => b.wechsel! - a.wechsel! || a.platz - b.platz);
  const sprung = spruenge[0] && spruenge[0].wechsel! > 0 ? spruenge[0] : null;

  return (
    <section className="bl-kacheln" data-testid="ssn-kacheln">
      <Kachel
        voll
        titel={`${ctx.saisonText} · Liga ${liga}`}
        wert={<>{gespielt}<small>von {gesamt} Spieltagen</small></>}
        unter={restPunkte > 0 ? `noch bis zu ${restPunkte} Punkte je Team` : "die Saison ist gewertet"}
        inhalt={restZeilen.length > 0 ? <TipInhalt titel="Was noch kommt" zeilen={[...restZeilen, { l: "Noch zu holen", w: `${restPunkte} Punkte`, summe: true }]} /> : null}
      />
      <Kachel
        voll={!gewertet}
        titel="Tabellenführer"
        bild={erster ? <TeamWappenLink team={erster} className="ssn-kkwappen" /> : null}
        wert={gewertet ? <>{zahl(erster!.punkte)}<small>Pkt{zweiter?.punkte != null ? (erster!.punkte! - zweiter.punkte > 0 ? ` · ${zahl(erster!.punkte! - zweiter.punkte)} vor Platz 2` : " · gleichauf mit Platz 2") : ""}</small></> : "–"}
        unter={gewertet ? <TeamLink id={erster!.id} als="span">{erster!.zeile.teamName}</TeamLink> : "noch keine Wertung"}
        inhalt={gewertet ? liste("Die Spitze", teams.slice(0, 5), (t) => `${zahl(t.punkte)} Pkt`) : null}
      />
      <Kachel
        voll
        titel={liga === 1 ? "Titelrennen" : "Aufstiegsrennen"}
        wert={!gewertet ? "offen" : !naechster ? "entschieden" : <>{jagd.length}<small>Verfolger in Reichweite</small></>}
        unter={!gewertet ? "beginnt mit dem ersten Spieltag" : !naechster ? <><TeamLink id={erster!.id} als="span">{erster!.zeile.teamName}</TeamLink> ist vorn</> : `höchstens ${max} Punkte hinter Platz 1`}
        inhalt={gewertet && naechster ? liste("In Reichweite eines Spieltags", jagd.length > 0 ? jagd : [erster!], (t) => (t.platz === 1 ? "führt" : `−${zahl(t.abstand)}`), `An Spieltag ${naechster.nr} gibt es bis zu ${max} Punkte.`) : null}
      />
      <Kachel
        voll
        titel={liga === 1 ? "Abstiegskampf" : `Kampf um Platz ${linie}`}
        wert={!gewertet ? "offen" : !naechster ? "entschieden" : <>{keller.length}<small>{liga === 1 ? "Teams in Gefahr" : "Teams dran"}</small></>}
        unter={!gewertet ? "beginnt mit dem ersten Spieltag" : !naechster ? "die Saison ist gewertet" : liga === 1 ? `bis ${max} Punkte über Platz ${linie + 1}` : `höchstens ${max} Punkte hinter Platz ${linie}`}
        inhalt={
          keller.length > 0
            ? liste(liga === 1 ? "Im Abstiegskampf" : "Im Kampf um den Aufstieg", keller, (t) =>
                liga === 1 ? (t.platz <= linie ? `${mitVorzeichen(t.punkte! - (teams[linie]?.punkte ?? 0))} über Platz ${linie + 1}` : t.zone ? ZONEN_NAME[t.zone] : "–") : `−${zahl(grenzTeam!.punkte! - t.punkte!)}`,
              )
            : null
        }
      />
      <Kachel
        voll={!ctx.formSinnvoll || !form[0]}
        titel={letzte.length === 1 ? "In Form · letzter Spieltag" : `In Form · letzte ${letzte.length || 3} Spieltage`}
        bild={form[0] ? <TeamWappenLink team={form[0]} className="ssn-kkwappen" /> : null}
        wert={ctx.formSinnvoll && form[0] ? <>{zahl(form[0].punkte3)}<small>von {max3} Punkten</small></> : "–"}
        unter={ctx.formSinnvoll && form[0] ? <TeamLink id={form[0].id} als="span">{form[0].zeile.teamName}</TeamLink> : "noch kein Spieltag"}
        inhalt={ctx.formSinnvoll && form[0] ? liste(letzte.length === 1 ? "Letzter Spieltag" : `Letzte ${letzte.length} Spieltage`, form.slice(0, 6), (t) => `${zahl(t.punkte3)} von ${max3}`) : null}
      />
      <Kachel
        voll={!sprung}
        titel={gespielt > 0 ? `Gewinner des Spieltags ${gespielt}` : "Gewinner des Spieltags"}
        bild={sprung ? <TeamWappenLink team={sprung} className="ssn-kkwappen" /> : null}
        wert={sprung ? <><span className="hoch">▲ {sprung.wechsel}</span><small>auf Platz {sprung.platz}</small></> : "–"}
        unter={sprung ? <TeamLink id={sprung.id} als="span">{sprung.zeile.teamName}</TeamLink> : spruenge.length > 0 ? "keine Plätze getauscht" : "ab dem zweiten Spieltag"}
        inhalt={
          sprung
            ? liste(`Sprünge an Spieltag ${gespielt}`, [...spruenge.slice(0, 3), ...spruenge.slice(-3).reverse().filter((t) => !spruenge.slice(0, 3).includes(t))], (t) => `${t.wechsel! > 0 ? "▲" : t.wechsel! < 0 ? "▼" : "–"} ${Math.abs(t.wechsel!) || ""} · Platz ${t.vorPlatz} → ${t.platz}`)
            : null
        }
      />
      <Kachel
        voll
        titel={naechster ? `Spieltag ${naechster.nr} · es geht um` : "Saison beendet"}
        wert={naechster ? <span className="ssn-zwei">{naechster.disziplinen.map((d) => <span key={d.id}><DIkon d={d} />{d.name}</span>)}</span> : "Endstand"}
        unter={naechster ? `${naechster.disziplinen.map((d) => d.punkte).join(" und ")} Punkte für den Sieg` : "alle Spieltage sind gewertet"}
        inhalt={
          naechster ? (
            <TipInhalt
              titel={`Spieltag ${naechster.nr}`}
              zeilen={[
                ...naechster.disziplinen.map((d) => ({ l: <><DIkon d={d} />{d.name}{d.slots ? ` · ${d.slots} Plätze je Team` : ""}</>, w: `${d.punkte} Punkte` })),
                { l: "Zu holen", w: `bis ${naechster.maxPunkte} Punkte`, summe: true },
              ]}
            />
          ) : null
        }
      />
      {eigenes ? <EigeneKachel ctx={ctx} {...eigenes} /> : <Kachel voll titel="Dein Team" wert="–" unter="kein Team gewählt" />}
    </section>
  );
}

function EigeneKachel({ ctx, team, liga, linie, fuehrer, linienTeam }: { ctx: SaisonKontext; team: Team; liga: 1 | 2; linie: number; fuehrer: Team | null; linienTeam: Team | null }) {
  const hat = team.punkte != null && ctx.gespielt > 0;
  const titel = hat && fuehrer?.punkte != null ? fuehrer.punkte - team.punkte! : null;
  // Liga 1: Vorsprung auf den ersten Platz unter der Linie bzw. Rückstand zum letzten sicheren; Liga 2 dasselbe mit den Aufstiegsplätzen.
  const drueber = team.platz <= linie;
  const abstand = hat && linienTeam?.punkte != null ? team.punkte! - linienTeam.punkte : null;
  const wort = liga === 1 ? (drueber ? (ctx.mitPlayoff ? "Relegation" : "Abstieg") : "Klassenerhalt") : "Aufstieg";
  const kurz = [titel == null ? null : titel === 0 ? "Spitze" : `Titel −${zahl(titel)}`, abstand == null ? null : `${wort} ${mitVorzeichen(abstand)}`].filter(Boolean).join(" · ");
  return (
    <Kachel
      mein
      titel={team.zeile.teamName}
      bild={<TeamWappenLink team={team} className="ssn-kkwappen" />}
      wert={<>{hat ? `${team.platz}.` : "–"}<small>Liga {liga}{hat ? ` · ${zahl(team.punkte)} Punkte` : ""}</small></>}
      unter={kurz || "noch keine Wertung"}
      inhalt={
        hat ? (
          <TipInhalt
            titel={`Dein Team · ${team.zeile.teamName}`}
            zeilen={[
              { l: "Platz", w: `${team.platz}. der Liga ${liga}` },
              { l: "Punkte", w: zahl(team.punkte) },
              ...(titel == null ? [] : [{ l: "Zum Tabellenführer", w: titel === 0 ? "–" : `−${zahl(titel)}` }]),
              ...(abstand == null ? [] : [{ l: liga === 1 ? (drueber ? `Vor Platz ${linie + 1}` : `Zum Platz ${linie}`) : drueber ? `Vor Platz ${linie + 1}` : `Zum Aufstiegsplatz ${linie}`, w: mitVorzeichen(abstand) }]),
              ...(team.naechsterGegnerId && liga === ctx.liga && ctx.naechster ? [{ l: `Spieltag ${ctx.naechster.nr} gegen`, w: ctx.modell.nachId.get(team.naechsterGegnerId)?.zeile.teamName ?? "–" }] : []),
            ]}
          />
        ) : null
      }
    />
  );
}
