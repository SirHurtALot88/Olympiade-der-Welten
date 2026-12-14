"use client";

import { getClassColorClassName, getClassIconSrc } from "./classVisuals";
import { RasseIkon } from "./RaceIcon";

type ClassIconProps = {
  classNameValue: string | null | undefined;
  showLabel?: boolean;
  className?: string;
  iconClassName?: string;
};

export default function ClassIcon({
  classNameValue,
  showLabel = true,
  className = "",
  iconClassName = "",
}: ClassIconProps) {
  const label = classNameValue?.trim() || "—";
  const src = getClassIconSrc(classNameValue);
  const colorClassName = getClassColorClassName(classNameValue);

  return (
    <span
      className={`class-icon-chip ${colorClassName}${showLabel ? " has-label" : ""}${className ? ` ${className}` : ""}`}
      title={label}
    >
      {src ? (
        <img
          className={`class-icon${iconClassName ? ` ${iconClassName}` : ""}`}
          src={src}
          alt={label}
          width={32}
          height={32}
          loading="eager"
          decoding="async"
          fetchPriority="low"
        />
      ) : null}
      {showLabel ? <span className="class-icon-label">{label}</span> : null}
    </span>
  );
}

/** Kleines Klassen-Icon vor einem Klassennamen (Icons-Stufe, Chris 14.12.); Maße inline, siehe `DisziplinIkon`. */
export function KlasseIkon({ klasse, size = "1.15em" }: { klasse: string | null | undefined; size?: string }) {
  const src = getClassIconSrc(klasse);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={16}
      height={16}
      loading="lazy"
      decoding="async"
      className="klasse-ikon"
      style={{ display: "inline-block", position: "static", width: size, height: size, objectFit: "contain", flex: "none", verticalAlign: "-0.2em", marginRight: "0.3em" }}
    />
  );
}

/** „Sprinter · Human“ mit Klassen- und Rassen-Icon, ein Baustein für alle Kopfzeilen von Spielern. */
export function KlasseUndRasse({ klasse, rasse, size }: { klasse: string | null | undefined; rasse: string | null | undefined; size?: string }) {
  return (
    <>
      <KlasseIkon klasse={klasse} size={size} />
      {klasse}
      {klasse && rasse ? " · " : null}
      <RasseIkon race={rasse} size={size} />
      {rasse}
    </>
  );
}
