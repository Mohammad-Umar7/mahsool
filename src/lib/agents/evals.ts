import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Results of the last eval run, written by `npm run evals` into
 * evals/results.json. There is nothing here until that has been run with a
 * real model, and the agent room says so.
 */
export type EvalResult = {
  id: string;
  title: { en: string; ar: string };
  agent: string;
  passed: boolean;
  checks: Array<{ name: string; passed: boolean; detail?: string }>;
  ms: number;
  tokens: number;
};

export type EvalReport = {
  ranAt: string;
  model: string;
  passed: number;
  total: number;
  results: EvalResult[];
};

export function readEvalReport(): EvalReport | null {
  try {
    const file = join(process.cwd(), "evals", "results.json");
    if (!existsSync(file)) return null;
    const report = JSON.parse(readFileSync(file, "utf8")) as EvalReport;
    return Array.isArray(report.results) && typeof report.model === "string" ? report : null;
  } catch {
    return null;
  }
}
