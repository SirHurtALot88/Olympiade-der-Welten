/** HARNESS Sichtprüfung Figur im Spielerprofil (13.12.): die ECHTE `FigurBuehne` mit Porträt-Spalte und Pixel-Kachel, ohne Spielstand. Aufruf nur über aufnahme-profil-figur-13-12.mjs. */
import { createRoot } from "react-dom/client";
import { FigurBuehne } from "@/app/foundation/spielerprofil/bausteine";

const q = new URLSearchParams(location.search);
const slugs = (q.get("figuren") || "camille").split(",");
const spalten = Number(q.get("spalten") || 1);

function Spalte({ slug, nr }: { slug: string; nr: number }) {
  const data = {
    playerId: `player-${String(nr + 1).padStart(4, "0")}-${slug}`,
    name: slug,
    className: "Rogue",
    race: "Elf",
    subclasses: ["Hunter", "Assassin"],
    traitsPositive: ["Flexible", "Diligent"],
    traitsNegative: ["Diva"],
    hiddenPositiveTraitCount: 0,
    hiddenNegativeTraitCount: 0,
    portraitUrl: `/portraits/${slug}.jpg`,
  };
  const modell = {
    nebel: false,
    raenge: { ppGesamtLigaRang: 24 },
    besteDisziplin: "fechten",
    kulisseUrl: "/sprites/kulissen/fechten/" + (q.get("kulisse") || "piste") + ".jpg",
    disziplinLabel: () => "Fechten",
    verletzung: { verletzt: false },
  };
  return (
    <div style={{ width: `calc(${spalten > 1 ? 100 / spalten - 1.2 : 21.5}vw)`, height: "88vh", display: "flex" }} data-figur-spalte={slug}>
      <FigurBuehne data={data as never} modell={modell as never} />
    </div>
  );
}

createRoot(document.getElementById("wurzel")!).render(
  <div className="bc spr" style={{ display: "flex", gap: "1vw", padding: "1vh 1vw", flexWrap: "wrap" }}>
    {slugs.map((slug, nr) => (
      <Spalte key={slug} slug={slug} nr={nr} />
    ))}
  </div>,
);
document.title = "harness-bereit";
