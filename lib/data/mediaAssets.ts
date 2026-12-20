import playerPortraitIds from "@/data/generated/player-portrait-ids.json";
import portraitFileIndex from "@/data/generated/portrait-files.json";
import teamLogoFileIndex from "@/data/generated/team-logo-files.json";
import teamLogoMap from "@/data/generated/team-logo-map.json";
import type { Player, Team } from "@/lib/data/olyDataTypes";
import { PLAYER_PORTRAIT_OVERRIDES } from "@/lib/data/playerPortraitOverrides";
import {
  appendMediaImageVariant,
  type MediaImageVariant,
} from "@/lib/media/mediaThumbnailConfig";

export type { MediaImageVariant };
export { appendMediaImageVariant };

const teamLogoPathByTeamId = teamLogoMap as Record<string, string>;
// Der Browser kennt nur die Id-Liste (ob ein Porträt in der Karte steht), nicht die Dateipfade.
// Die volle Karte (alte Mac-Pfade, ~0,4 MB) liegt in lib/data/playerPortraitMap.ts, nur Server.
// Liste neu erzeugen: npm run portraits:ids
const portraitMappedIds: ReadonlySet<string> = new Set([
  ...(playerPortraitIds as string[]),
  ...Object.keys(PLAYER_PORTRAIT_OVERRIDES),
]);

// Repo-relative portraits. Drop image files into public/portraits/ and run
// `npm run portraits:index` (see public/portraits/README.md) to regenerate
// data/generated/portrait-files.json. Files here always take priority over
// the legacy absolute-path map below, and with no files present this is a
// no-op (falls through to the existing map / initials fallback).
const PORTRAIT_STATIC_DIR = "/portraits";
const portraitFileBasenames = portraitFileIndex as string[];
const portraitFileByKey = new Map<string, string>();
for (const filename of portraitFileBasenames) {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) {
    continue;
  }
  const key = filename.slice(0, dot).toLowerCase();
  if (!portraitFileByKey.has(key)) {
    portraitFileByKey.set(key, filename);
  }
}

// Spieler-Ids, deren Namens-Teil von der Bilddatei abweicht (Tippfehler in der Id):
// "player-2969-lakshmi-ekelemann" -> Datei "lakshmi-ekelmann.jpg" (Name im Datenblatt: Ekelmann).
const PORTRAIT_DATEI_ALIAS: Record<string, string> = {
  "player-2969-lakshmi-ekelemann": "lakshmi-ekelmann",
};

export function getStaticPortraitUrl(playerId: string): string | null {
  if (portraitFileByKey.size === 0) {
    return null;
  }

  const idKey = PORTRAIT_DATEI_ALIAS[playerId.toLowerCase()] ?? playerId.toLowerCase();
  const byId = portraitFileByKey.get(idKey);
  if (byId) {
    return `${PORTRAIT_STATIC_DIR}/${byId}`;
  }

  // Player ids look like "player-0001-umbros" — the part after the 4-digit
  // number is a name slug, so a file named "umbros.jpg" also matches.
  const slugMatch = idKey.match(/^player-\d+-(.+)$/);
  if (slugMatch) {
    const bySlug = portraitFileByKey.get(slugMatch[1]);
    if (bySlug) {
      return `${PORTRAIT_STATIC_DIR}/${bySlug}`;
    }
    // Doppelnamen: Spieler-Id "columbra-and-dovian", Datei "columbra-dovian.jpg".
    const ohneUnd = slugMatch[1].replace(/-and-/g, "-");
    const byOhneUnd = ohneUnd !== slugMatch[1] ? portraitFileByKey.get(ohneUnd) : undefined;
    if (byOhneUnd) {
      return `${PORTRAIT_STATIC_DIR}/${byOhneUnd}`;
    }
  }

  return null;
}

export function getTeamLogoPathById(teamId: string) {
  return teamLogoPathByTeamId[teamId] ?? null;
}

// Repo-relative team logos. Drop image files into public/team-logos/ and run
// `npm run team-logos:index` (see public/team-logos/README.md) to regenerate
// data/generated/team-logo-files.json. Files here always take priority over
// the legacy absolute-path map below, and with no files present this is a
// no-op (falls through to the existing map / initials fallback).
//
// Team ids in this game are already short codes (e.g. "A-A"), so unlike
// portraits there is no separate "name slug" to also match against — the
// file is simply named "<teamId>.<ext>" (case-insensitive).
const TEAM_LOGO_STATIC_DIR = "/team-logos";
const teamLogoFileBasenames = teamLogoFileIndex as string[];
const teamLogoFileByKey = new Map<string, string>();
for (const filename of teamLogoFileBasenames) {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) {
    continue;
  }
  const key = filename.slice(0, dot).toLowerCase();
  if (!teamLogoFileByKey.has(key)) {
    teamLogoFileByKey.set(key, filename);
  }
}

export function getStaticTeamLogoUrl(teamId: string): string | null {
  if (teamLogoFileByKey.size === 0) {
    return null;
  }

  const byId = teamLogoFileByKey.get(teamId.toLowerCase());
  if (byId) {
    return `${TEAM_LOGO_STATIC_DIR}/${byId}`;
  }

  return null;
}

export type MediaBrowserUrlOptions = {
  variant?: MediaImageVariant;
};

/**
 * Große Porträt-Fassung (1024 px, WebP) unter `public/portraits-1024/<name>.webp` - NUR für das große Porträt im
 * Überblick des Spielerprofils (Chris, 16.12.). Überall sonst bleibt das 400er unter `/portraits/`. Gibt `null`
 * zurück, wenn die URL keine statische Porträtdatei ist (dann bleibt es beim Original); fehlt die Datei auf dem
 * Server, fällt die Anzeige per `onError` auf die 400er-URL zurück (Komponente `GrossesPortraet`).
 */
export function getGrossePortraetUrl(portraitUrl: string | null | undefined): string | null {
  const treffer = /^\/portraits\/([^/?#]+)\.(?:jpe?g|png|webp)(?:[?#].*)?$/i.exec(portraitUrl ?? "");
  return treffer ? `/portraits-1024/${treffer[1]}.webp` : null;
}

export function getPlayerPortraitBrowserUrl(
  playerId: string,
  portraitUrl?: string | null,
  portraitPath?: string | null,
  options?: MediaBrowserUrlOptions,
) {
  const variant = options?.variant ?? "default";

  if (portraitUrl?.startsWith("http://") || portraitUrl?.startsWith("https://") || (portraitUrl?.startsWith("/") && !portraitUrl.startsWith("/Users/"))) {
    return appendMediaImageVariant(portraitUrl, variant);
  }

  if (portraitPath?.startsWith("/") && !portraitPath.startsWith("/Users/")) {
    return appendMediaImageVariant(portraitPath, variant);
  }

  const staticPortraitUrl = getStaticPortraitUrl(playerId);
  if (staticPortraitUrl) {
    return staticPortraitUrl;
  }

  if (portraitMappedIds.has(playerId) || portraitPath?.startsWith("/Users/")) {
    return appendMediaImageVariant(`/api/media/player-portrait/${encodeURIComponent(playerId)}`, variant);
  }

  return null;
}

export function getTeamLogoBrowserUrl(teamId: string, logoPath?: string | null, options?: MediaBrowserUrlOptions) {
  const variant = options?.variant ?? "default";

  if (logoPath?.startsWith("/") && !logoPath.startsWith("/Users/")) {
    return appendMediaImageVariant(logoPath, variant);
  }

  const staticTeamLogoUrl = getStaticTeamLogoUrl(teamId);
  if (staticTeamLogoUrl) {
    // Die Wappen sind 1024 px gross (rund 280 KB). In Tabellen mit 20 bis 40 Zeilen kamen sie nicht schnell genug an und
    // die Zellen blieben leer (Sichtung 20.12.): wer eine kleine Stufe will, bekommt sie ueber die Medien-Route
    // (64 px bzw. 280 px, WebP, gecacht); ohne Stufe bleibt es bei der statischen Datei.
    if (variant === "thumb" || variant === "preview") {
      return appendMediaImageVariant(`/api/media/team-logo/${encodeURIComponent(teamId)}`, variant);
    }
    return staticTeamLogoUrl;
  }

  if (teamLogoPathByTeamId[teamId] || logoPath?.startsWith("/Users/")) {
    return appendMediaImageVariant(`/api/media/team-logo/${encodeURIComponent(teamId)}`, variant);
  }

  return null;
}

export function getTeamLogoModel(
  team: Pick<Team, "teamId" | "name" | "logoPath">,
  options?: MediaBrowserUrlOptions,
) {
  const src = getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null, options);
  const initials =
    team.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?";

  return { src, initials };
}

/**
 * DIE eine Regel fuer das Kuerzel, das anstelle eines fehlenden Portraits steht.
 *
 * Es gab hier zwei Formeln nebeneinander: diese (Anfangsbuchstaben der ersten
 * zwei Namensteile) und ein `name.slice(0, 2).toUpperCase()` in Buehne, Drawer,
 * Hover-Karte und Aufstellungs-Labor. Am Live-Abbild vom 11.08. unterschieden
 * sie sich bei 2957 von 2984 Spielern — "Umbros" stand einmal als "U" und
 * einmal als "UM" auf dem Schirm, derselbe Spieler in zwei Ansichten. Deshalb
 * ist das Kuerzel jetzt exportiert und jede Stelle ruft dieselbe Funktion.
 */
export function getPlayerPortraitInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

export function getPlayerPortraitMediaModel(player: Pick<Player, "id" | "name" | "portraitUrl" | "portraitPath">) {
  const src = getPlayerPortraitBrowserUrl(player.id, player.portraitUrl, player.portraitPath);
  const initials = getPlayerPortraitInitials(player.name);

  return {
    src,
    thumbSrc: appendMediaImageVariant(src, "thumb"),
    previewSrc: appendMediaImageVariant(src, "preview"),
    initials,
  };
}

export function attachTeamLogoPath(team: Team): Team {
  return {
    ...team,
    logoPath: team.logoPath ?? teamLogoPathByTeamId[team.teamId] ?? null,
  };
}

export function getMediaMappingSummary() {
  return {
    mappedTeamLogos: Object.keys(teamLogoPathByTeamId).length,
    mappedPlayerPortraits: portraitMappedIds.size,
    staticPortraitFiles: portraitFileByKey.size,
    staticTeamLogoFiles: teamLogoFileByKey.size,
  };
}
