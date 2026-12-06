"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  productId: string;
  farmId: string;
  farmSlug: string;
  farmNameEn: string;
  farmNameAr: string;
  /** Shown as an estimate; the server sets the real fee when the order is placed. */
  farmDeliveryFils: number;
  /** A demo farm delivers nothing; the checkout says so before any details are typed. */
  farmIsDemo?: boolean;
  nameEn: string;
  nameAr: string;
  unitEn: string;
  unitAr: string;
  priceFils: number;
  qty: number;
  /** Stock at the time the line was added; the server checks again on order. */
  maxQty: number;
};

type CartState = {
  lines: CartLine[];
  /** Where the visitor came from, e.g. a QR code at a stall. Sent with the order. */
  source: string | null;
  add: (line: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  setSource: (source: string) => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      source: null,
      add: (line, qty = 1) =>
        set((state) => {
          // One order goes to one farm. A new farm starts a new cart.
          const sameFarm = state.lines.every((existing) => existing.farmId === line.farmId);
          const lines = sameFarm ? [...state.lines] : [];
          const index = lines.findIndex((existing) => existing.productId === line.productId);
          if (index >= 0) {
            const current = lines[index]!;
            lines[index] = { ...current, ...line, qty: Math.min(line.maxQty, current.qty + qty) };
          } else {
            lines.push({ ...line, qty: Math.min(line.maxQty, Math.max(1, qty)) });
          }
          return { lines };
        }),
      setQty: (productId, qty) =>
        set((state) => ({
          lines: state.lines
            .map((line) =>
              line.productId === productId
                ? { ...line, qty: Math.min(line.maxQty, Math.max(0, Math.floor(qty))) }
                : line,
            )
            .filter((line) => line.qty > 0),
        })),
      remove: (productId) =>
        set((state) => ({ lines: state.lines.filter((line) => line.productId !== productId) })),
      clear: () => set({ lines: [] }),
      setSource: (source) => set({ source }),
    }),
    { name: "mahsool-cart", version: 2, migrate: () => ({ lines: [], source: null }) },
  ),
);

export function cartSubtotalFils(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceFils * line.qty, 0);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

/** True once the persisted cart has been read from localStorage. */
export function useCartHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

/** Cart count that is 0 on the server and on first paint, to avoid a hydration mismatch. */
export function useCartCount(): number {
  const hydrated = useCartHydrated();
  const lines = useCart((state) => state.lines);
  return hydrated ? cartCount(lines) : 0;
}
