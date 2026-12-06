import { describe, expect, it } from "vitest";
import {
  FOLLOWER_QUIET_DAYS,
  guardAudience,
  guardBroadcast,
  guardMessageText,
  guardPrice,
  guardPriceChange,
  guardPublish,
  guardRunBudget,
  guardStock,
  RUNS_PER_HOUR,
  selectRecipients,
} from "@/lib/agents/guardrails";
import type { ActiveFollower } from "@/lib/db/queries/customers";

const NOW = new Date("2026-12-06T10:00:00Z");

function follower(overrides: {
  isDemo?: boolean;
  channel?: "email" | "whatsapp";
  email?: string | null;
  phone?: string | null;
  lastMessagedDaysAgo?: number;
  unsubscribed?: boolean;
}): ActiveFollower {
  const days = overrides.lastMessagedDaysAgo;
  return {
    follow: {
      id: "fol_1",
      customerId: "cust_1",
      farmId: "farm_1",
      channel: overrides.channel ?? "whatsapp",
      consentText: "I agree",
      consentAt: NOW,
      unsubscribedAt: overrides.unsubscribed ? NOW : null,
      token: "tok",
      lastMessagedAt: days === undefined ? null : new Date(NOW.getTime() - days * 86_400_000),
      source: "web",
      createdAt: NOW,
    },
    customer: {
      id: "cust_1",
      name: "Test Person",
      phone: overrides.phone === undefined ? "+971501112233" : overrides.phone,
      email: overrides.email === undefined ? null : overrides.email,
      locale: "en",
      emirate: "dubai",
      isDemo: overrides.isDemo ?? false,
      createdAt: NOW,
    },
  };
}

describe("guardrails", () => {
  it("lets a visitor read and never write", () => {
    expect(guardAudience("visitor", "read").outcome).toBe("allow");
    expect(guardAudience("visitor", "write").outcome).toBe("block");
    expect(guardAudience("farmer", "write").outcome).toBe("allow");
    expect(guardAudience("system", "write").outcome).toBe("allow");
  });

  it("refuses prices and stock counts that make no sense", () => {
    expect(guardPrice(3800).outcome).toBe("allow");
    expect(guardPrice(0).outcome).toBe("block");
    expect(guardPrice(-5).outcome).toBe("block");
    expect(guardPrice(900_000).outcome).toBe("block");
    expect(guardStock(0).outcome).toBe("allow");
    expect(guardStock(-1).outcome).toBe("block");
    expect(guardStock(99_999).outcome).toBe("block");
  });

  it("asks the farmer before a live price moves more than 25%", () => {
    const live = { status: "live" as const, priceFils: 4000 };
    expect(guardPriceChange(live, 5000).outcome).toBe("allow"); // exactly 25%
    expect(guardPriceChange(live, 5100).outcome).toBe("needs_approval");
    expect(guardPriceChange(live, 2900).outcome).toBe("needs_approval");
    expect(guardPriceChange(live, 3600).outcome).toBe("allow");
  });

  it("lets a draft be repriced freely, because no visitor can see it", () => {
    expect(guardPriceChange({ status: "draft", priceFils: 4000 }, 9000).outcome).toBe("allow");
  });

  it("puts nothing new on sale without a yes", () => {
    expect(guardPublish({ status: "draft", stock: 10 }).outcome).toBe("needs_approval");
    expect(guardPublish({ status: "paused", stock: 10 }).outcome).toBe("allow");
    expect(guardPublish({ status: "live", stock: 10 }).outcome).toBe("allow");
    expect(guardPublish({ status: "draft", stock: 0 }).outcome).toBe("block");
  });

  it("refuses a message that carries its own link, number or email", () => {
    expect(guardMessageText("The new khalas harvest is packed and ready.").outcome).toBe("allow");
    expect(guardMessageText("Order now at https://example.test/shop today").outcome).toBe("block");
    expect(guardMessageText("Call me on 050 123 4567 for the harvest").outcome).toBe("block");
    expect(guardMessageText("Write to farm@example.test for the harvest").outcome).toBe("block");
    expect(guardMessageText("Too short").outcome).toBe("block");
    expect(guardMessageText("x".repeat(700)).outcome).toBe("block");
  });

  it("keeps prices and quantities in a message", () => {
    expect(guardMessageText("Khalas is ready: 40 dirhams for a 1 kg box, 30 boxes.").outcome).toBe("allow");
  });

  it("writes only to real followers who can be reached and were not written to this week", () => {
    const audience = selectRecipients(
      [
        follower({}),
        follower({ isDemo: true }),
        follower({ lastMessagedDaysAgo: 2 }),
        follower({ lastMessagedDaysAgo: FOLLOWER_QUIET_DAYS + 1 }),
        follower({ channel: "email", email: null }),
        follower({ channel: "email", email: "a@example.test" }),
        follower({ unsubscribed: true }),
      ],
      NOW,
    );
    expect(audience.eligible).toHaveLength(3);
    expect(audience.skipped).toEqual({ demo: 1, quiet: 1, noContact: 1 });
  });

  it("never sends to many without a yes, and has nothing to send to no one", () => {
    const some = selectRecipients([follower({})], NOW);
    expect(guardBroadcast(some).outcome).toBe("needs_approval");
    const none = selectRecipients([follower({ isDemo: true })], NOW);
    expect(guardBroadcast(none).outcome).toBe("block");
  });

  it("caps how many runs a farm can start in an hour", () => {
    expect(guardRunBudget(RUNS_PER_HOUR - 1).outcome).toBe("allow");
    expect(guardRunBudget(RUNS_PER_HOUR).outcome).toBe("block");
  });
});
