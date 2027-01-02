"use client";

import { useState, type CSSProperties } from "react";

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { skillBaumStempel } from "@/lib/resolve/skill-baum-regel";
import { SKILL_BILDER } from "@/lib/skills/skill-bilder";
import type { SkillKnoten } from "@/lib/skills/skill-baum-daten";
import { astZustand, skillMoeglichkeiten, skillSets, skillStandFuer, type SkillStand, type SkillWahl, type SkillZustand } from "@/lib/skills/skill-stand";
import "./tab-skills.css";

/* Lage der Knoten im gemalten Hintergrund (1240 × 900), gleich wie in scripts/skill-bilder/layout.json („pc“). */
const B = 1240;
const H = 900;
type P = readonly [number, number];
const WURZEL: P = [445, 792];
const PFADE: readonly (readonly P[])[] = [
  [[262, 640], [178, 482], [152, 318], [186, 138]],
  [[445, 612], [445, 462], [445, 312], [445, 128]],
  [[628, 640], [712, 482], [738, 318], [704, 138]],
];
const GROESSE = { erkennung: 9, aktiv: 7, passiv: 6.6, ulti: 10.4 } as const;
/** Farben passend zu den drei gemalten Stämmen: links, Mitte, rechts. */
const AST_FARBE = ["#ffd35c", "#c79bff", "#ff9560"] as const;

const DISZIPLINEN: ReadonlyArray<{ set: "kampf" | "tempo" | "kreativ"; titel: string; wofuer: string; liste: ReadonlyArray<readonly [string, string]> }> = [
  { set: "kampf", titel: "Kampf", wofuer: "Kraft und Zweikampf", liste: [["TDM", "TDM"], ["MiniDM", "Mini-DM"], ["Battlefield", "Battlefield"], ["Breaking Point", "Breaking"], ["Hockey", "Hockey"], ["Football", "Football"], ["Fechten", "Fechten"], ["Gewichtheben", "Gewichtheben"]] },
  { set: "tempo", titel: "Tempo", wofuer: "Rennen und Ballspiele", liste: [["Time Trial", "Zeitfahren"], ["Climbing", "Climbing"], ["Takeshi", "Takeshi"], ["Basketball", "Basketball"], ["Tennis", "Tennis"], ["Spurt", "Spurt"], ["Staffel", "Staffel"]] },
  { set: "kreativ", titel: "Kreativ", wofuer: "Kopf und Auftritt", liste: [["I Spy", "I-Spy"], ["Showcase", "Showcase"], ["Wettessen", "Wettessen"], ["Eiskunst", "Eiskunstlauf"], ["Schach", "Schach"]] },
];

function lage([x, y]: P): CSSProperties {
  return { left: `${(x / B) * 100}%`, top: `${(y / H) * 100}%` };
}

function bildStil(name: string): CSSProperties {
  const i = Math.max(0, SKILL_BILDER.indexOf(name));
  return { backgroundPosition: `${((i % 8) * 100) / 7}% ${(Math.floor(i / 8) * 100) / 5}%` };
}

function Bild({ knoten }: { knoten: SkillKnoten }) {
  return <i className="skl-bild" style={bildStil(knoten.bild ?? knoten.name)} aria-hidden="true" />;
}

/** Glatte Kurve durch die Knoten (Catmull-Rom), ein Stück je Abschnitt. */
function abschnitte(punkte: readonly P[]): string[] {
  return punkte.slice(0, -1).map((b, i) => {
    const a = punkte[Math.max(0, i - 1)];
    const c = punkte[i + 1];
    const d = punkte[Math.min(punkte.length - 1, i + 2)];
    return `M${b[0]} ${b[1]}C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (d[0] - b[0]) / 6} ${c[1] - (d[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
  });
}

type Wahl = { art: "erkennung" } | { art: "ast"; ast: number; stufe: number };

const ZUSTAND_KLASSE: Record<SkillZustand, string> = { gelernt: "an", "als-naechstes": "naechst", offen: "zu" };

export type SkillReiterProps = {
  /** `null`: für die Haupt-Unterklasse gibt es noch keinen Baum. */
  stand: SkillStand | null;
  unterklasse: string;
  /** Nur der eigene Klub kennt Pfade und Gelerntes; fremde Spieler zeigen den Erkennungs-Skill. */
  eigen: boolean;
  moeglichkeiten: SkillWahl[];
};

export function SkillReiter({ stand, unterklasse, eigen, moeglichkeiten }: SkillReiterProps) {
  const [wahl, setWahl] = useState<Wahl>({ art: "erkennung" });

  if (!stand) {
    return (
      <div className="skl skl--leer" data-testid="skills-reiter">
        <h3>Der Baum für {unterklasse || "diese Unterklasse"} kommt später</h3>
        <p>Bisher gibt es den Baum nur, wenn Druid die Haupt-Unterklasse ist.</p>
      </div>
    );
  }

  const { baum } = stand;
  const knotenVon = (w: Wahl): SkillKnoten => (w.art === "erkennung" ? baum.erkennung : stand.aeste[w.ast].knoten[w.stufe]);
  const zustandVon = (w: Wahl): SkillZustand => (w.art === "erkennung" ? "gelernt" : astZustand(stand, w.ast, w.stufe));
  const gewaehlt = eigen || wahl.art === "erkennung" ? knotenVon(wahl) : null;
  const zustand = zustandVon(wahl);
  const gleich = (w: Wahl) => JSON.stringify(w) === JSON.stringify(wahl);

  const knopf = (w: Wahl, ort: P, farbe: string) => {
    const knoten = knotenVon(w);
    const bekannt = eigen || w.art === "erkennung";
    const groesse = bekannt ? GROESSE[knoten.art] : GROESSE.aktiv;
    const klasse = bekannt ? ZUSTAND_KLASSE[zustandVon(w)] : "zu";
    return (
      <span key={JSON.stringify(w)}>
        <button
          type="button"
          className={`skl-knoten ${klasse}${gleich(w) ? " gewaehlt" : ""}`}
          style={{ ...lage(ort), width: `${groesse}cqw`, "--c": farbe } as CSSProperties}
          onClick={() => setWahl(w)}
          aria-label={bekannt ? knoten.name : "Unbekannter Skill"}
          data-testid={`skill-knoten-${w.art === "erkennung" ? "erkennung" : `${w.ast}-${w.stufe}`}`}
        >
          {bekannt ? <Bild knoten={knoten} /> : <i className="skl-unbekannt">?</i>}
        </button>
        {bekannt ? (
          <span className={`skl-name ${klasse}`} style={{ left: `${(ort[0] / B) * 100}%`, top: `calc(${(ort[1] / H) * 100}% + ${groesse / 2}cqw)` }}>
            {knoten.name}
          </span>
        ) : null}
      </span>
    );
  };

  const sets = skillSets(stand);
  const lernbar: Wahl[] = stand.aeste.flatMap((ast, i): Wahl[] => (ast.knoten[ast.stufe] ? [{ art: "ast", ast: i, stufe: ast.stufe }] : []));
  const plaetze = stand.aeste.flatMap((ast, i) => ast.knoten.map((_, stufe) => ({ w: { art: "ast", ast: i, stufe } as Wahl, ort: PFADE[i][stufe], farbe: AST_FARBE[i] })));

  return (
    <div className="skl" data-testid="skills-reiter">
      <div className="skl-links">
      <div className="skl-buehne">
        <div className="skl-baum" style={{ backgroundImage: `url(${baum.hintergrund})` }}>
          <svg viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
            {eigen
              ? stand.aeste.map((ast, i) =>
                  abschnitte([WURZEL, ...PFADE[i]])
                    .slice(0, ast.stufe)
                    .map((d) => (
                      <g key={d} style={{ "--c": AST_FARBE[i] } as CSSProperties}>
                        <path className="skl-glut" d={d} />
                        <path className="skl-kern" d={d} />
                      </g>
                    )),
                )
              : null}
          </svg>
          {eigen
            ? plaetze.map(({ w, ort, farbe }) => {
                const knoten = knotenVon(w);
                const gelernt = zustandVon(w) === "gelernt";
                return knoten.ausbauten.map((ausbau, i) => {
                  const ziel: P = [ort[0] + (i ? 76 : -76), ort[1] - 38];
                  const an = gelernt && stand.ausbauten[knoten.name] === i;
                  return (
                    <span key={`${knoten.name}-${ausbau.name}`}>
                      <svg viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
                        <path className={`skl-ast${an ? " an" : ""}`} style={{ "--c": farbe } as CSSProperties} d={`M${ort[0]} ${ort[1]}Q${ort[0] + (i ? 62 : -62)} ${ort[1] - 4} ${ziel[0]} ${ziel[1]}`} />
                      </svg>
                      <button type="button" className={`skl-knoten skl-klein ${an ? "an" : gelernt ? "naechst" : "zu"}`} style={{ ...lage(ziel), width: "3.5cqw", "--c": farbe } as CSSProperties} onClick={() => setWahl(w)} aria-label={`Ausbau ${ausbau.name} zu ${knoten.name}`} title={ausbau.name} data-testid={`skill-ausbau-${knoten.name}-${i}`}>
                        <i className="skl-bild" style={bildStil(ausbau.bild)} aria-hidden="true" />
                      </button>
                    </span>
                  );
                });
              })
            : null}
          {plaetze.map(({ w, ort, farbe }) => knopf(w, ort, farbe))}
          {stand.aeste.map((ast, i) => (
            <div key={i} className={`skl-pfad${eigen && ast.haupt ? " an" : ""}`} style={{ ...lage([PFADE[i][3][0], PFADE[i][3][1] - 118]), "--c": AST_FARBE[i] } as CSSProperties} data-testid={`skill-ast-${i}`}>
              {eigen || ast.haupt ? ast.quelle : "Ast unbekannt"}
              {eigen && ast.pfad ? <small>{ast.pfad}</small> : null}
            </div>
          ))}
          {knopf({ art: "erkennung" }, WURZEL, "#ffd35c")}

          <div className="skl-rechts">
          <aside className="skl-karte" aria-live="polite" data-testid="skill-karte">
            {gewaehlt ? (
              <>
                <header>
                  <Bild knoten={gewaehlt} />
                  <div>
                    <h3>{gewaehlt.name}</h3>
                    <small>
                      {gewaehlt.art === "erkennung" ? `Erkennungs-Skill, hat jeder ${baum.unterklasse}` : gewaehlt.art === "ulti" ? "Ulti, die Krone des Pfads" : gewaehlt.art === "passiv" ? "Passiv, wirkt immer" : "Aktiv, setzt der Spieler selbst ein"}
                    </small>
                  </div>
                </header>
                <p>{gewaehlt.text}</p>
                {gewaehlt.werte.length ? (
                  <dl>
                    {gewaehlt.werte.map(([name, wert]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{wert}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {gewaehlt.ausbauten.length ? (
                  <>
                    <small>{zustand === "gelernt" ? "Ausbau, von der Assistentin vorgewählt" : "Später einer von zwei Ausbauten"}</small>
                    <div className="skl-ausbauten">
                      {gewaehlt.ausbauten.map((ausbau, i) => (
                        <div key={ausbau.name} className={zustand === "gelernt" && stand.ausbauten[gewaehlt.name] === i ? "an" : ""}>
                          <i className="skl-bild" style={bildStil(ausbau.bild)} aria-hidden="true" />
                          <b>{ausbau.name}</b>
                          <span>{ausbau.text}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
                {zustand === "gelernt" ? (
                  <p className="skl-kann">Gelernt</p>
                ) : (
                  <p className="skl-wartet">{zustand === "als-naechstes" ? `Als Nächstes, ${gewaehlt.dauer} Spieltage` : "Noch gesperrt"}</p>
                )}
              </>
            ) : (
              <p>Über diesen Skill weiß dein Klub noch nichts. Bekannt ist bisher nur der Erkennungs-Skill.</p>
            )}
          </aside>
          {eigen ? (
            <section className="skl-lernen" data-testid="skill-lernen">
              <h3>Als Nächstes</h3>
              <small>Lernen kommt später</small>
              {lernbar.map((w) => {
                const knoten = knotenVon(w);
                return (
                  <button type="button" key={knoten.name} onClick={() => setWahl(w)}>
                    <Bild knoten={knoten} />
                    <span>
                      <b>{knoten.name}</b>
                      {knoten.dauer} Spieltage
                    </span>
                  </button>
                );
              })}
              {lernbar.length ? null : <p>Alles gelernt.</p>}
            </section>
          ) : null}
          </div>
        </div>
      </div>
      {eigen ? (
        <div className="skl-wahl" data-testid="skill-moeglichkeiten">
          <b>3 Äste, frei gemischt:</b>
          {moeglichkeiten.map((u) => (
            <span key={u.quelle}>
              {u.quelle}
              {u.moeglichkeiten.map((m, i) => (
                <i key={i} className={m.imBaum ? "an" : m.name ? "" : "folgt"}>{m.name ?? "folgt"}</i>
              ))}
            </span>
          ))}
        </div>
      ) : null}
      <div className="skl-legende">
        <span><i className="skl-bild" style={bildStil("Krähenschwarm")} />rund: aktiv</span>
        <span><i className="skl-bild" style={bildStil("Frühling")} />eckig: passiv</span>
        <span><i className="skl-bild" style={bildStil("stark")} />klein: Ausbau, einer von zweien</span>
        <span><i className="skl-bild" style={bildStil("Dornenwald")} />golden: Ulti</span>
        <span className="skl-hinweis">Skills wirken noch nicht im Spiel.</span>
      </div>
      </div>

      <div className="skl-sets">
        <p className="skl-grenze">Aktiv sind höchstens 3 Skills und 1 Ulti.</p>
        {DISZIPLINEN.map(({ set, titel, wofuer, liste }) => {
          const gewaehlteSkills = set === "kampf" ? (eigen ? sets.kampf : [baum.erkennung]) : eigen ? sets[set] : [];
          return (
            <section key={set} data-testid={`skill-set-${set}`}>
              <header className="skl-titel">
                <h3>{titel}</h3>
                <small>{wofuer}</small>
              </header>
              <div className="skl-plaetze">
                {gewaehlteSkills.map((s) => (
                  <figure key={s.name}>
                    <Bild knoten={s} />
                    <figcaption>{s.name}</figcaption>
                  </figure>
                ))}
                {eigen && set === "kampf" && !sets.ulti ? <figure><span className="skl-frei" /><figcaption>Ulti fehlt noch</figcaption></figure> : null}
                {eigen && set !== "kampf" && !gewaehlteSkills.length ? <figure><span className="skl-frei" /><figcaption>noch frei</figcaption></figure> : null}
              </div>
              <ul>
                {liste.map(([bild, name]) => (
                  <li key={bild}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/discipline-icons/${encodeURIComponent(bild)}.png`} alt="" />
                    {name}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function TabSkills(args: Parameters<typeof standAus>[0]) {
  const props = standAus(args);
  return props ? <SkillReiter key={args.playerId} {...props} /> : null;
}

function standAus({ gameState, playerId, eigen }: { gameState: GameState | null; playerId: string; eigen: boolean }): SkillReiterProps | null {
  const stempel = skillBaumStempel(gameState);
  const spieler = gameState?.players.find((p) => p.id === playerId);
  if (!gameState || !stempel || !spieler) return null;
  const unterklassen = spieler.subclasses ?? [];
  const stand = skillStandFuer({ stempel, playerId, unterklassen, alter: alterVonSpieler(gameState, playerId), saison: getCurrentSeasonNumber(gameState) ?? stempel.abSaison });
  return { unterklasse: unterklassen[0] ?? "", eigen, stand, moeglichkeiten: stand ? skillMoeglichkeiten(stand, unterklassen) : [] };
}
