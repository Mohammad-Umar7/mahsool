import { AgentBadge } from "@/components/agents/agent-badge";
import { Chip } from "@/components/ui/chip";
import { Reveal } from "@/components/ui/reveal";
import { toolLabel } from "@/lib/agents/labels";
import { AGENT_ORDER, ROSTER } from "@/lib/agents/roster";
import type { AgentKey } from "@/lib/db/schema";
import type { Dictionary, Locale } from "@/lib/i18n";

/** The five agents, each with the tools it is allowed to use and nothing else. */
export function AgentTeam({
  locale,
  t,
  tools,
}: {
  locale: Locale;
  t: Dictionary;
  tools: Record<AgentKey, Array<{ name: string; effect: "read" | "write" }>>;
}) {
  const copy = t.ops.team;
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {AGENT_ORDER.map((key, index) => {
        const agent = ROSTER[key];
        const readOnly = tools[key].every((tool) => tool.effect === "read");
        return (
          <Reveal key={key} delay={index * 0.07} className={index === 0 ? "md:col-span-2 lg:col-span-1" : ""}>
            <article className="flex h-full flex-col rounded-3xl border border-line bg-card p-6">
              <div className="flex items-center gap-4">
                <AgentBadge agent={key} size="lg" />
                <div>
                  <h3 className="font-display text-2xl font-semibold leading-tight">{agent.name[locale]}</h3>
                  <p className="text-sm text-mute">{agent.name[locale === "ar" ? "en" : "ar"]}</p>
                </div>
              </div>
              <p className="mt-5 text-[1.02rem] leading-relaxed text-ink-2">{agent.role[locale]}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Chip tone={agent.serves === "farmer" ? "palm" : "dune"}>{copy.serves[agent.serves]}</Chip>
                {readOnly ? <Chip tone="sky">{copy.readOnly}</Chip> : null}
              </div>
              <div className="mt-auto pt-6">
                <p className="eyebrow">{copy.tools}</p>
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {tools[key].map((tool) => (
                    <li
                      key={tool.name}
                      title={tool.name}
                      className="rounded-full border border-line px-2.5 py-1 text-[0.8rem] leading-none text-ink-2"
                    >
                      {toolLabel(tool.name, locale)}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </Reveal>
        );
      })}
    </div>
  );
}
