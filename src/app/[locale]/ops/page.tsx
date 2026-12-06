import type { Metadata } from "next";
import { Check, ShieldCheck, X } from "lucide-react";
import { AgentTeam } from "@/components/ops/agent-team";
import { Flow } from "@/components/ops/flow";
import { RunFeed } from "@/components/ops/run-feed";
import { LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Reveal } from "@/components/ui/reveal";
import { AGENTS } from "@/lib/agents/agents";
import { readEvalReport } from "@/lib/agents/evals";
import { GUARDRAILS } from "@/lib/agents/guardrails";
import { agentsOnline, modelId } from "@/lib/agents/model";
import { AGENT_ORDER } from "@/lib/agents/roster";
import { listRuns } from "@/lib/agents/trace";
import { getDb } from "@/lib/db/client";
import { listPendingEvents } from "@/lib/db/queries/events";
import type { AgentKey } from "@/lib/db/schema";
import { fill, getDictionary, pick, resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string }>;

/** The demo farm whose farmer's desk anyone may try. Its link is public on purpose. */
const DEMO_DESK = "demo-voice-bayt-al-dabbas";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = getDictionary(resolveLocale((await params).locale));
  return { title: t.ops.meta.title, description: t.ops.meta.description };
}

export default async function OpsPage({ params }: { params: Params }) {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);
  const copy = t.ops;
  const db = await getDb();
  const [runs, waiting] = await Promise.all([listRuns(db, { limit: 24 }), listPendingEvents(db, 50)]);
  const online = agentsOnline();
  const report = readEvalReport();
  const tools = Object.fromEntries(
    AGENT_ORDER.map((key) => [key, AGENTS[key].tools.map((tool) => ({ name: tool.name, effect: tool.effect }))]),
  ) as Record<AgentKey, Array<{ name: string; effect: "read" | "write" }>>;

  return (
    <div className="pb-8 pt-32 md:pt-40">
      {/* What this page is ---------------------------------------------------- */}
      <section className="shell">
        <Reveal>
          <p className="eyebrow">{copy.hero.eyebrow}</p>
          <h1 className="display-xl mt-4 max-w-[13ch]">{copy.hero.title}</h1>
          <p className="lede mt-6 max-w-2xl">{copy.hero.body}</p>
        </Reveal>
        <Reveal delay={0.15}>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <Chip tone={online ? "palm" : "dune"} dot>
              {online ? copy.hero.online : copy.hero.offline}
            </Chip>
            <Chip>
              {copy.hero.model}: <span className="font-mono">{modelId()}</span>
            </Chip>
            {waiting.length > 0 ? <Chip tone="sun">{fill(copy.hero.waiting, { n: waiting.length })}</Chip> : null}
          </div>
          {!online ? <p className="mt-4 max-w-2xl rounded-2xl bg-dune-100 p-4 leading-relaxed text-ink-2">{copy.hero.offlineBody}</p> : null}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <LinkButton href={`/${locale}/voice/${DEMO_DESK}`} size="lg" arrow>
              {copy.hero.try}
            </LinkButton>
            <p className="max-w-xs text-sm leading-relaxed text-mute">{copy.hero.tryNote}</p>
          </div>
        </Reveal>
      </section>

      {/* Live trace ----------------------------------------------------------- */}
      <section className="shell mt-24 md:mt-32">
        <Reveal>
          <p className="eyebrow">{copy.feed.eyebrow}</p>
          <h2 className="display-lg mt-4 max-w-[18ch]">{copy.feed.title}</h2>
          <p className="mt-5 max-w-2xl text-mute">{copy.feed.privacy}</p>
        </Reveal>
        <div className="mt-10 max-w-4xl">
          <RunFeed initial={runs} live />
        </div>
      </section>

      {/* The path of a voice note ---------------------------------------------- */}
      <section className="mt-24 border-y border-line bg-card md:mt-32">
        <div className="shell py-20 md:py-28">
          <Reveal>
            <p className="eyebrow">{copy.flow.eyebrow}</p>
            <h2 className="display-lg mt-4 max-w-[16ch]">{copy.flow.title}</h2>
          </Reveal>
          <div className="mt-14">
            <Flow />
          </div>
        </div>
      </section>

      {/* The team ------------------------------------------------------------- */}
      <section className="shell py-20 md:py-28">
        <Reveal>
          <p className="eyebrow">{copy.team.eyebrow}</p>
          <h2 className="display-lg mt-4 max-w-[18ch]">{copy.team.title}</h2>
        </Reveal>
        <div className="mt-12">
          <AgentTeam locale={locale} t={t} tools={tools} />
        </div>
      </section>

      {/* Guardrails ------------------------------------------------------------ */}
      <section className="bg-oasis-950 text-white">
        <div className="shell py-20 md:py-28">
          <Reveal>
            <p className="eyebrow !text-white/50">{copy.rules.eyebrow}</p>
            <h2 className="display-lg mt-4 max-w-[18ch]">{copy.rules.title}</h2>
            <p className="lede mt-5 max-w-2xl !text-white/70">{copy.rules.body}</p>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GUARDRAILS.map((rule, index) => (
              <Reveal key={rule.key} delay={(index % 4) * 0.07}>
                <article className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-6">
                  <ShieldCheck aria-hidden="true" className="h-6 w-6 text-sun-400" />
                  <h3 className="mt-4 font-display text-lg font-semibold leading-snug">{pick(locale, rule.title.en, rule.title.ar)}</h3>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-white/65">{pick(locale, rule.body.en, rule.body.ar)}</p>
                  <p className="mt-4 font-mono text-[0.7rem] text-white/35" dir="ltr">
                    {rule.key}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Evals ----------------------------------------------------------------- */}
      <section className="shell py-20 md:py-28">
        <Reveal>
          <p className="eyebrow">{copy.evals.eyebrow}</p>
          <h2 className="display-lg mt-4 max-w-[18ch]">{copy.evals.title}</h2>
          <p className="lede mt-5 max-w-2xl">{copy.evals.body}</p>
        </Reveal>
        {report ? (
          <Reveal delay={0.1}>
            <div className="mt-10 max-w-4xl">
              <p className="flex flex-wrap items-center gap-3">
                <Chip tone={report.passed === report.total ? "palm" : "sun"} dot>
                  {fill(copy.evals.passed, { pass: report.passed, total: report.total })}
                </Chip>
                <span className="text-sm text-mute">
                  {fill(copy.evals.ranAt, { date: report.ranAt.slice(0, 10), model: report.model })}
                </span>
              </p>
              <ul className="mt-6 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
                {report.results.map((result) => (
                  <li key={result.id} className="flex items-start gap-4 px-5 py-4">
                    <span
                      className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${result.passed ? "bg-palm-100 text-palm-700" : "bg-dune-100 text-dune-700"}`}
                      aria-label={result.passed ? copy.evals.pass : copy.evals.fail}
                    >
                      {result.passed ? <Check aria-hidden="true" className="h-4 w-4" /> : <X aria-hidden="true" className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{pick(locale, result.title.en, result.title.ar)}</p>
                      <p className="mt-0.5 text-sm text-mute">
                        {result.checks.filter((check) => check.passed).length}/{result.checks.length} ·{" "}
                        {fill(copy.feed.seconds, { n: (result.ms / 1000).toFixed(1) })} ·{" "}
                        {fill(copy.feed.tokens, { n: result.tokens.toLocaleString("en") })}
                      </p>
                      {result.checks
                        .filter((check) => !check.passed)
                        .map((check) => (
                          <p key={check.name} className="mt-1 text-sm text-dune-700">
                            {check.name}
                            {check.detail ? `: ${check.detail}` : ""}
                          </p>
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ) : (
          <p className="mt-10 max-w-2xl rounded-3xl border border-dashed border-line p-8 leading-relaxed text-mute">{copy.evals.notRun}</p>
        )}
      </section>
    </div>
  );
}
