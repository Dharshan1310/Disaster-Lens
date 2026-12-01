"use client";

import { Bot, Clock, CheckCircle2 } from "lucide-react";
import type { AgentStepReport } from "@/types/disaster";

interface AgentPipelineViewProps {
  agents: AgentStepReport[];
  scenarioSummary: string;
}

export function AgentPipelineView({
  agents,
  scenarioSummary,
}: AgentPipelineViewProps) {
  const totalLatency = agents.reduce((sum, a) => sum + a.latencyMs, 0);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Scenario Executive Summary
          </h3>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/40">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Total Pipeline: {totalLatency} ms
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-200">{scenarioSummary}</p>
      </div>

      <ol className="space-y-4" aria-label="5-Agent Reasoning Pipeline Steps">
        {agents.map((agent, index) => (
          <li
            key={agent.agentName}
            className="rounded-xl border border-slate-700 bg-slate-900/90 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500/20 text-xs font-bold text-sky-300 ring-1 ring-sky-500/40">
                  {index + 1}
                </span>
                <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h4 className="text-sm font-semibold text-white">
                  {agent.agentName}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
                  {agent.latencyMs} ms
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {agent.status}
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-sm text-slate-200">{agent.summary}</p>

            {agent.keyFindings.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-300">
                {agent.keyFindings.map((finding, fIdx) => (
                  <li key={`${agent.agentName}-f-${fIdx}`}>{finding}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
