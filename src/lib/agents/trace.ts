import { desc, eq, inArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { agentRuns, agentSteps, farms, type AgentKey, type AgentRun, type AgentStep } from "@/lib/db/schema";
import { redactData, redactText } from "@/lib/domain/privacy";
import { newId } from "@/lib/utils/ids";
import type { Bilingual, GuardVerdict, LiveStep, RunStatus, TraceStep } from "./types";

/**
 * Every run is written down as it happens: what came in, what the agent
 * thought, each tool it called and what came back, each guardrail decision.
 * Phone numbers and emails are scrubbed before anything is stored.
 */
export async function startRun(
  db: DbOrTx,
  run: {
    agent: AgentKey;
    farmId: string | null;
    model: string;
    eventId?: string | null;
    parentRunId?: string | null;
    isEval?: boolean;
  },
): Promise<string> {
  const id = newId("run");
  await db.insert(agentRuns).values({
    id,
    agent: run.agent,
    farmId: run.farmId,
    model: run.model,
    eventId: run.eventId ?? null,
    parentRunId: run.parentRunId ?? null,
    isEval: run.isEval ?? false,
  });
  return id;
}

export class Trace {
  private idx = 0;

  constructor(
    private readonly db: Db,
    readonly runId: string,
    private readonly agent: AgentKey,
    private readonly onStep?: (step: LiveStep) => void,
  ) {}

  get count(): number {
    return this.idx;
  }

  async add(step: TraceStep): Promise<void> {
    const idx = this.idx;
    this.idx += 1;
    const data = step.data ? redactData(step.data) : null;
    await this.db.insert(agentSteps).values({
      id: newId("step"),
      runId: this.runId,
      idx,
      kind: step.kind,
      name: step.name ?? null,
      text: step.text ? redactText(step.text).slice(0, 4000) : null,
      data,
      ok: step.ok ?? true,
      ms: step.ms ?? null,
    });
    this.onStep?.({
      runId: this.runId,
      agent: this.agent,
      idx,
      kind: step.kind,
      name: step.name ?? null,
      ok: step.ok ?? true,
      note: noteOf(data),
      outcome: outcomeOf(data),
    });
  }
}

export async function finishRun(
  db: DbOrTx,
  runId: string,
  end: {
    status: RunStatus;
    summary: Bilingual;
    inputTokens: number;
    outputTokens: number;
    stepCount: number;
    model?: string;
    error?: string;
  },
): Promise<void> {
  await db
    .update(agentRuns)
    .set({
      status: end.status,
      summaryEn: redactText(end.summary.en),
      summaryAr: redactText(end.summary.ar),
      inputTokens: end.inputTokens,
      outputTokens: end.outputTokens,
      stepCount: end.stepCount,
      error: end.error ?? null,
      finishedAt: new Date(),
      ...(end.model ? { model: end.model } : {}),
    })
    .where(eq(agentRuns.id, runId));
}

function noteOf(data: Record<string, unknown> | null | undefined): Bilingual | null {
  const note = data?.note as Partial<Bilingual> | undefined;
  return note && typeof note.en === "string" && typeof note.ar === "string" ? { en: note.en, ar: note.ar } : null;
}

function outcomeOf(data: Record<string, unknown> | null | undefined): GuardVerdict["outcome"] | null {
  const outcome = data?.outcome;
  return outcome === "allow" || outcome === "needs_approval" || outcome === "block" ? outcome : null;
}

/* -------------------------------------------------------------------------- */
/* Reading traces back                                                         */
/* -------------------------------------------------------------------------- */

export type PublicStep = {
  idx: number;
  kind: AgentStep["kind"];
  name: string | null;
  ok: boolean;
  ms: number | null;
  note: Bilingual | null;
  /** For a guardrail step: what the rule decided. */
  outcome: GuardVerdict["outcome"] | null;
  /** Free text. Present only for demo farms, or for a signed-in host. */
  text: string | null;
};

export type PublicRun = {
  id: string;
  agent: AgentKey;
  parentRunId: string | null;
  status: AgentRun["status"];
  model: string;
  summary: Bilingual;
  farm: { nameEn: string; nameAr: string; isDemo: boolean } | null;
  startedAt: string;
  ms: number | null;
  tokens: number;
  steps: PublicStep[];
};

/**
 * Recent runs for the agent room. Free text is shown only when the farm is a
 * demo farm (there is no real person behind it) or the viewer is the host.
 */
export async function listRuns(
  db: DbOrTx,
  options: { limit?: number; farmId?: string; full?: boolean; includeEvals?: boolean } = {},
): Promise<PublicRun[]> {
  const rows = await db
    .select({ run: agentRuns, farm: { nameEn: farms.nameEn, nameAr: farms.nameAr, isDemo: farms.isDemo } })
    .from(agentRuns)
    .leftJoin(farms, eq(agentRuns.farmId, farms.id))
    .where(options.farmId ? eq(agentRuns.farmId, options.farmId) : undefined)
    .orderBy(desc(agentRuns.startedAt))
    .limit(options.limit ?? 20);
  const wanted = rows.filter((row) => options.includeEvals || !row.run.isEval);
  if (wanted.length === 0) return [];

  const steps = await db
    .select()
    .from(agentSteps)
    .where(
      inArray(
        agentSteps.runId,
        wanted.map((row) => row.run.id),
      ),
    )
    .orderBy(agentSteps.idx);

  return wanted.map(({ run, farm }) => {
    const showText = Boolean(options.full || farm?.isDemo);
    return {
      id: run.id,
      agent: run.agent,
      parentRunId: run.parentRunId,
      status: run.status,
      model: run.model,
      summary: { en: run.summaryEn, ar: run.summaryAr },
      farm: farm?.nameEn ? farm : null,
      startedAt: run.startedAt.toISOString(),
      ms: run.finishedAt ? run.finishedAt.getTime() - run.startedAt.getTime() : null,
      tokens: run.inputTokens + run.outputTokens,
      steps: steps
        .filter((step) => step.runId === run.id)
        .map((step) => ({
          idx: step.idx,
          kind: step.kind,
          name: step.name,
          ok: step.ok,
          ms: step.ms,
          note: noteOf(step.data),
          outcome: outcomeOf(step.data),
          text: showText ? step.text : null,
        })),
    };
  });
}
