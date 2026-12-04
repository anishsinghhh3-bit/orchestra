"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Check,
  Database,
  Plus,
  Trash2,
} from "lucide-react";
import { orchestraApi } from "@/lib/api";
import {
  ProductSpecification,
  ProjectRecord,
  ProviderHealth,
  Stage,
} from "@/lib/types";
import { ThinkingIndicator } from "@/components/ThinkingIndicator";
import {
  DeliveryStageView,
  DesignStageView,
  PlanningStageView,
  ResearchStageView,
} from "@/components/StageViews";
import { PlansModal, WorkforceModal } from "@/components/StudioModals";

const STAGES: Array<{ id: Stage; num: string; label: string }> = [
  { id: "research", num: "01", label: "Research" },
  { id: "planning", num: "02", label: "Planning" },
  { id: "design", num: "03", label: "Design" },
  { id: "engineering", num: "04", label: "Engineering" },
  { id: "qa", num: "05", label: "Quality" },
  { id: "delivery", num: "06", label: "Delivery" },
];

const EXAMPLE_IDEAS = [
  {
    label: "Small Business Inventory & Sales",
    prompt:
      "I want to create an application where small businesses can manage their inventory, track orders and understand their sales.",
  },
  {
    label: "Modern Clinic Scheduling",
    prompt:
      "A calm patient scheduling, digital intake, and visit follow-up platform for independent allied health clinics.",
  },
  {
    label: "Agency Client Portal",
    prompt:
      "A minimal client workspace for freelance software agencies to share deliverables, collect feedback, and track milestones.",
  },
];

export default function OrchestraStudioPage() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(null);
  const [health, setHealth] = useState<ProviderHealth | null>(null);
  const [preferredProvider, setPreferredProvider] = useState<string>("");

  const [ideaPrompt, setIdeaPrompt] = useState("");
  const [projectName, setProjectName] = useState("");
  const [customerSupabaseUrl, setCustomerSupabaseUrl] = useState("");
  const [thinkingPhase, setThinkingPhase] = useState<Stage | "iterate" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    try {
      const [h, list] = await Promise.all([
        orchestraApi.health(),
        orchestraApi.listProjects(),
      ]);
      setHealth(h);
      setProjects(list);
      if (list.length > 0 && !activeProject) {
        setActiveProject(list[0]);
      }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not load projects.");
    }
  }, [activeProject]);

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalTokensUsed = useMemo(
    () => projects.reduce((sum, p) => sum + (p.tokens_used || 0), 0),
    [projects]
  );

  function upsertProjectInList(updated: ProjectRecord) {
    setActiveProject(updated);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (exists) {
        return prev.map((p) => (p.id === updated.id ? updated : p));
      }
      return [updated, ...prev];
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleStartIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!ideaPrompt.trim() || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("research");
    try {
      const created = await orchestraApi.createProject({
        idea_prompt: ideaPrompt.trim(),
        title: projectName.trim() || undefined,
        customer_supabase_url: customerSupabaseUrl.trim() || undefined,
        preferred_provider: preferredProvider || undefined,
      });
      upsertProjectInList(created);
      setIdeaPrompt("");
      setProjectName("");
      setCustomerSupabaseUrl("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start project");
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleApproveResearch() {
    if (!activeProject || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("planning");
    try {
      const updated = await orchestraApi.generatePlan(activeProject.id);
      upsertProjectInList(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate plan");
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleUpdatePlan(spec: ProductSpecification) {
    if (!activeProject) return false;
    setErrorMsg(null);
    try {
      const updated = await orchestraApi.updatePlan(activeProject.id, spec);
      upsertProjectInList(updated);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update plan");
      return false;
    }
  }

  async function handleApprovePlan() {
    if (!activeProject || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("design");
    try {
      const updated = await orchestraApi.generateDesign(activeProject.id);
      upsertProjectInList(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate design directions");
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleBuildWithDirection(directionId: string) {
    if (!activeProject || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("engineering");
    const qaTimer = setTimeout(() => {
      setThinkingPhase((curr) => (curr === "engineering" ? "qa" : curr));
    }, 2400);
    try {
      const updated = await orchestraApi.buildAndVerify(
        activeProject.id,
        directionId,
        preferredProvider || undefined
      );
      upsertProjectInList(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Build & verification failed");
    } finally {
      clearTimeout(qaTimer);
      setThinkingPhase(null);
    }
  }

  async function handleIterate(instruction: string) {
    if (!activeProject || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("iterate");
    try {
      const updated = await orchestraApi.iterateProject(activeProject.id, instruction);
      upsertProjectInList(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Iteration failed");
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleDeleteProject(id: string) {
    setErrorMsg(null);
    try {
      await orchestraApi.deleteProject(id);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (activeProject?.id === id) {
          setActiveProject(next[0] || null);
        }
        return next;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete project");
    }
  }

  const stageIndex = activeProject
    ? STAGES.findIndex((s) => s.id === activeProject.current_stage)
    : -1;

  return (
    <div className="min-h-screen bg-white text-[#0A0A0A] flex flex-col">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveProject(null)}
              className="flex items-center gap-3 text-left group"
            >
              <img
                src="/orchestra-logo.jpg"
                alt="ORCHESTRA Logo"
                className="h-12 w-16 object-contain mix-blend-multiply transition-transform group-hover:scale-[1.03]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tracking-[0.18em] text-[#0A0A0A]">
                    ORCHESTRA
                  </span>
                  <span className="hidden rounded border border-[#E5E5E5] px-1.5 py-0.5 font-mono text-[10px] text-[#666666] sm:inline-block">
                    AI PRODUCT STUDIO
                  </span>
                </div>
                <p className="hidden text-[11px] text-[#666666] md:block">
                  Research deeply. Design beautifully. Engineer intelligently.
                </p>
              </div>
            </button>
          </div>

          {/* Live Thinking Animation Pill OR Stage Stepper */}
          <div className="flex items-center gap-3">
            {thinkingPhase ? (
              <ThinkingIndicator phase={thinkingPhase} />
            ) : (
              activeProject && (
                <nav
                  aria-label="Workflow Stages"
                  className="hidden items-center gap-1 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-1 xl:flex"
                >
                  {STAGES.map((st, idx) => {
                    const isCurrent = st.id === activeProject.current_stage;
                    const isDone = idx < stageIndex || activeProject.current_stage === "delivery";
                    return (
                      <div
                        key={st.id}
                        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                          isCurrent
                            ? "bg-[#0A0A0A] font-medium text-white"
                            : isDone
                            ? "text-[#0A0A0A]"
                            : "text-[#999999]"
                        }`}
                      >
                        {isDone && !isCurrent ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <span className="font-mono text-[10px] opacity-75">{st.num}</span>
                        )}
                        <span>{st.label}</span>
                      </div>
                    );
                  })}
                </nav>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            <WorkforceModal
              health={health}
              preferredProvider={preferredProvider}
              onChangeProvider={setPreferredProvider}
            />
            <PlansModal totalTokensUsed={totalTokensUsed} />
            <button
              type="button"
              onClick={() => setActiveProject(null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3 text-xs font-medium text-white hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> New Idea
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Left Rail: Projects & Orchestrator Feed */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E5E5E5] bg-[#FAFAFA]/60 p-4 lg:flex">
          <div className="space-y-6">
            <div>
              <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#666666]">
                Studio Projects ({projects.length})
              </p>
              <div className="mt-2 space-y-1">
                {projects.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-[#888888]">
                    Projects are private to this browser. Submit an idea to begin.
                  </p>
                ) : (
                  projects.map((p) => {
                    const selected = activeProject?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`group flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                          selected
                            ? "bg-[#0A0A0A] text-white"
                            : "text-[#333333] hover:bg-[#EFEFEF]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveProject(p)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-medium">{p.title}</p>
                          <p
                            className={`text-[10px] capitalize ${
                              selected ? "text-white/70" : "text-[#777777]"
                            }`}
                          >
                            {p.current_stage} · v{p.version}
                          </p>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.title}`}
                          onClick={() => handleDeleteProject(p.id)}
                          className={`ml-1 opacity-0 transition-opacity group-hover:opacity-100 ${
                            selected ? "text-white/70 hover:text-white" : "text-[#888888] hover:text-[#0A0A0A]"
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {activeProject && activeProject.events.length > 0 && (
              <div className="border-t border-[#E5E5E5] pt-4">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#666666]">
                  Orchestrator Log
                </p>
                <div className="mt-2.5 max-h-[340px] space-y-2.5 overflow-y-auto px-2">
                  {[...activeProject.events].reverse().map((ev) => (
                    <div key={ev.id} className="border-l border-[#D4D4D4] pl-2.5">
                      <p className="text-[10px] font-semibold text-[#0A0A0A]">
                        {ev.department}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#555555]">
                        {ev.message}
                      </p>
                      {ev.model_used && (
                        <p className="mt-0.5 font-mono text-[9px] text-[#888888]">
                          {ev.model_used}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#E5E5E5] pt-3 text-[11px] text-[#666666]">
            <div className="flex items-center justify-between">
              <span>Multi-Model Engine</span>
              <span className="font-mono text-[#0A0A0A]">
                {health ? "Online" : "Connecting"}
              </span>
            </div>
            <p className="mt-1 font-mono text-[10px] text-[#888888]">
              {health && !Object.entries(health.providers_configured).some(([name, enabled]) => name !== "supabase" && enabled) ? "Built-in starter generator" : "OpenRouter · Gemini · Groq · APInex"}
            </p>
          </div>
        </aside>

        {/* Main Editorial Canvas */}
        <main className="min-w-0 flex-1 px-5 py-8 sm:px-10 sm:py-10">
          {projects.length > 0 && (
            <label className="mb-4 block text-xs lg:hidden">
              Your projects
              <select className="mt-1 block w-full rounded-lg border p-2" value={activeProject?.id || ""}
                disabled={Boolean(thinkingPhase)}
                onChange={(e) => setActiveProject(projects.find(p => p.id === e.target.value) || null)}>
                <option value="">New idea</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </label>
          )}
          {errorMsg && (
            <div className="mb-6 rounded-xl border border-[#0A0A0A] bg-[#FAFAFA] px-4 py-3 text-xs text-[#0A0A0A]">
              <span className="font-semibold">Studio Notice:</span> {errorMsg}
            </div>
          )}

          {!activeProject ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-2xl pt-6 sm:pt-12"
            >
              <div className="flex items-center gap-4">
                <img
                  src="/orchestra-logo.jpg"
                  alt="ORCHESTRA"
                  className="h-20 w-28 object-contain mix-blend-multiply"
                />
                <span className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1 text-[11px] font-medium text-[#555555]">
                  Research · Design · Engineering · Quality
                </span>
              </div>

              <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#0A0A0A] sm:text-4xl">
                Don&apos;t generate code first.
                <br />
                <span className="text-[#666666]">
                  Understand the product, design it properly, then engineer it.
                </span>
              </h1>

              <p className="mt-4 text-sm leading-relaxed text-[#555555]">
                Describe your software idea in plain language. Review a research draft, edit the plan, and choose a design before exporting your starter application.
              </p>

              <form onSubmit={handleStartIdea} className="mt-8 space-y-4">
                <div className="rounded-2xl border border-[#D4D4D4] bg-white p-4 transition-colors focus-within:border-[#0A0A0A]">
                  <input aria-label="Project name" placeholder="Project name (optional)"
                    maxLength={120} value={projectName} onChange={(e) => setProjectName(e.target.value)}
                    className="mb-3 w-full border-b border-[#E5E5E5] pb-3 text-sm" />
                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={ideaPrompt}
                    onChange={(e) => setIdeaPrompt(e.target.value)}
                    placeholder="Describe the website or application you want to build..."
                    className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#0A0A0A] placeholder:text-[#999999] outline-none"
                  />

                  <div className="mt-3 flex flex-col gap-3 border-t border-[#F0F0F0] pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-1 items-center gap-2 text-xs text-[#666666]">
                      <Database className="h-3.5 w-3.5 shrink-0" />
                      <input
                        value={customerSupabaseUrl}
                        onChange={(e) => setCustomerSupabaseUrl(e.target.value)}
                        placeholder="Optional: Target Supabase URL (for generated app)"
                        className="w-full bg-transparent text-xs text-[#0A0A0A] placeholder:text-[#999999] outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={Boolean(thinkingPhase) || ideaPrompt.trim().length < 8}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      Begin Stage 01: Research <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {thinkingPhase && (
                  <div className="pt-1">
                    <ThinkingIndicator phase={thinkingPhase} />
                  </div>
                )}
              </form>

              <div className="mt-10">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#777777]">
                  Starting Ideas
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {EXAMPLE_IDEAS.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => setIdeaPrompt(ex.prompt)}
                      className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-left transition-colors hover:border-[#0A0A0A] hover:bg-white"
                    >
                      <p className="text-xs font-semibold text-[#0A0A0A]">{ex.label}</p>
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-[#666666]">
                        {ex.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`${activeProject.id}-${activeProject.current_stage}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl"
            >
              {activeProject.current_stage === "research" && (
                <ResearchStageView
                  project={activeProject}
                  busy={Boolean(thinkingPhase)}
                  onApproveResearch={handleApproveResearch}
                />
              )}

              {activeProject.current_stage === "planning" && (
                <PlanningStageView
                  project={activeProject}
                  busy={Boolean(thinkingPhase)}
                  onUpdatePlan={handleUpdatePlan}
                  onApprovePlan={handleApprovePlan}
                />
              )}

              {activeProject.current_stage === "design" && (
                <DesignStageView
                  project={activeProject}
                  busy={Boolean(thinkingPhase)}
                  onBuildWithDirection={handleBuildWithDirection}
                />
              )}

              {(activeProject.current_stage === "delivery" ||
                activeProject.current_stage === "engineering" ||
                activeProject.current_stage === "qa") && (
                <DeliveryStageView
                  project={activeProject}
                  busy={Boolean(thinkingPhase)}
                  onExport={() => orchestraApi.downloadZip(activeProject.id).catch((err: Error) => setErrorMsg(err.message))}
                  onIterate={handleIterate}
                />
              )}
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
