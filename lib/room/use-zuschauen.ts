"use client";

import { useSyncExternalStore } from "react";

import { hoereZuschauen, leseZuschauen, type Zuschauen } from "@/lib/room/zuschauen";

export function useZuschauen(roomCode: string | null | undefined): Zuschauen | null {
  const wert = useSyncExternalStore(hoereZuschauen, leseZuschauen, () => null);
  return roomCode && wert?.roomCode === roomCode ? wert : null;
}
