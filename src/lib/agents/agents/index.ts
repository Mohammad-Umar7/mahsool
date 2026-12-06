import type { AgentKey } from "@/lib/db/schema";
import type { AgentSpec } from "../types";
import { majlis } from "./majlis";
import { mandoob } from "./mandoob";
import { mawsim } from "./mawsim";
import { mudheef } from "./mudheef";
import { tajir } from "./tajir";

/** The whole team, in the order it is shown in the agent room. */
export const AGENTS: Record<AgentKey, AgentSpec> = { majlis, tajir, mandoob, mawsim, mudheef };

export const AGENT_ORDER: AgentKey[] = ["majlis", "tajir", "mandoob", "mawsim", "mudheef"];

export { majlis, mandoob, mawsim, mudheef, tajir };
