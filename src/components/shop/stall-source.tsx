"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/cart/store";

/** Remember that this visitor arrived by scanning the QR code at the stall. */
export function StallSource({ code }: { code: string }) {
  const setSource = useCart((state) => state.setSource);
  useEffect(() => setSource(`stall-qr:${code}`), [code, setSource]);
  return null;
}
