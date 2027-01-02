"use client";

/** Der Abend selbst, bildschirmfüllend (Bilder 4, 4b, 4c): Tabelle, Ehrungen, deine drei Momente. */
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import { Gesicht, Logo, sendePostseason } from "@/app/foundation/saison-woche/postseason/postseason-teile";
import "@/app/foundation/saison-woche/postseason/postseason.css";
import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import { disziplinName, spielerKopf, teamKopf, type AbendDaten, type Schicksal, type TabellenZeile } from "@/lib/foundation/saison-woche/postseason-modell";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

const AKTE = [
  { kurz: "Tabelle", titel: "Der große Abend", unter: (saison: string) => `${saison} ist zu Ende. Zuerst die Tabelle.`, weiter: "Weiter zu den Ehrungen" },
  { kurz: "Ehrungen", titel: "Die Ehrungen", unter: () => "Klick die Umschläge auf.", weiter: "Weiter zu deinen Momenten" },
  { kurz: "Deine Momente", titel: "Deine drei Momente", unter: () => "Welcher war der schönste? Er kommt an die Wand.", weiter: "Weiter zu den Abschieden" },
] as const;

export default function GrosserAbend({
  kontext,
  daten,
  schicksal,
  onFertig,
  onSchliessen,
}: {
  kontext: WochenSeitenProps;
  daten: AbendDaten;
  schicksal: Schicksal;
  onFertig: () => void;
  onSchliessen: () => void;
}) {
  const { gameState, teamId, halt, saveId } = kontext;
  const [akt, setAkt] = useState<0 | 1 | 2>(0);
  // Aufstieg und Meisterschaft regnen von selbst Konfetti, sobald der Abend aufgeht (Zähler startet dann bei 1).
  const [applaus, setApplaus] = useState(() => (schicksal.art === "aufstieg" || schicksal.art === "meister" ? 1 : 0));
  const feiern = () => setApplaus((n) => n + 1);
  const fertig = useWochenFertig({ saveId, teamId, source: kontext.source, laden: kontext.laden });
  const meinMensch = halt.menschen.find((m) => m.teamIds.includes(teamId));
  const andere = halt.menschen.filter((m) => m !== meinMensch && m.status !== "delegiert");
  const saisonName = `Saison ${Number(gameState.season.id.match(/\d+/)?.[0] ?? 1)}`;

  const weiter = () => {
    if (akt < 2) return setAkt((akt + 1) as 1 | 2);
    onFertig();
    if (meinMensch?.status !== "fertig") void fertig.melde(halt.woche.nr, true);
  };

  // Die Leertaste drückt den großen Knopf; der Abend liegt über der Seite, deren „Weiter“ hier nicht gemeint ist.
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest("input,textarea,select,[contenteditable='true']")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!fertig.laeuft) weiter();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  });

  return createPortal(
    <div className="dwoche dpo-abend" role="dialog" aria-label={AKTE[akt].titel} data-testid="grosser-abend" data-akt={akt}>
      <OptimizedMediaImage className="dpo-abend__buehne" src="/sprites/feier/buehne-liga2.png" alt="" fallbackLabel="" loading="eager" />
      <header>
        <div>
          <h2 className="dpo-abend__titel">{AKTE[akt].titel}</h2>
          <p>{AKTE[akt].unter(saisonName)}</p>
        </div>
        <nav>
          {AKTE.map((a, i) => (
            <button key={a.kurz} type="button" aria-pressed={akt === i} onClick={() => setAkt(i as 0 | 1 | 2)}>
              {a.kurz}
            </button>
          ))}
          <button type="button" className="dpo-abend__zu" onClick={onSchliessen}>
            Später
          </button>
        </nav>
      </header>

      <main>
        {akt === 0 ? <Tabelle kontext={kontext} daten={daten} schicksal={schicksal} /> : null}
        {akt === 1 ? <Ehrungen kontext={kontext} daten={daten} onAuf={feiern} /> : null}
        {akt === 2 ? <Momente kontext={kontext} daten={daten} /> : null}
      </main>

      <footer>
        <div className="dpo-abend__neben">
          <Logo url={teamKopf(gameState, teamId).logoUrl} teamId={teamId} />
          {andere.map((m) => (
            <span key={m.id}>
              <Logo url={teamKopf(gameState, m.teamIds[0]!).logoUrl} teamId={m.teamIds[0]} />
              {m.name} {m.offline ? "ist gerade nicht da" : "sitzt neben dir"}
            </span>
          ))}
        </div>
        <button type="button" className="dwo-kn" onClick={feiern}>
          Applaus
        </button>
        <button type="button" className="dwo-haupt" onClick={weiter} disabled={fertig.laeuft} data-testid="abend-weiter">
          {AKTE[akt].weiter}
        </button>
      </footer>

      {applaus > 0 ? <Konfetti key={applaus} /> : null}
    </div>,
    document.body,
  );
}

/** Wenige kleine Schnipsel, gleichmäßig über die Breite, einmal von oben nach unten; liegen hinter allem Text. */
const SCHNIPSEL = 48;
function Konfetti() {
  return (
    <div className="dpo-konfetti" aria-hidden="true">
      {Array.from({ length: SCHNIPSEL }, (_, i) => (
        <b key={i} style={{ left: `${((i + 0.5) / SCHNIPSEL) * 100}%`, "--f": i % 5, "--d": `${(((i * 29) % SCHNIPSEL) / SCHNIPSEL) * 1.1}s` } as CSSProperties} />
      ))}
    </div>
  );
}

type Spalte = "rang" | "name" | "punkte";

function Tabelle({ kontext, daten, schicksal }: { kontext: WochenSeitenProps; daten: AbendDaten; schicksal: Schicksal }) {
  const { gameState, teamId } = kontext;
  const eigeneLiga = daten.tabelle.find((z) => z.teamId === teamId)?.liga ?? 1;
  const ligen = Array.from(new Set(daten.tabelle.map((z) => z.liga))).sort();
  const [liga, setLiga] = useState(eigeneLiga);
  const [sortierung, setSortierung] = useState<{ spalte: Spalte; auf: boolean }>({ spalte: "rang", auf: true });
  const zeilen = daten.tabelle
    .filter((z) => z.liga === liga)
    .sort((a, b) => {
      const wert = (z: TabellenZeile) => (sortierung.spalte === "rang" ? (z.rang ?? 99) : (z.punkte ?? 0));
      const d = sortierung.spalte === "name" ? a.name.localeCompare(b.name, "de") : wert(a) - wert(b);
      return sortierung.auf ? d : -d;
    });
  const kopf = (spalte: Spalte, text: string) => (
    <th aria-sort={sortierung.spalte === spalte ? (sortierung.auf ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => setSortierung({ spalte, auf: sortierung.spalte === spalte ? !sortierung.auf : spalte !== "punkte" })}>
        {text}
      </button>
    </th>
  );
  const team = teamKopf(gameState, teamId);
  const figuren = daten.figurenIds.flatMap((id) => {
    const sprite = getFigurSpriteForPlayer(id);
    return sprite ? [{ id, url: figurPoseUrl(sprite, "south"), name: spielerKopf(gameState, id).name }] : [];
  });

  return (
    <div className="dpo-akt dpo-tabelle">
      <section className="dpo-meister">
        {daten.meister ? (
          <>
            <OptimizedMediaImage className="dpo-meister__preis" src={eigeneLiga === 1 ? "/sprites/feier/pokal-liga1.png" : "/sprites/feier/schale-liga2.png"} alt="" fallbackLabel="" loading="eager" />
            <Logo url={daten.meister.logoUrl} teamId={daten.meister.teamId} />
            <b><TeamLink id={daten.meister.teamId} als="span">{daten.meister.name}</TeamLink></b>
            <small>Meister der Liga {daten.meister.liga}</small>
          </>
        ) : null}
      </section>
      <section className={`dpo-ich is-${schicksal.art}`}>
        <Logo url={team.logoUrl} teamId={team.teamId} />
        <h2>{schicksal.titel}</h2>
        <p>{schicksal.satz}</p>
        <div className="dpo-figuren">
          {figuren.slice(0, 4).map((f) => (
            <SpielerLink key={f.id} id={f.id} als="span" className="durch-link"><OptimizedMediaImage className="dpo-figur" src={f.url} alt={f.name} title={f.name} fallbackLabel="" loading="eager" /></SpielerLink>
          ))}
        </div>
      </section>
      <section className="dwo-t dpo-liste">
        <header>
          <h2>Liga {liga}</h2>
          {ligen.length > 1 ? (
            <small>
              {ligen.map((l) => (
                <button key={l} type="button" aria-pressed={l === liga} onClick={() => setLiga(l)}>
                  Liga {l}
                </button>
              ))}
            </small>
          ) : null}
        </header>
        <table>
          <thead>
            <tr>
              {kopf("rang", "Platz")}
              {kopf("name", "Team")}
              {kopf("punkte", "Punkte")}
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr key={z.teamId} className={`${z.teamId === teamId ? "is-ich" : ""}${z.aufstieg ? " is-auf" : ""}${z.abstieg ? " is-ab" : ""}`}>
                <td>{z.rang ?? "–"}</td>
                <td>
                  <Logo url={z.logoUrl} teamId={z.teamId} />
                  <TeamLink id={z.teamId} als="span">{z.name}</TeamLink>
                </td>
                <td>{z.punkte?.toLocaleString("de-DE") ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Ehrungen({ kontext, daten, onAuf }: { kontext: WochenSeitenProps; daten: AbendDaten; onAuf: () => void }) {
  const { gameState } = kontext;
  const [offen, setOffen] = useState<string[]>([]);
  return (
    <ol className={`dpo-akt dpo-ehrungen is-${daten.auszeichnungen.length}`}>
      {daten.auszeichnungen.map((a) => {
        const sieger = a.platz[0];
        const auf = offen.includes(a.id);
        const spieler = sieger ? spielerKopf(gameState, sieger.playerId) : null;
        return (
          <li key={a.id} className={`${auf ? "is-auf" : ""}${a.id === "mvp" ? " is-mvp" : ""}`}>
            <OptimizedMediaImage className="dpo-ehrung__preis" src={`/sprites/awards/${a.id}-gold.png`} alt="" fallbackLabel="" loading="eager" />
            <h3>{a.titel}</h3>
            <small>{a.kriterium}</small>
            {!sieger || !spieler ? (
              <p>Nicht vergeben</p>
            ) : auf ? (
              <>
                <Gesicht url={spieler.portraitUrl} name={sieger.name} playerId={sieger.playerId} />
                <b><SpielerLink id={sieger.playerId} als="span">{sieger.name}</SpielerLink></b>
                <span>
                  {sieger.teamId ? <TeamLink id={sieger.teamId} als="span">{teamKopf(gameState, sieger.teamId).name}</TeamLink> : "Ohne Klub"}
                  {sieger.wert ? `, ${sieger.wert}` : ""}
                </span>
                {a.platz.some((p) => !p.wert) ? <small>Werte verdeckt: Gehälter fremder Spieler kennst du nicht.</small> : null}
                <ul>
                  {a.platz.slice(1).map((p, i) => (
                    <li key={p.playerId}>
                      {i + 2}. <SpielerLink id={p.playerId} als="span">{p.name}</SpielerLink>
                      {p.wert ? <em>{p.wert.split(" ")[0]}</em> : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <button type="button" className="dpo-umschlag" onClick={() => {
                  setOffen([...offen, a.id]);
                  onAuf();
                }} data-testid={`ehrung-${a.id}`}>
                Umschlag öffnen
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Momente({ kontext, daten }: { kontext: WochenSeitenProps; daten: AbendDaten }) {
  const { gameState, teamId } = kontext;
  const wand = gameState.seasonState.saisonWand?.seasonId === gameState.season.id ? gameState.seasonState.saisonWand.proTeam[teamId] : null;
  const [gewaehlt, setGewaehlt] = useState<string | null>(wand ? `${wand.playerId}|${wand.disciplineId}|${wand.matchdayId}` : null);
  const [fehler, setFehler] = useState(false);

  async function waehle(playerId: string, disciplineId: string, matchdayId: string) {
    setGewaehlt(`${playerId}|${disciplineId}|${matchdayId}`);
    const antwort = await sendePostseason(kontext, "/api/saisonende/wand", { playerId, disciplineId, matchdayId });
    setFehler(!antwort.ok);
    if (antwort.ok) await kontext.laden();
  }

  if (!daten.momente.length) return <p className="dpo-akt dpo-leer">Aus dieser Saison gibt es noch keine Momente.</p>;
  return (
    <div className="dpo-akt dpo-momente">
      <ol>
        {daten.momente.map((m) => {
          const schluessel = `${m.playerId}|${m.disciplineId}|${m.matchdayId}`;
          const an = gewaehlt === schluessel;
          return (
            <li key={schluessel} className={an ? "is-gewaehlt" : ""}>
              <button type="button" onClick={() => void waehle(m.playerId, m.disciplineId, m.matchdayId)} aria-pressed={an}>
                <span className="dpo-foto">
                  <OptimizedMediaImage className="dpo-foto__szene" src={einsatzlisteKulisseBild(m.disciplineId) ?? "/sprites/feier/buehne-liga2.png"} alt={disziplinName(gameState, m.disciplineId)} fallbackLabel="" loading="eager" />
                  <Gesicht url={m.spieler.portraitUrl} name={m.spieler.name} playerId={m.playerId} />
                </span>
                <b>{m.titel}</b>
                <small>{m.satz}</small>
                <em>{an ? "Hängt an der Wand" : "An die Wand"}</em>
              </button>
              {an ? <OptimizedMediaImage className="dpo-kranz" src="/sprites/feier/lorbeerkranz.png" alt="" fallbackLabel="" loading="eager" /> : null}
            </li>
          );
        })}
      </ol>
      {fehler ? <p className="dwo-fehler" role="alert">Das Bild ließ sich nicht aufhängen. Bitte noch einmal versuchen.</p> : null}
    </div>
  );
}
