"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Cpu, CreditCard, Database, X } from "lucide-react";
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
}: Omit<StudioModalsProps, "totalTokensUsed">) {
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
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]"
        >
          <Cpu className="h-3.5 w-3.5" /> Workforce &amp; Models
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] max-h-[90dvh] overflow-y-auto w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="text-base font-semibold text-[#0A0A0A]">
                ORCHESTRA AI Workforce &amp; Multi-Model Router
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[#666666]">
                One Central Orchestrator coordinates seven logical departments across multiple AI providers with bounded token budgets.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="rounded-md p-1 text-[#666666] hover:text-[#0A0A0A]">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="mt-6 space-y-5">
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

export function PlansModal({ totalTokensUsed }: { totalTokensUsed: number }) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<"free" | "solo" | "studio">("free");

  const plans = [
    {
      id: "free" as const,
      name: "Free",
      price: "₹0",
      audience: "Experimentation and small projects",
      credits: "50,000 studio credits / mo",
    },
    {
      id: "solo" as const,
      name: "Solo",
      price: "₹1,499/month",
      audience: "Independent developers",
      credits: "500,000 studio credits / mo",
    },
    {
      id: "studio" as const,
      name: "Studio",
      price: "₹3,999/month",
      audience: "Freelancers and small agencies",
      credits: "2,000,000 studio credits / mo",
    },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]"
        >
          <CreditCard className="h-3.5 w-3.5" /> Plans &amp; Credits
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] overflow-y-auto w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="text-base font-semibold text-[#0A0A0A]">
                Studio Plans &amp; Credit Usage
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[#666666]">
                Proposed plans for the studio. Selecting a plan here previews it. Billing is inactive.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="rounded-md p-1 text-[#666666] hover:text-[#0A0A0A]">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="mt-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-xs flex items-center justify-between">
            <span className="text-[#555555]">Recorded project usage</span>
            <span className="font-mono font-semibold text-[#0A0A0A]">
              {totalTokensUsed.toLocaleString()} model tokens
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {plans.map((p) => {
              const selected = plan === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlan(p.id)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                      : "border-[#E5E5E5] bg-white text-[#0A0A0A] hover:border-[#999999]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        {p.name}
                      </span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </div>
                    <p className="mt-2 text-lg font-semibold tabular-nums">{p.price}</p>
                    <p
                      className={`mt-1 text-[11px] ${
                        selected ? "text-white/75" : "text-[#666666]"
                      }`}
                    >
                      {p.audience}
                    </p>
                  </div>
                  <p
                    className={`mt-4 border-t pt-2.5 font-mono text-[10px] ${
                      selected
                        ? "border-white/20 text-white/85"
                        : "border-[#F0F0F0] text-[#555555]"
                    }`}
                  >
                    {p.credits}
                  </p>
                </button>
              );
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
