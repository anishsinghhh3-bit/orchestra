"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  ArrowUpRight,
  LayoutGrid,
  Package,
  PanelTop,
  ShoppingBag,
  Sparkles,
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { BuildConnection, orchestraApi } from "@/lib/api";
import {
  ProductSpecification,
  ProjectRecord,
  ProjectSummary,
  ProviderHealth,
  StorefrontProductEdit,
  Stage,
} from "@/lib/types";
import { ThinkingIndicator } from "@/components/ThinkingIndicator";
import {
  DeliveryStageView,
  DesignStageView,
  PlanningStageView,
  ResearchStageView,
} from "@/components/StageViews";
import { WorkforceModal } from "@/components/StudioModals";

const STAGES: Array<{ id: Stage; num: string; label: string }> = [
  { id: "research", num: "01", label: "Research" },
  { id: "planning", num: "02", label: "Planning" },
  { id: "design", num: "03", label: "Design" },
  { id: "engineering", num: "04", label: "Engineering" },
  { id: "qa", num: "05", label: "Quality" },
  { id: "delivery", num: "06", label: "Delivery" },
];

const DRAFT_KEY = "orchestra.idea-draft.v1";

const EXAMPLE_IDEAS = [
  { label: "Clothing store", description: "Catalog, sizes and a demo checkout", icon: ShoppingBag,
    prompt: "Build a clothing store called Orcs with jacket sizes, a shopping bag, and demo checkout." },
  { label: "Inventory workspace", description: "Records, stock and order tracking", icon: Package,
    prompt: "Build an inventory workspace for small businesses to manage stock and track orders." },
  { label: "Client portal starter", description: "A brief and workspace for client work", icon: PanelTop,
    prompt: "Build a client portal for a small agency to share project milestones and record feedback." },
];

export default function OrchestraStudioPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(null);
  const [health, setHealth] = useState<ProviderHealth | null>(null);
  const [buildConnection, setBuildConnection] = useState<BuildConnection | null>(null);

  const [ideaPrompt, setIdeaPrompt] = useState("");
  const [projectName, setProjectName] = useState("");
  const ready = useRef(false);
  const [workspaceState, setWorkspaceState] = useState<"loading" | "ready" | "offline">("loading");
  const [reviewStage, setReviewStage] = useState<"research" | "planning" | "design" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [opening, setOpening] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [slowConnection, setSlowConnection] = useState(false);
  const requestDraft = useRef<{ id: string; idea: string; name: string } | null>(null);
  const loadSequence = useRef(0);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [thinkingPhase, setThinkingPhase] = useState<Stage | "iterate" | "save" | "products" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const sequence = ++loadSequence.current;
    ready.current = false;
    setWorkspaceState("loading");
    setErrorMsg(null);

    void orchestraApi.health().then(value => {
      if (sequence === loadSequence.current) setHealth(value);
    }).catch(() => {});
    try {
      const list = await orchestraApi.projectIndex();
      if (sequence !== loadSequence.current) return;
      setProjects(list);
      const selection = window.location.hash.slice(1);
      if (selection && selection !== "new" && list.some(project => project.id === selection)) {
        const project = await orchestraApi.getProject(selection);
        if (sequence !== loadSequence.current) return;
        setActiveProject(project);
        setProjects(list.map(item => item.id === project.id ? project : item));
      } else if (selection && selection !== "new") {
        setErrorMsg("That project is unavailable in this browser workspace.");
      }
      ready.current = true;
      setWorkspaceState("ready");
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      setWorkspaceState("offline");
      setErrorMsg(error instanceof Error ? error.message : "Could not load projects.");
    }
  }, []);

  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
      if (typeof draft.idea === "string") setIdeaPrompt(draft.idea.slice(0, 4000));
      if (typeof draft.name === "string") setProjectName(draft.name.slice(0, 120));
      if (typeof draft.requestId === "string" && typeof draft.idea === "string" && typeof draft.name === "string") {
        requestDraft.current = {id: draft.requestId, idea: draft.idea.trim(), name: draft.name.trim()};
      }
    } catch {
      // The composer is still available when browser storage is unavailable.
    }
    void loadWorkspace();
    return () => { loadSequence.current++; };
  }, [loadWorkspace]);

  function persistDraft(idea: string, name: string) {
    const lastRequest = requestDraft.current;
    const requestId = lastRequest?.idea === idea.trim() && lastRequest?.name === name.trim()
      ? lastRequest.id : undefined;
    try {
      if (idea || name) localStorage.setItem(DRAFT_KEY, JSON.stringify({idea, name, requestId}));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Browser storage is optional while the studio remains open.
    }
  }

  useEffect(() => {
    setSlowConnection(false);
    if (workspaceState !== "loading") return;
    const timer = window.setTimeout(() => setSlowConnection(true), 8000);
    return () => window.clearTimeout(timer);
  }, [workspaceState]);

  function keepComposerOpen() {
    if (window.location.hash !== "#new") window.history.replaceState(null, "", "#new");
  }

  function selectProject(project: ProjectRecord | null) {
    window.history.replaceState(null, "", "#" + (project?.id || "new"));
    setActiveProject(project);
    setReviewStage(null);
    setSaveNotice(null);
    setErrorMsg(null);
    window.scrollTo(0, 0);
  }

  const totalTokensUsed = useMemo(
    () => projects.reduce((sum, p) => sum + (p.tokens_used || 0), 0),
    [projects]
  );

  async function openProject(id: string) {
    if (opening || activeProject?.id === id) return;
    setOpening(true);
    setErrorMsg(null);
    try {
      const project = await orchestraApi.getProject(id);
      selectProject(project);
      setProjects(list => list.map(item => item.id === project.id ? project : item));
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not open this project. Please try again.");
    } finally {
      setOpening(false);
    }
  }

  function upsertProjectInList(updated: ProjectRecord) {
    selectProject(updated);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (exists) {
        return prev.map((p) => (p.id === updated.id ? updated : p));
      }
      return [updated, ...prev];
    });
  }

  async function handleStartIdea(e: React.FormEvent) {
    e.preventDefault();
    if (ideaPrompt.trim().length < 8 || thinkingPhase || !ready.current) return;
    setErrorMsg(null);
    setThinkingPhase("research");
    try {
      const idea = ideaPrompt.trim();
      const name = projectName.trim();
      if (requestDraft.current?.idea !== idea || requestDraft.current?.name !== name) {
        requestDraft.current = {idea, name, id: crypto.randomUUID()};
      }
      const requestId = requestDraft.current.id;
      window.history.replaceState(null, "", "#new");
      persistDraft(ideaPrompt, projectName);
      const created = await orchestraApi.createProject({
        request_id: requestId,
        idea_prompt: idea,
        title: name || undefined,
      });
      upsertProjectInList(created);
      requestDraft.current = null;
      persistDraft("", "");
      setIdeaPrompt("");
      setProjectName("");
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
    if (!activeProject || thinkingPhase) return false;
    setThinkingPhase("save");
    setErrorMsg(null);
    try {
      const updated = await orchestraApi.updatePlan(activeProject.id, spec);
      upsertProjectInList(updated);
      setSaveNotice("Plan saved.");
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update plan");
      return false;
    } finally {
      setThinkingPhase(null);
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

  async function handleBuildWithDirection(directionId: string, rebuild = false) {
    if (!activeProject || thinkingPhase) return;
    setErrorMsg(null);
    setThinkingPhase("engineering");
    try {
      const updated = await orchestraApi.buildAndVerify(
        activeProject.id,
        directionId,
        buildConnection,
        rebuild,
        rebuild ? activeProject.version : undefined
      );
      upsertProjectInList(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Build & verification failed");
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleIterate(instruction: string) {
    if (!activeProject || thinkingPhase) return false;
    setErrorMsg(null);
    setThinkingPhase("iterate");
    try {
      const updated = await orchestraApi.iterateProject(activeProject.id, instruction, buildConnection);
      upsertProjectInList(updated);
      setSaveNotice(updated.preview_spec?.workflow ? "Workflow and export updated." : "Change request saved in version history.");
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save the change request");
      return false;
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleUpdateStorefront(products: StorefrontProductEdit[]) {
    if (!activeProject || thinkingPhase) return false;
    setErrorMsg(null);
    setThinkingPhase("products");
    try {
      const result = await orchestraApi.updateStorefront(activeProject.id, activeProject.version, products);
      upsertProjectInList(result);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save product changes.");
      return false;
    } finally {
      setThinkingPhase(null);
    }
  }

  async function handleDeleteProject() {
    if (!pendingDelete || deleting) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      await orchestraApi.deleteProject(pendingDelete.id);
      const remaining = projects.filter(p => p.id !== pendingDelete.id);
      setProjects(remaining);
      if (activeProject?.id === pendingDelete.id) selectProject(null);
      setPendingDelete(null);
      setSaveNotice("Project deleted.");
    } catch (err) {
      setPendingDelete(null);
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete project");
    } finally {
      setDeleting(false);
    }
  }

  async function handleExport() {
    if (!activeProject || exporting) return;
    setExporting(true);
    setErrorMsg(null);
    try {
      await orchestraApi.downloadZip(activeProject.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not download your files.");
    } finally {
      setExporting(false);
    }
  }

  const busy = Boolean(thinkingPhase) || opening || deleting || exporting || workspaceState === "loading";
  const currentStage = activeProject?.current_stage;
  const visibleStage = reviewStage || currentStage;
  const stageIndex = STAGES.findIndex(s => s.id === currentStage);
  const completedStages = STAGES.slice(0, 3).filter(stage =>
    STAGES.indexOf(stage) < stageIndex);

  return (
    <MotionConfig reducedMotion="user">
    <div className="studio-shell min-h-screen text-slate-950 flex flex-col">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-indigo-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => selectProject(null)}
              className="flex items-center gap-1 text-left sm:gap-2"
            >
              <img
                src="/orchestra-logo.jpg"
                alt="ORCHESTRA Logo"
                className="h-8 w-10 rounded-md object-contain mix-blend-multiply sm:h-10 sm:w-14"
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

              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <WorkforceModal
              connection={buildConnection}
              onConnect={setBuildConnection}
              totalTokensUsed={totalTokensUsed}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => selectProject(null)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#20275a] px-2.5 text-xs font-semibold text-white hover:bg-indigo-800 sm:px-3"
            >
              <Plus className="h-3.5 w-3.5" /> New Idea
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        {/* Left Rail: Projects & Orchestrator Feed */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-indigo-100 bg-white/55 p-4 lg:flex">
          <div className="space-y-6">
            <div>
              <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#666666]">
                Workspace ({projects.length})
              </p>
              <div className="mt-2 space-y-1">
                {projects.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-[#888888]">
                    {workspaceState === "loading" ? "Loading projects…" : "Projects are private to this browser."}
                  </p>
                ) : (
                  projects.map((p) => {
                    const selected = activeProject?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`group flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                          selected
                            ? "bg-indigo-100 text-indigo-950"
                            : "text-slate-700 hover:bg-white"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          aria-current={selected ? "true" : undefined}
                          onClick={() => openProject(p.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-medium">{p.title}</p>
                          <p
                            className={`text-[10px] capitalize ${
                              selected ? "text-indigo-800" : "text-slate-500"
                            }`}
                          >
                            {p.current_stage} · v{p.version}
                          </p>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.title}`}
                          disabled={busy}
                          onClick={() => setPendingDelete(p)}
                          className={`ml-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 ${
                            selected ? "text-indigo-700 hover:text-indigo-950" : "text-slate-500 hover:text-slate-900"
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
                {workspaceState === "offline" ? "Unavailable" : health ? "Online" : "Connecting"}
              </span>
            </div>
            <p className="mt-1 font-mono text-[10px] text-[#888888]">
              {health && !Object.entries(health.providers_configured).some(([name, enabled]) => name !== "supabase" && enabled) ? "Built-in starter generator" : "OpenRouter · Gemini · Groq · APInex"}
            </p>
          </div>
        </aside>

        {/* Main Editorial Canvas */}
        <main data-workspace-state={workspaceState} className="min-w-0 flex-1 px-4 py-5 sm:px-10 sm:py-9">
          {projects.length > 0 && (
            <label className="mb-4 block text-xs lg:hidden">
              Your projects
              <select className="mt-1 block w-full rounded-lg border p-2" value={activeProject?.id || ""}
                disabled={busy}
                onChange={e => { if (e.target.value) void openProject(e.target.value); else selectProject(null); }}>
                <option value="">New idea</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </label>
          )}
          {workspaceState === "loading" && <p role="status" className="mb-4 text-sm text-neutral-600">{slowConnection ? "The workspace is taking a little longer to connect. You can write your idea while you wait." : "Loading your workspace…"} </p>}
          {errorMsg && (
            <div role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
              {errorMsg}
              {workspaceState === "offline" && (
                <button type="button" onClick={loadWorkspace} className="ml-3 inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-medium">
                  <RefreshCw className="size-3.5" /> Retry connection
                </button>
              )}
            </div>
          )}
          {opening && <p role="status" className="mb-3 text-sm text-neutral-600">Opening project…</p>}
          {saveNotice && !errorMsg && <p role="status" className="mb-3 text-sm text-emerald-800">{saveNotice}</p>}

          {!activeProject ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl space-y-5"
            >
              <div className="studio-hero overflow-hidden rounded-2xl px-5 py-7 text-white sm:rounded-3xl sm:px-9 sm:py-10">
                <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-200">
                  <Sparkles className="size-4" /> Product studio
                </p>
                <h1 className="mt-3 max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">Give your idea a working first version.</h1>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-indigo-100 sm:text-base">
                  Start with a brief, approve the plan and design, then try the app you can share or export.
                </p>
              </div>

              <form onSubmit={handleStartIdea} className="space-y-3">
                <div className="rounded-2xl border border-neutral-300 bg-white p-4 shadow-sm transition-colors focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-100 sm:p-5">
                  <label htmlFor="studio-idea" className="mb-2 block text-sm font-semibold">What are you building?</label>
                  <textarea id="studio-idea"
                    ref={promptRef} aria-label="App idea" disabled={Boolean(thinkingPhase)}
                    rows={3} maxLength={4000} value={ideaPrompt}
                    onChange={e => { keepComposerOpen(); setIdeaPrompt(e.target.value); persistDraft(e.target.value, projectName); }}
                    placeholder="Describe the website or application you want to build..."
                    className="w-full resize-y rounded-xl border border-indigo-100 bg-indigo-50/45 px-3 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none"
                  />
                  <input aria-label="Project name" placeholder="Project name (optional)"
                    disabled={Boolean(thinkingPhase)} maxLength={120} value={projectName}
                    onChange={e => { keepComposerOpen(); setProjectName(e.target.value); persistDraft(ideaPrompt, e.target.value); }}
                    className="mt-2 w-full rounded-lg border border-transparent px-3 py-2 text-sm hover:border-indigo-100 focus:border-indigo-400 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-col gap-3 border-t border-indigo-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-neutral-600">
                      {ideaPrompt || projectName ? "Draft kept in this browser" : "Start with the main task your users need."}
                    </p>

                    <button
                      type="submit"
                      disabled={busy || workspaceState !== "ready" || ideaPrompt.trim().length < 8}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-40"
                    >
                      Start research <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {thinkingPhase && (
                  <div className="pt-1">
                    <ThinkingIndicator phase={thinkingPhase} />
                  </div>
                )}
              </form>

              <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
                <section aria-labelledby="example-heading">
                  <h2 id="example-heading" className="mb-2.5 text-sm font-semibold text-slate-900">Start from an example</h2>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {EXAMPLE_IDEAS.map(ex => {
                      const Icon = ex.icon;
                      return (
                        <button key={ex.label} type="button" disabled={Boolean(thinkingPhase)}
                          onClick={() => { keepComposerOpen(); setIdeaPrompt(ex.prompt); persistDraft(ex.prompt, projectName); promptRef.current?.focus(); }}
                          className="group rounded-xl border border-indigo-100 bg-white p-3 text-left transition hover:border-indigo-400 hover:shadow-sm">
                          <Icon className="mb-2 size-4 text-indigo-700" />
                          <span className="block text-sm font-semibold">{ex.label}</span>
                          <span className="mt-1 block text-xs leading-relaxed text-slate-600">{ex.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <a href="/demo" className="group flex items-center gap-3 overflow-hidden rounded-2xl border border-indigo-100 bg-white p-2.5 transition hover:border-indigo-300 hover:shadow-sm">
                  <img src="https://images.unsplash.com/photo-1544923246-77307dd654cb?auto=format&fit=crop&w=320&q=85" alt=""
                    className="h-20 w-[5.5rem] shrink-0 rounded-xl object-cover" referrerPolicy="no-referrer" />
                  <span className="min-w-0">
                    <span className="block text-xs text-indigo-800">Working example</span>
                    <span className="mt-1 block text-base font-semibold">Try the Orcs storefront</span>
                    <span className="mt-1 block text-xs text-slate-600">Pick a size and try checkout.</span>
                  </span>
                  <ArrowUpRight className="ml-auto size-4 shrink-0 text-indigo-700" />
                </a>
              </div>

              {projects.length > 0 && (
                <section aria-labelledby="recent-heading">
                  <h2 id="recent-heading" className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <LayoutGrid className="size-4 text-indigo-700" /> Recent projects
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {projects.slice(0, 6).map(project => (
                      <button type="button" key={project.id} disabled={busy} onClick={() => openProject(project.id)}
                        className="min-w-0 rounded-xl border border-indigo-100 bg-white px-4 py-3 text-left hover:border-indigo-400">
                        <span className="block truncate text-sm font-semibold">{project.title}</span>
                        <span className="mt-1 block text-xs capitalize text-slate-600">{project.current_stage} · v{project.version}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`${activeProject.id}-${visibleStage}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl"
            >
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <p className="mr-2 text-xs font-semibold text-neutral-600">
                  {STAGES[stageIndex]?.num} / 06 · {STAGES[stageIndex]?.label}
                </p>
                {completedStages.map(stage => (
                  <button key={stage.id} type="button" disabled={busy}
                    aria-pressed={reviewStage === stage.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-neutral-50 disabled:opacity-50"
                    onClick={() => setReviewStage(stage.id as typeof reviewStage)}>
                    <Check className="size-3" /> Review {stage.label.toLowerCase()}
                  </button>
                ))}
                {reviewStage && (
                  <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs text-white"
                    onClick={() => setReviewStage(null)}>
                    <ArrowLeft className="size-3" /> Return to {STAGES[stageIndex]?.label}
                  </button>
                )}
                <button type="button" disabled={busy} className="ml-auto rounded-md p-1.5 text-neutral-500 lg:hidden"
                  aria-label={`Delete ${activeProject.title}`} onClick={() => setPendingDelete(activeProject)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
              {thinkingPhase && <div className="mb-5"><ThinkingIndicator phase={thinkingPhase} /></div>}
              {visibleStage === "research" && (
                <ResearchStageView
                  project={activeProject}
                  busy={busy}
                  readOnly={Boolean(reviewStage)}
                  onApproveResearch={handleApproveResearch}
                />
              )}

              {visibleStage === "planning" && (
                <PlanningStageView
                  project={activeProject}
                  busy={busy}
                  readOnly={Boolean(reviewStage)}
                  onUpdatePlan={handleUpdatePlan}
                  onApprovePlan={handleApprovePlan}
                />
              )}

              {visibleStage === "design" && (
                <DesignStageView
                  project={activeProject}
                  busy={busy}
                  readOnly={Boolean(reviewStage)}
                  onBuildWithDirection={handleBuildWithDirection}
                />
              )}

              {(visibleStage === "delivery" ||
                visibleStage === "engineering" ||
                visibleStage === "qa") && (
                <DeliveryStageView
                  project={activeProject}
                  busy={busy}
                  exporting={exporting}
                  onExport={handleExport}
                  onIterate={handleIterate}
                  onSaveProducts={handleUpdateStorefront}
                  onRebuild={direction => handleBuildWithDirection(direction, true)}
                  modelConnected={Boolean(buildConnection)}
                />
              )}
            </motion.div>
          )}
        </main>
      </div>
      <Dialog.Root open={pendingDelete !== null} onOpenChange={open => { if (!open && !deleting) setPendingDelete(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-neutral-950/35" />
          <Dialog.Content role="alertdialog" className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-5 shadow-xl">
            <Dialog.Title className="break-words text-lg font-semibold">Delete {pendingDelete?.title}?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-neutral-600">This removes the project, its files, and version history from your workspace.</Dialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close disabled={deleting} className="rounded-lg border px-3 py-2 text-sm">Cancel</Dialog.Close>
              <button type="button" disabled={deleting} onClick={handleDeleteProject} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white">
                {deleting ? "Deleting…" : "Delete project"}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
    </MotionConfig>
  );
}
