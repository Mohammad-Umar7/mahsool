"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DeskState } from "@/lib/agents/desk";
import type { LiveStep } from "@/lib/agents/types";
import type { AgentKey, OrderStatus } from "@/lib/db/schema";
import { postJson } from "@/lib/http/post";

export type DeskError = "busy" | "rate" | "generic";

type DoneLine = {
  type: "done";
  offline: boolean;
  status: string;
  approvals: string[];
  reply: { id: string; text: string; agent: AgentKey | null; via: "voice" | "text" | "system" };
};

type Line = { type: "step"; step: LiveStep } | DoneLine | { type: "error" };

/** The farmer's page keeps itself fresh, and shows the agents' steps as they happen. */
export function useDesk(token: string, initial: DeskState) {
  const [state, setState] = useState(initial);
  /** Steps of the run in progress; null when nothing is running. */
  const [live, setLive] = useState<LiveStep[] | null>(null);
  /** Steps of the last finished run, kept so the farmer can look back at what happened. */
  const [last, setLast] = useState<{ replyId: string; steps: LiveStep[] } | null>(null);
  /** What the farmer just said, shown at once while the agents work. */
  const [saying, setSaying] = useState<{ text: string; via: "voice" | "text" } | null>(null);
  const [error, setError] = useState<DeskError | null>(null);
  const running = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/voice/${token}/state`, { cache: "no-store" });
      const data = (await response.json()) as { ok: boolean; state?: DeskState };
      if (data.ok && data.state) setState(data.state);
    } catch {
      /* keep what is on screen; the next poll tries again */
    }
  }, [token]);

  // New orders arrive while the farmer is not looking; check quietly while the page is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!running.current && document.visibilityState === "visible") void refresh();
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const say = useCallback(
    async (text: string, via: "voice" | "text"): Promise<DoneLine | null> => {
      const clean = text.trim();
      if (!clean || running.current) return null;
      running.current = true;
      setSaying({ text: clean, via });
      setLive([]);
      setError(null);
      const steps: LiveStep[] = [];
      let done: DoneLine | null = null;
      try {
        const response = await fetch(`/api/voice/${token}/say`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: clean, via }),
        });
        if (!response.ok || !response.body) {
          setError(response.status === 409 ? "busy" : response.status === 429 ? "rate" : "generic");
          return null;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            const raw = buffer.slice(0, newline).trim();
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf("\n");
            if (!raw) continue;
            const line = JSON.parse(raw) as Line;
            if (line.type === "step") {
              steps.push(line.step);
              setLive([...steps]);
            } else if (line.type === "done") {
              done = line;
            } else {
              setError("generic");
            }
          }
        }
        await refresh();
        if (done && steps.length > 0) setLast({ replyId: done.reply.id, steps });
        return done;
      } catch {
        setError("generic");
        await refresh();
        return null;
      } finally {
        running.current = false;
        setLive(null);
        setSaying(null);
      }
    },
    [token, refresh],
  );

  const decide = useCallback(
    async (id: string, decision: "approve" | "reject") => {
      const answer = await postJson<{ status: string; effect: { en: string; ar: string } }>(
        `/api/voice/${token}/approvals/${id}`,
        { decision },
      );
      await refresh();
      return answer;
    },
    [token, refresh],
  );

  const moveOrder = useCallback(
    async (code: string, to: OrderStatus) => {
      const answer = await postJson<{ status: OrderStatus }>(`/api/voice/${token}/orders/${code}`, { to });
      await refresh();
      return answer.ok;
    },
    [token, refresh],
  );

  const markSent = useCallback(
    async (id: string) => {
      const answer = await postJson<{ status: string }>(`/api/voice/${token}/outbox/${id}`, {});
      await refresh();
      return answer.ok;
    },
    [token, refresh],
  );

  return { state, live, last, saying, error, clearError: () => setError(null), say, decide, moveOrder, markSent, refresh };
}

export type Desk = ReturnType<typeof useDesk>;
