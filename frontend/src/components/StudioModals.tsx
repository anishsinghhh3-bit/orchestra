"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Cpu, Database, X } from "lucide-react";
import { ProviderHealth } from "@/lib/types";

interface StudioModalsProps {
  health: ProviderHealth | null;
  preferredProvider: string;
  onChangeProvider: (provider: string) => void;
  totalTokensUsed: number;
}

const DEPARTMENTS = [
  {
    name: "Research & Product Strategy",
    role: "Market, user pain points, competitor gaps, verified vs assumed facts",
  },
  {
    name: "Design & UX",
    role: "Art direction, 10-pillar Design Constitution, violation detection",
  },
  {
    name: "Frontend Engineering",
    role: "Next.js App Router, Tailwind CSS tokens, Radix UI, Motion",
  },
  {
    name: "Backend Engineering",
    role: "APIs, data contracts, Supabase PostgreSQL schema & business logic",
  },
  {
    name: "Security",
    role: "Row Level Security (RLS), secret isolation, dependency safety",
  },
  {
    name: "Quality Assurance",
    role: "Sandboxed execution, functional, visual & responsive verification",
  },
  {
    name: "Release Management",
    role: "Build packaging, test reports, CLAUDE.md / README & ZIP export",
  },
];

export function WorkforceModal({
  health,
  preferredProvider,
  onChangeProvider,
  totalTokensUsed,
}: StudioModalsProps) {
  const [open, setOpen] = useState(false);

  const providers = [
    { id: "", label: "Auto-Route (Orchestrator Optimal)", configured: true },
    {
      id: "openrouter",
      label: "OpenRouter Gateway",
      configured: health?.providers_configured.openrouter ?? false,
    },
    {
      id: "gemini",
      label: "Google Gemini (Multimodal & Reasoning)",
      configured: health?.providers_configured.gemini ?? false,
    },
    {
      id: "groq",
      label: "Groq (High-Speed Inference)",
      configured: health?.providers_configured.groq ?? false,
    },
    {
      id: "apinex",
      label: "APInex (Optional Provider)",
      configured: health?.providers_configured.apinex ?? false,
    },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Studio settings" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-indigo-100 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:border-indigo-400"
        >
          <Cpu className="size-4 text-indigo-700" /> <span className="hidden sm:inline">Studio settings</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] max-h-[90dvh] overflow-y-auto w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="text-base font-semibold text-[#0A0A0A]">
                Studio settings
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[#666666]">
                Choose from the providers available to this workspace. The built-in generator remains available when there is no provider configured.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="rounded-md p-1 text-[#666666] hover:text-[#0A0A0A]">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="mt-6 space-y-5">
            <p className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-sm text-indigo-950">
              Recorded usage · {totalTokensUsed.toLocaleString()} model tokens
            </p>
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                Routing Preference
              </h4>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {providers.map((p) => {
                  const active = preferredProvider === p.id;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => onChangeProvider(p.id)}
                      aria-pressed={active}
                      disabled={!p.configured}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                        active
                          ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                          : "border-[#E5E5E5] bg-white text-[#0A0A0A] hover:border-[#999999]"
                      }`}
                    >
                      <span>{p.label}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          active
                            ? "text-white/80"
                            : p.configured
                            ? "text-[#0A0A0A]"
                            : "text-[#999999]"
                        }`}
                      >
                        {p.configured ? "Ready" : "Key unset"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                Seven Studio Departments
              </h4>
              <div className="mt-2.5 divide-y divide-[#F0F0F0] rounded-xl border border-[#E5E5E5]">
                {DEPARTMENTS.map((dept, i) => (
                  <div key={dept.name} className="flex items-start justify-between gap-4 px-4 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[#0A0A0A]">
                        0{i + 1}. {dept.name}
                      </p>
                      <p className="text-[11px] text-[#666666]">{dept.role}</p>
                    </div>
                    <span className="shrink-0 rounded border border-[#E5E5E5] px-2 py-0.5 font-mono text-[10px]">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                <span>Platform Supabase Sync</span>
              </div>
              <span className="font-mono text-[11px] text-[#555555]">
                {health?.providers_configured.supabase
                  ? "Connected to Supabase"
                  : "Local Persistence Active (Schema ready in supabase/migrations)"}
              </span>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
