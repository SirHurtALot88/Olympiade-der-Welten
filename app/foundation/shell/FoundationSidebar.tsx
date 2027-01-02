"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { FoundationAreaIcon } from "@/app/foundation/shell/foundation-nav-icons";

import { getAppVersionBadge } from "@/lib/app-version";
import {
  FOUNDATION_NAV_GROUPS,
  isFoundationNavViewActive,
  NUR_ENTWICKLER_ANSICHTEN,
  VORSTAND_PUNKT,
  type FoundationNavGroup,
  type FoundationNavItem,
} from "@/lib/foundation/foundation-nav-config";
import type { FoundationNavAttentionMap } from "@/lib/foundation/foundation-nav-attention";
import {
  applyFoundationSidebarOrder,
  loadFoundationPins,
  loadFoundationSidebarOrder,
  loadFoundationZuletzt,
  reorderFoundationSidebarItems,
  saveFoundationPins,
  saveFoundationSidebarOrder,
  saveFoundationZuletzt,
  toggleFoundationPin,
  type FoundationZuletzt,
} from "@/lib/foundation/foundation-sidebar-order";
import { getDefaultFoundationViewTarget, type FoundationViewId } from "@/lib/foundation/foundation-view-routing";

/**
 * MENÜLEISTE (Chris, 2.1.): sechs Bereiche und das Zahnrad „Hilfe“. Die Namen sind immer lesbar; Maus oder Tastatur klappt die
 * Seiten eines Bereichs daneben auf, jede mit einer aktuellen Zeile und einem Stern zum Anheften. Ein Klick auf den Bereich öffnet
 * die Seite, auf der man dort zuletzt war. Tasten 1 bis 6 springen in die Bereiche.
 */
type FoundationSidebarProps = {
  activeView: FoundationViewId;
  onNavigate: (view: FoundationViewId) => void;
  onPrefetchView?: (view: FoundationViewId) => void;
  attentionByViewId?: FoundationNavAttentionMap;
  zahlByViewId?: Partial<Record<string, number>>;
  /** „Aktives Team“-Wahl; liegt mit Spielständen und Version im Menü am Wappen. */
  teamPicker?: ReactNode;
  teamCrest?: ReactNode;
  teamName?: string | null;
  onOpenOffice?: () => void;
  /** „Start“ muss das Office schließen, sonst bleibt man auf dessen Reiter. */
  onOpenStart?: () => void;
  officeAktiv?: boolean;
  /** Wird erst beim Aufklappen gerechnet. */
  kurzinfo?: () => Partial<Record<string, string>>;
  tastenAus?: boolean;
};

// Kurze Absicht vor dem Aufklappen und eine Gnadenfrist beim Verlassen, damit der Weg ins Feld nicht abreißt.
const AUF_MS = 120;
const ZU_MS = 260;

const APP_VERSION_BADGE = getAppVersionBadge();

function sichtbareItems(group: FoundationNavGroup) {
  return group.items.filter((item) => !NUR_ENTWICKLER_ANSICHTEN.has(item.id));
}

export default function FoundationSidebar({
  activeView,
  onNavigate,
  onPrefetchView,
  attentionByViewId,
  zahlByViewId,
  teamPicker,
  teamCrest,
  teamName,
  onOpenOffice,
  onOpenStart,
  officeAktiv = false,
  kurzinfo,
  tastenAus = false,
}: FoundationSidebarProps) {
  const [navGroups, setNavGroups] = useState(FOUNDATION_NAV_GROUPS);
  const [pins, setPins] = useState<FoundationViewId[]>([]);
  // Werkstatt ist ein Werkzeug zum Figuren-Prüfen, kein Teil des Spiels: den Punkt sieht nur, wer /werkstatt schon einmal geöffnet hat.
  const [werkstattBekannt, setWerkstattBekannt] = useState(false);
  useEffect(() => {
    try {
      setWerkstattBekannt(window.localStorage.getItem("oly:werkstatt") === "1");
    } catch {}
  }, []);
  const [offen, setOffen] = useState<FoundationNavGroup["id"] | null>(null);
  const [feldTop, setFeldTop] = useState(8);
  const [menueOffen, setMenueOffen] = useState(false);
  const asideRef = useRef<HTMLElement | null>(null);
  const feldRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zuletzt = useRef<FoundationZuletzt>({});
  const gezogen = useRef<{ groupId: FoundationNavGroup["id"]; itemId: FoundationViewId } | null>(null);
  const [zieht, setZieht] = useState<FoundationViewId | null>(null);

  const stoppeTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stoppeTimer, []);

  useEffect(() => {
    setNavGroups(applyFoundationSidebarOrder(FOUNDATION_NAV_GROUPS, loadFoundationSidebarOrder()));
    setPins(loadFoundationPins());
    zuletzt.current = { ...loadFoundationZuletzt(), ...zuletzt.current };
  }, []);

  const istAktiv = (id: FoundationViewId) => {
    if (id === VORSTAND_PUNKT) return officeAktiv;
    if (id === "homeV2" && officeAktiv) return false;
    return isFoundationNavViewActive(activeView, id);
  };
  const aktiveGruppe = navGroups.find((group) => group.items.some((item) => istAktiv(item.id))) ?? null;
  const aktiveSeite = aktiveGruppe?.items.find((item) => istAktiv(item.id))?.id ?? null;

  useEffect(() => {
    if (!aktiveGruppe || !aktiveSeite) return;
    zuletzt.current = { ...loadFoundationZuletzt(), [aktiveGruppe.id]: aktiveSeite };
    saveFoundationZuletzt(zuletzt.current);
  }, [aktiveGruppe?.id, aktiveSeite]); // eslint-disable-line react-hooks/exhaustive-deps

  const schliesse = () => {
    stoppeTimer();
    setOffen(null);
  };

  const oeffne = (item: FoundationNavItem) => {
    schliesse();
    if (item.id === VORSTAND_PUNKT) onOpenOffice?.();
    else if (item.id === "homeV2" && onOpenStart) onOpenStart();
    else onNavigate(getDefaultFoundationViewTarget(item.id));
  };

  /** Klick auf den Bereich oder Zahlentaste: die zuletzt besuchte Seite, sonst die erste. */
  const oeffneBereich = (group: FoundationNavGroup) => {
    const items = sichtbareItems(group);
    const ziel = items.find((item) => item.id === zuletzt.current[group.id]) ?? items[0];
    if (ziel) oeffne(ziel);
  };
  const oeffneBereichRef = useRef(oeffneBereich);
  oeffneBereichRef.current = oeffneBereich;
  const gruppenRef = useRef(navGroups);
  gruppenRef.current = navGroups;

  useEffect(() => {
    if (tastenAus) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (!/^[1-6]$/.test(event.key)) return;
      const el = event.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const group = gruppenRef.current.filter((g) => g.id !== "system")[Number(event.key) - 1];
      if (group) {
        event.preventDefault();
        oeffneBereichRef.current(group);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tastenAus]);

  const zeigeFeld = (id: FoundationNavGroup["id"], sofort = false) => {
    stoppeTimer();
    if (sofort || offen) setOffen(id);
    else timer.current = setTimeout(() => setOffen(id), AUF_MS);
  };
  const verlasse = () => {
    stoppeTimer();
    timer.current = setTimeout(() => setOffen(null), ZU_MS);
  };

  // Das Feld steht neben seinem Bereich und bleibt ganz im Fenster.
  useLayoutEffect(() => {
    if (!offen) return;
    const knopf = asideRef.current?.querySelector<HTMLElement>(`[data-testid="foundation-area-${offen}"]`);
    const feld = feldRef.current;
    if (!knopf || !feld) return;
    const oben = knopf.getBoundingClientRect().top;
    const hoehe = feld.offsetHeight;
    setFeldTop(Math.max(8, Math.min(oben, window.innerHeight - hoehe - 8)));
  }, [offen]);

  // Ein Tipp neben die Leiste schließt Feld und Wappen-Menü (Touch hat kein „Maus raus“).
  useEffect(() => {
    if (!offen && !menueOffen) return undefined;
    const draussen = (event: PointerEvent) => {
      if (asideRef.current?.contains(event.target as Node)) return;
      setOffen(null);
      setMenueOffen(false);
    };
    document.addEventListener("pointerdown", draussen);
    return () => document.removeEventListener("pointerdown", draussen);
  }, [offen, menueOffen]);

  const verschiebe = (groupId: FoundationNavGroup["id"], quelle: FoundationViewId, ziel: FoundationViewId) => {
    setNavGroups((gruppen) =>
      gruppen.map((group) => {
        if (group.id !== groupId) return group;
        const alt = group.items.map((item) => item.id);
        const neu = reorderFoundationSidebarItems(alt, quelle, ziel);
        if (neu.every((id, index) => id === alt[index])) return group;
        saveFoundationSidebarOrder({ ...(loadFoundationSidebarOrder() ?? {}), [groupId]: neu });
        const nachId = new Map(group.items.map((item) => [item.id, item]));
        return { ...group, items: neu.map((id) => nachId.get(id)!).filter(Boolean) };
      }),
    );
  };

  const schalteStern = (id: FoundationViewId) => {
    setPins((alt) => {
      const neu = toggleFoundationPin(alt, id);
      saveFoundationPins(neu);
      return neu;
    });
  };

  const alleItems = navGroups.flatMap(sichtbareItems);
  const gepinnt = pins.map((id) => alleItems.find((item) => item.id === id)).filter((item): item is FoundationNavItem => Boolean(item));
  const info = offen ? (kurzinfo?.() ?? {}) : {};

  const zeichen = (items: FoundationNavItem[]) => {
    const zahl = items.reduce((summe, item) => summe + (zahlByViewId?.[item.id] ?? 0), 0);
    if (zahl > 0) return { text: String(Math.min(zahl, 99)), art: "zahl" };
    return items.some((item) => attentionByViewId?.[item.id]) ? { text: "!", art: "attention" } : null;
  };

  const renderGruppe = (group: FoundationNavGroup, nummer: number) => {
    const items = sichtbareItems(group);
    const marke = zeichen(items);
    const auf = offen === group.id;
    const aktiv = aktiveGruppe?.id === group.id;
    return (
      <div
        key={group.id}
        className={`oly-menue-bereich${group.id === "system" ? " is-hilfe" : ""}`}
        data-menue-bereich={group.id}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") zeigeFeld(group.id);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") verlasse();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) verlasse();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && auf) {
            schliesse();
            event.currentTarget.querySelector<HTMLElement>(".oly-menue-knopf")?.focus();
          }
        }}
      >
        <button
          type="button"
          className={`oly-menue-knopf${aktiv ? " is-active" : ""}`}
          data-testid={`foundation-area-${group.id}`}
          aria-expanded={auf}
          aria-current={aktiv ? "true" : undefined}
          title={nummer > 0 ? `Taste ${nummer}` : undefined}
          onFocus={(event) => {
            if (event.target.matches(":focus-visible")) zeigeFeld(group.id, true);
          }}
          onClick={() => {
            // Touch kennt kein Überfahren: der erste Tipp klappt auf, die Seite wird im Feld gewählt.
            if (window.matchMedia?.("(hover: none)").matches) setOffen(auf ? null : group.id);
            else oeffneBereich(group);
          }}
        >
          <FoundationAreaIcon areaId={group.id} />
          <span className="oly-menue-name">{group.label}</span>
          {marke ? (
            <span className="oly-menue-zahl" data-testid={`foundation-area-zahl-${group.id}`} aria-label={marke.art === "zahl" ? `${marke.text} neu` : "braucht Aufmerksamkeit"}>
              {marke.text}
            </span>
          ) : null}
        </button>
        <div ref={auf ? feldRef : undefined} className="oly-menue-feld" data-offen={auf ? "1" : "0"} style={auf ? { top: feldTop } : undefined}>
          <div className="oly-menue-feld-kopf">
            <strong>{group.label}</strong>
            <span>{group.frage}</span>
          </div>
          <ul>
            {items.map((item) => {
              const seiteAktiv = istAktiv(item.id);
              const zahl = zahlByViewId?.[item.id] ?? 0;
              const achtung = Boolean(attentionByViewId?.[item.id]);
              const stern = pins.includes(item.id);
              return (
                <li key={item.id} className={`oly-menue-zeile${zieht === item.id ? " is-dragging" : ""}`}>
                  <button
                    type="button"
                    className={`foundation-sidebar-item${seiteAktiv ? " is-active" : ""}${achtung ? " is-attention" : ""}`}
                    data-testid={`foundation-nav-${item.id}`}
                    title={item.tooltip}
                    aria-current={seiteAktiv ? "page" : undefined}
                    onClick={() => oeffne(item)}
                    onPointerEnter={() => onPrefetchView?.(item.id)}
                    onFocus={() => onPrefetchView?.(item.id)}
                    draggable
                    onDragStart={(event) => {
                      gezogen.current = { groupId: group.id, itemId: item.id };
                      setZieht(item.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", item.id);
                    }}
                    onDragEnd={() => {
                      gezogen.current = null;
                      setZieht(null);
                    }}
                    onDragOver={(event) => {
                      const zug = gezogen.current;
                      if (zug && zug.groupId === group.id && zug.itemId !== item.id) event.preventDefault();
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const zug = gezogen.current;
                      gezogen.current = null;
                      setZieht(null);
                      if (zug && zug.groupId === group.id) verschiebe(group.id, zug.itemId, item.id);
                    }}
                  >
                    <span className="foundation-sidebar-drag-handle" aria-hidden="true" title="Reihenfolge ändern">
                      ⠿
                    </span>
                    <span className="foundation-sidebar-item-label">{item.label}</span>
                    <span className="oly-menue-info">{info[item.id] ?? item.kurz}</span>
                    {zahl > 0 ? (
                      <span className="oly-menue-zahl" data-testid={`foundation-nav-zahl-${item.id}`}>
                        {Math.min(zahl, 99)}
                      </span>
                    ) : achtung ? (
                      <span className="oly-menue-zahl" data-testid={`foundation-nav-attention-${item.id}`}>
                        !
                      </span>
                    ) : null}
                    {item.badge ? (
                      <span className="foundation-sidebar-item-badge" data-testid={`foundation-nav-badge-${item.id}`}>
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="oly-menue-stern"
                    data-testid={`foundation-pin-${item.id}`}
                    aria-pressed={stern}
                    aria-label={`${item.label} anheften`}
                    title={stern ? "Nicht mehr anheften" : "Oben in der Leiste anheften"}
                    onClick={() => schalteStern(item.id)}
                  >
                    {stern ? "★" : "☆"}
                  </button>
                </li>
              );
            })}
            {/* Spieler-Werkstatt (26.12.): eigene Seite ohne Spielstand, deshalb ein Link statt einer Ansicht. */}
            {group.id === "system" && werkstattBekannt ? (
              <li className="oly-menue-zeile">
                <a className="foundation-sidebar-item" data-testid="foundation-werkstatt-link" href="/werkstatt" title="Neue Figuren prüfen: Ramonas Charaktere mit vollem Profil.">
                  <span className="foundation-sidebar-item-label">Werkstatt</span>
                  <span className="oly-menue-info">Neue Figuren prüfen</span>
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    );
  };

  return (
    <aside ref={asideRef} className="foundation-sidebar oly-menue" data-testid="foundation-sidebar" aria-label="Foundation Navigation">
      <a className="foundation-skip-link" href="#foundation-main-content">
        Zum Hauptinhalt springen
      </a>
      <div className="oly-menue-kopf">
        <button
          type="button"
          className="foundation-rail-wappen"
          data-testid="foundation-rail-wappen"
          title={teamName ? `${teamName} – Spielstand, Version und Team wählen` : "Spielstand, Version und Team wählen"}
          aria-haspopup="true"
          aria-expanded={menueOffen}
          onClick={() => {
            schliesse();
            setMenueOffen((wert) => !wert);
          }}
        >
          {teamCrest}
          <strong className="foundation-rail-wappen-name">{teamName ?? "Spielstände"}</strong>
        </button>
        <div
          className="foundation-rail-menue"
          data-testid="foundation-rail-menue"
          data-offen={menueOffen ? "1" : "0"}
          onKeyDown={(event) => {
            if (event.key === "Escape") setMenueOffen(false);
          }}
        >
          <div className="foundation-sidebar-brand">
            <Link className="foundation-sidebar-save-link" href="/">
              Spielstände
            </Link>
            <div className="foundation-sidebar-brand-row">
              <strong>Oly Manager</strong>
              <span className="foundation-sidebar-version-badge" data-testid="foundation-sidebar-version-badge" title={APP_VERSION_BADGE.title}>
                {APP_VERSION_BADGE.compact}
              </span>
            </div>
          </div>
          {teamPicker ? <div className="foundation-sidebar-team-picker">{teamPicker}</div> : null}
        </div>
      </div>
      {gepinnt.length ? (
        <div className="oly-menue-pins" data-testid="foundation-menue-pins">
          <span>angeheftet</span>
          {gepinnt.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`oly-menue-pin${istAktiv(item.id) ? " is-active" : ""}`}
              data-testid={`foundation-pinned-${item.id}`}
              title={item.tooltip}
              onClick={() => oeffne(item)}
              onPointerEnter={() => onPrefetchView?.(item.id)}
            >
              <span aria-hidden="true">★</span> {item.label}
            </button>
          ))}
        </div>
      ) : null}
      <nav className="oly-menue-bereiche">{navGroups.map((group, index) => renderGruppe(group, group.id === "system" ? 0 : index + 1))}</nav>
    </aside>
  );
}
