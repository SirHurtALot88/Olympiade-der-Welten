import { describe, expect, it, vi, afterEach } from "vitest";
import { anbieterAus, filmHolen, tippsHolen, wertungenAus, schluessel } from "./filme";
import { baue, parseCsv } from "../../../scripts/filme-csv.mjs";

afterEach(() => vi.unstubAllGlobals());

describe("anbieterAus", () => {
  it("zählt nur Abo (flatrate), nicht Leihen und Kaufen", () => {
    expect(anbieterAus({ rent: [{ provider_name: "Netflix" }], flatrate: [{ provider_name: "Amazon Prime Video" }] })).toEqual({ nf: false, prime: true, rtl: false });
  });
  it("erkennt Netflix mit Werbung und RTL+, ignoriert Amazon-Kanäle", () => {
    expect(anbieterAus({ flatrate: [{ provider_name: "Netflix Standard with Ads" }, { provider_name: "RTL+" }, { provider_name: "Starz Amazon Channel" }] })).toEqual({ nf: true, prime: false, rtl: true });
  });
  it("kommt mit leerer Antwort klar", () => {
    expect(anbieterAus(undefined)).toEqual({ nf: false, prime: false, rtl: false });
  });
});

describe("wertungenAus", () => {
  it("liest Rotten Tomatoes und IMDb", () => {
    expect(wertungenAus({ Response: "True", imdbRating: "7.4", Ratings: [{ Source: "Rotten Tomatoes", Value: "93%" }] })).toEqual({ rt: 93, imdb: 7.4 });
  });
  it("N/A und Fehlerantwort geben null", () => {
    expect(wertungenAus({ Response: "True", imdbRating: "N/A", Ratings: [] })).toEqual({ rt: null, imdb: null });
    expect(wertungenAus({ Response: "False" })).toEqual({ rt: null, imdb: null });
  });
});

describe("filmHolen", () => {
  it("verbindet TMDB-Suche, Anbieter für DE und OMDb; Bearer-Token statt Parameter bei langem Schlüssel", async () => {
    const aufrufe: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: { headers?: Record<string, string> }) => {
      aufrufe.push(url + (init?.headers?.Authorization ? " [bearer]" : ""));
      const antwort = url.includes("/find/") ? { movie_results: [{ id: 42 }], tv_results: [] } : url.includes("watch/providers") ? { results: { DE: { flatrate: [{ provider_name: "Netflix" }] } } } : { Response: "True", imdbRating: "7.0", Ratings: [{ Source: "Rotten Tomatoes", Value: "80%" }] };
      return { ok: true, json: async () => antwort };
    });
    const e = await filmHolen("tt1", "f", { tmdb: "eyJabc", omdb: "k" });
    expect(e).toMatchObject({ tmdb: 42, nf: true, prime: false, rt: 80, imdb: 7 });
    expect(aufrufe[0]).toContain("[bearer]");
    expect(aufrufe[0]).not.toContain("api_key");
    const kurz = await filmHolen("tt1", "f", { tmdb: "abc123", omdb: "" });
    expect(kurz.rt).toBeNull();
    expect(aufrufe.some((a) => a.includes("api_key=abc123"))).toBe(true);
  });
  it("unbekannter Titel bei TMDB: tmdb null, keine Anbieter", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => ({ movie_results: [], tv_results: [] }) }));
    expect(await filmHolen("tt9", "s", { tmdb: "abc", omdb: "" })).toMatchObject({ tmdb: null, nf: false });
  });
});

describe("schluessel", () => {
  it("liest beide aus der Umgebung und trimmt", () => {
    expect(schluessel({ TMDB_API_KEY: " a ", OMDB_API_KEY: undefined } as unknown as NodeJS.ProcessEnv)).toEqual({ tmdb: "a", omdb: "" });
  });
});

describe("IMDb-Import", () => {
  const bew = parseCsv('Const,Your Rating,Title,Title Type,Year,Genres,IMDb Rating,Num Votes,Directors,Runtime (mins)\ntt1,8,"Der ""Film""",Film,2020,"Drama, Krimi",7.5,1000,"A B",100\ntt2,5,Folge,Fernsehepisode,2020,Drama,7,1,,30\n');
  const wl = parseCsv("Const,Title,Title Type,Year,Genres,IMDb Rating,Num Votes,Directors,Your Rating,Runtime (mins)\ntt1,Der Film,Film,2020,\"Drama, Krimi\",7.5,1000,A B,,100\ntt3,Neu,Fernsehserie,2024,Fantasy,8,500,,,45\n");
  it("liest Anführungszeichen, wirft Episoden raus, führt Listen zusammen", () => {
    const l = baue(bew, wl);
    expect(l.map((x: { id: string }) => x.id).sort()).toEqual(["tt1", "tt3"]);
    expect(l.find((x: { id: string }) => x.id === "tt1")).toMatchObject({ t: "Der Film", r: 8, w: 1, g: ["Drama", "Krimi"] });
    expect(l.find((x: { id: string }) => x.id === "tt3")).toMatchObject({ typ: "s", r: null, w: 1 });
  });
});

describe("tippsHolen", () => {
  it("nimmt Neues, wirft Gesehenes raus und merkt sich den Anbieter", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      const antwort = url.includes("/discover/movie") && url.includes("with_watch_providers=8")
        ? { results: [{ id: 1, title: "Alt Bekannt", release_date: "2020-01-01", vote_average: 8.5, genre_ids: [18] }, { id: 2, title: "Ganz Neu", release_date: "2024-05-05", vote_average: 8.1, vote_count: 3000, genre_ids: [878, 53], overview: "Text" }] }
        : url.includes("/discover/") ? { results: [] } : url.includes("external_ids") ? { imdb_id: "tt222" } : { Response: "True", Ratings: [{ Source: "Rotten Tomatoes", Value: "88%" }] };
      return { ok: true, json: async () => antwort };
    });
    const t = await tippsHolen([{ id: "tt111", t: "Alt bekannt", y: 2020 }], { tmdb: "abc", omdb: "k" });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ imdb: "tt222", t: "Ganz Neu", nf: true, prime: false, rt: 88, g: ["Science-Fiction", "Thriller"] });
  }, 60000);
  it("lässt Bollywood (Originalsprache Hindi u. ä.) weg", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      const antwort = url.includes("/discover/movie") && url.includes("with_watch_providers=8")
        ? { results: [{ id: 5, title: "Dilwale", release_date: "1995-10-20", vote_average: 8.0, vote_count: 99999, original_language: "hi", genre_ids: [10749] }, { id: 6, title: "Gut", release_date: "2024-05-05", vote_average: 8.1, vote_count: 5000, original_language: "en", genre_ids: [18] }] }
        : url.includes("/discover/") ? { results: [] } : url.includes("external_ids") ? { imdb_id: "tt333" } : { Response: "True", Ratings: [] };
      return { ok: true, json: async () => antwort };
    });
    const t = await tippsHolen([], { tmdb: "abc", omdb: "" });
    expect(t.map((x) => x.t)).toEqual(["Gut"]);
    expect(t[0].ol).toBe("en");
  }, 60000);
});

describe("kuerzen", () => {
  it("schneidet am Wortende mit Auslassung, nie mitten im Wort", async () => {
    const { kuerzen } = await import("./filme");
    expect(kuerzen("Kurz", 280)).toBe("Kurz");
    const t = kuerzen("Während die Mitglieder des Dämonentöter-Korps unter der Leitung ".repeat(8), 100);
    expect(t.length).toBeLessThanOrEqual(100);
    expect(t.endsWith("…")).toBe(true);
    expect(t).not.toMatch(/Däm…$|Korp…$/);
  });
});
