"use client";

export function DruckKnopf() {
  return (
    <button type="button" className="bst-btn" onClick={() => window.print()}>
      Liste drucken (Tipp: vorher nach Ordner sortieren)
    </button>
  );
}
