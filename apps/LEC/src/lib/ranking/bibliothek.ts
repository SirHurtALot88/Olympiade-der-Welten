/**
 * Game Ranking: Koop-Abend (Chris 18.12.2026): Steam-Bibliotheken von Chris und Ramona abgleichen.
 * Braucht einen Steam-Web-API-Schlüssel in der Umgebungsvariable STEAM_WEB_API_KEY auf dem Server (nie im Repo, nie an den Browser).
 * Die Spielelisten sind nur lesbar, wenn im Steam-Profil „Spieldetails“ auf öffentlich steht.
 */
import { id64Fuer } from "./forecast";

export type BesitzStatus = "ok" | "privat-oder-leer" | "keine-id" | "fehler";
export type Besitz = { id: string | null; status: BesitzStatus; appids: number[] };

const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { am: number; besitz: Besitz }>();

/** Antwort von IPlayerService/GetOwnedGames in Besitz übersetzen. */
export function besitzAusAntwort(id: string, j: unknown): Besitz {
  const games = (j as { response?: { games?: { appid?: number }[] } } | null)?.response?.games;
  if (!Array.isArray(games) || games.length === 0) return { id, status: "privat-oder-leer", appids: [] };
  return { id, status: "ok", appids: games.map((g) => g.appid).filter((a): a is number => Number.isInteger(a)) };
}

export async function besitzVon(eingabe: string, key: string): Promise<Besitz> {
  const ein = eingabe.trim().slice(0, 200);
  const hit = cache.get(ein);
  if (hit && Date.now() - hit.am < TTL_MS) return hit.besitz;
  let besitz: Besitz;
  try {
    const id = ein ? await id64Fuer(ein) : null;
    if (!id) besitz = { id: null, status: "keine-id", appids: [] };
    else {
      const r = await fetch(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(key)}&steamid=${id}&include_played_free_games=1&format=json`, {
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      besitz = r.ok ? besitzAusAntwort(id, await r.json()) : { id, status: "fehler", appids: [] };
    }
  } catch {
    besitz = { id: null, status: "fehler", appids: [] };
  }
  if (besitz.status === "ok" || besitz.status === "privat-oder-leer") cache.set(ein, { am: Date.now(), besitz });
  return besitz;
}

/** Wer besitzt was: beide, nur der erste, nur der zweite. */
export function abgleich(a: number[], b: number[]): { beide: number[]; nurA: number[]; nurB: number[] } {
  const sa = new Set(a), sb = new Set(b);
  return { beide: a.filter((x) => sb.has(x)), nurA: a.filter((x) => !sb.has(x)), nurB: b.filter((x) => !sa.has(x)) };
}
