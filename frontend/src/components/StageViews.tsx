"use client";

import React, { useEffect, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  FileCode,
  FolderTree,
  History,
  Layers,
  Package,
  Pencil,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { WorkflowFrame } from "./WorkflowFrame";
import { ShareStorefront } from "./ShareStorefront";
import { StorefrontEditor } from "./StorefrontEditor";
import { LiveAppPreview } from "./LiveAppPreview";
import {
  ProductSpecification,
  ProjectRecord,
  StorefrontProductEdit,
} from "@/lib/types";

interface ResearchViewProps {
  project: ProjectRecord;
  busy: boolean;
  readOnly?: boolean;
  onApproveResearch: () => void;
}

export function ResearchStageView({
  project,
  busy,
  readOnly = false,
  onApproveResearch,
}: ResearchViewProps) {
  const r = project.research;
  if (!r) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#666666]">
            Stage 01 · Research &amp; Understanding
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            {r.product_title}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#555555]">
            {r.summary}
          </p>
        </div>
        {!readOnly && (
          <button
          type="button"
          disabled={busy}
          onClick={onApproveResearch}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          Approve Research &amp; Draft Plan <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
        <h3 className="text-xs font-semibold text-emerald-950">Your brief</h3>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-neutral-800">{project.idea_prompt}</p>
      </section>

      {/* Users & Pain Points */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            Intended Users
          </h3>
          <ul className="mt-4 space-y-2.5">
            {r.target_users.map((u) => (
              <li key={u} className="flex items-start gap-2.5 text-sm text-[#333333]">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#0A0A0A]" />
                <span>{u}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            Core Problems Identified
          </h3>
          <ul className="mt-4 space-y-2.5">
            {r.user_problems.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm text-[#333333]">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#0A0A0A]" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Competitor Matrix */}
      <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            Market &amp; Competitor Notes
          </h3>
          <span className="font-mono text-[11px] text-[#666666]">{r.model_used}</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {r.competitors.map((comp) => (
            <div
              key={comp.name}
              className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-4"
            >
              <p className="text-sm font-semibold text-[#0A0A0A]">{comp.name}</p>
              <p className="text-[11px] text-[#666666]">{comp.category}</p>
              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <span className="font-medium text-[#0A0A0A]">Does well:</span>
                  <ul className="mt-1 space-y-1 text-[#555555]">
                    {comp.strengths.map((s) => (
                      <li key={s}>+ {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="font-medium text-[#0A0A0A]">Gaps:</span>
                  <ul className="mt-1 space-y-1 text-[#555555]">
                    {comp.weaknesses.map((w) => (
                      <li key={w}>− {w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Necessary Features, Expectations, Opportunities */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            Necessary Features
          </h3>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#444444]">
            {r.necessary_features.map((f) => (
              <li key={f} className="border-b border-[#F0F0F0] pb-2 last:border-b-0">
                {f}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            User Expectations
          </h3>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#444444]">
            {r.user_expectations.map((e) => (
              <li key={e} className="border-b border-[#F0F0F0] pb-2 last:border-b-0">
                {e}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
            Differentiation Opportunities
          </h3>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#444444]">
            {r.opportunities.map((o) => (
              <li key={o} className="border-b border-[#F0F0F0] pb-2 last:border-b-0">
                {o}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Epistemic Separation: Verified vs Assumptions vs Recommendations */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#0A0A0A] bg-white p-5">
          <span className="inline-block rounded border border-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Verified Information
          </span>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#222222]">
            {r.verified_information.map((v) => (
              <li key={v}>• {v}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5">
          <span className="inline-block rounded border border-[#D4D4D4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#555555]">
            Explicit Assumptions
          </span>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#555555]">
            {r.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
          <span className="inline-block rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
            Recommendations
          </span>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#222222]">
            {r.recommendations.map((rec) => (
              <li key={rec}>• {rec}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

interface PlanningViewProps {
  project: ProjectRecord;
  busy: boolean;
  readOnly?: boolean;
  onUpdatePlan: (spec: ProductSpecification) => Promise<boolean>;
  onApprovePlan: () => void;
}

export function PlanningStageView({
  project,
  busy,
  readOnly = false,
  onUpdatePlan,
  onApprovePlan,
}: PlanningViewProps) {
  const spec = project.specification;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftNav, setDraftNav] = useState(spec?.navigation_model || "");
  const [draftArch, setDraftArch] = useState(spec?.architecture_summary || "");
  const [draftEdge, setDraftEdge] = useState((spec?.edge_cases || []).join("\n"));

  useEffect(() => {
    setEditing(false);
    setDraftNav(spec?.navigation_model || "");
    setDraftArch(spec?.architecture_summary || "");
    setDraftEdge((spec?.edge_cases || []).join("\n"));
  }, [project.id, spec?.version, spec?.navigation_model, spec?.architecture_summary, spec?.edge_cases]);

  if (!spec) return null;

  async function saveEdits() {
    if (!spec || saving) return;
    setSaving(true);
    const saved = await onUpdatePlan({
      ...spec,
      navigation_model: draftNav,
      architecture_summary: draftArch,
      edge_cases: draftEdge
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setSaving(false);
    if (saved) setEditing(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#666666]">
            Stage 02 · Product Planning (v{spec.version})
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Product &amp; Architecture Specification
          </h2>
          <p className="mt-1 text-sm text-[#555555]">
            Review features, user journeys, database schema, roles, and edge cases before Design Intelligence.
          </p>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy || saving}
            onClick={() => {
              setDraftNav(spec.navigation_model);
              setDraftArch(spec.architecture_summary);
              setDraftEdge(spec.edge_cases.join("\n"));
              setEditing(!editing);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-4 text-xs font-medium text-[#0A0A0A] hover:border-[#0A0A0A]"
          >
            <Pencil className="h-3.5 w-3.5" /> {editing ? "Cancel" : "Refine Plan"}
          </button>
          <button
            type="button"
            disabled={busy || editing || saving}
            onClick={onApprovePlan}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Approve Plan &amp; Explore Design <ArrowRight className="h-3.5 w-3.5" />
          </button>
          </div>
        )}
      </div>

      {editing && (
        <div className="space-y-4 rounded-xl border border-[#0A0A0A] bg-[#FAFAFA] p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider">
            Edit Specification Details
          </h3>
          <div>
            <label className="text-xs font-medium text-[#444444]">Navigation Model</label>
            <input
              value={draftNav}
              onChange={(e) => setDraftNav(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 text-sm outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#444444]">Architecture Summary</label>
            <textarea
              rows={2}
              value={draftArch}
              onChange={(e) => setDraftArch(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white p-3 text-sm outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#444444]">Edge Cases (one per line)</label>
            <textarea
              rows={4}
              value={draftEdge}
              onChange={(e) => setDraftEdge(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white p-3 text-xs font-mono outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={saveEdits}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-4 text-xs font-medium text-white"
          >
            <Check className="h-3.5 w-3.5" /> Save Specification
          </button>
        </div>
      )}

      {/* Core & Secondary Features */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider">Core Features</h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {spec.core_features.map((f) => (
              <div key={f.id} className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#666666]">{f.id}</span>
                  <span className="rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[10px] text-white">
                    core
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#0A0A0A]">{f.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#555555]">{f.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider">Secondary Features</h3>
            <div className="mt-3 space-y-2.5">
              {spec.secondary_features.map((f) => (
                <div key={f.id} className="rounded-lg border border-[#E5E5E5] p-3">
                  <p className="text-xs font-semibold text-[#0A0A0A]">{f.name}</p>
                  <p className="mt-1 text-[11px] text-[#666666]">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-[#E5E5E5] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider">Architecture</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#555555]">
              {spec.architecture_summary}
            </p>
          </div>
        </div>
      </div>

      {/* Journeys & Page Routes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider">User Journeys</h3>
          <div className="mt-4 space-y-4">
            {spec.user_journeys.map((j) => (
              <div key={j.name} className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{j.name}</p>
                  <span className="text-[11px] text-[#666666]">{j.actor}</span>
                </div>
                <ol className="mt-2.5 space-y-1.5 text-xs text-[#444444]">
                  {j.steps.map((s, idx) => (
                    <li key={s}>
                      <span className="font-mono text-[#888888]">0{idx + 1}.</span> {s}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider">
            Page Structure &amp; Navigation
          </h3>
          <p className="mt-2 text-xs text-[#666666]">{spec.navigation_model}</p>
          <div className="mt-4 space-y-3">
            {spec.page_structure.map((pg) => (
              <div key={pg.route} className="rounded-lg border border-[#E5E5E5] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold">{pg.route}</span>
                  <span className="text-xs text-[#666666]">{pg.title}</span>
                </div>
                <p className="mt-1 text-xs text-[#555555]">{pg.purpose}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pg.key_components.map((c) => (
                    <span
                      key={c}
                      className="rounded border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Database & Roles & Edge Cases */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-[#E5E5E5] bg-white p-6">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <Database className="h-3.5 w-3.5" /> Database Requirements &amp; RLS
          </h3>
          <div className="mt-4 space-y-3">
            {spec.database_requirements.map((tbl) => (
              <div key={tbl.table_name} className="rounded-lg border border-[#E5E5E5] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold">{tbl.table_name}</span>
                  <span className="text-[11px] text-[#666666]">{tbl.rls_policy}</span>
                </div>
                <p className="mt-1 text-xs text-[#555555]">{tbl.purpose}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {tbl.columns.map((col) => (
                    <span
                      key={col}
                      className="rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] text-[#222222]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider">Roles &amp; Permissions</h3>
            <div className="mt-3 space-y-2.5">
              {spec.roles_permissions.map((rp) => (
                <div key={rp.role} className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                  <p className="text-xs font-semibold">{rp.role}</p>
                  <p className="mt-1 text-[11px] text-[#444444]">
                    {rp.capabilities.join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-[#E5E5E5] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider">Edge Cases</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-[#555555]">
              {spec.edge_cases.map((ec) => (
                <li key={ec}>• {ec}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

interface DesignViewProps {
  project: ProjectRecord;
  busy: boolean;
  readOnly?: boolean;
  onBuildWithDirection: (directionId: string) => void;
}

export function DesignStageView({
  project,
  busy,
  readOnly = false,
  onBuildWithDirection,
}: DesignViewProps) {
  const bundle = project.design_bundle;
  const [selectedId, setSelectedId] = useState(
    bundle?.constitution?.selected_direction_id || bundle?.directions[0]?.id || "minimal-editorial"
  );

  useEffect(() => {
    setSelectedId(
      bundle?.constitution?.selected_direction_id || bundle?.directions[0]?.id || "minimal-editorial"
    );
  }, [project.id, bundle?.constitution?.selected_direction_id, bundle?.directions]);

  if (!bundle) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#666666]">
            Stage 03 · Design Intelligence
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Select Visual Direction &amp; Lock Design Constitution
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#555555]">
            Pick a layout and typography. Orchestra builds the application when you approve the design. Connect a Groq or Gemini key in Studio settings for a custom workflow.
          </p>
        </div>
        {!readOnly && (
          <button
          type="button"
          disabled={busy}
          onClick={() => onBuildWithDirection(selectedId)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          Lock Constitution &amp; Build App <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {bundle.directions.map((dir) => {
          const active = selectedId === dir.id;
          return (
            <button
              key={dir.id}
              type="button"
              onClick={() => setSelectedId(dir.id)}
              aria-pressed={active}
              disabled={readOnly || busy}
              className={`group flex flex-col justify-between rounded-xl border p-6 text-left transition-all ${
                active
                  ? "border-[#0A0A0A] bg-[#FAFAFA] ring-1 ring-[#0A0A0A]"
                  : "border-[#E5E5E5] bg-white hover:border-[#999999]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#666666]">
                    {dir.archetype}
                  </span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      active
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                        : "border-[#D4D4D4]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#0A0A0A]">
                  {dir.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#555555]">
                  {dir.philosophy}
                </p>

                {/* Mini visual preview inside direction card */}
                <div
                  className="mt-5 border p-4"
                  style={{
                    backgroundColor: dir.palette.background,
                    borderColor: dir.palette.border,
                    borderRadius: dir.border_radius,
                    color: dir.palette.foreground,
                  }}
                >
                  <p className="text-sm font-semibold">{dir.sample_headline}</p>
                  <p
                    className="mt-1 text-[11px]"
                    style={{ color: dir.palette.muted }}
                  >
                    {dir.sample_subcopy}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className="px-2.5 py-1 text-[10px] font-medium text-white"
                      style={{
                        backgroundColor: dir.palette.accent,
                        borderRadius: dir.border_radius,
                      }}
                    >
                      Primary Action
                    </span>
                    <span
                      className="border px-2.5 py-1 text-[10px]"
                      style={{
                        borderColor: dir.palette.border,
                        borderRadius: dir.border_radius,
                      }}
                    >
                      Secondary
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-[#E5E5E5] pt-4 text-[11px] text-[#555555]">
                <div className="flex justify-between">
                  <span>Typography</span>
                  <span className="font-medium text-[#0A0A0A]">{dir.typography_display}</span>
                </div>
                <div className="flex justify-between">
                  <span>Radius / Density</span>
                  <span className="font-mono text-[#0A0A0A]">
                    {dir.border_radius} · {dir.density}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface DeliveryViewProps {
  project: ProjectRecord;
  busy: boolean;
  exporting: boolean;
  onExport: () => void;
  onIterate: (instruction: string) => Promise<boolean>;
  modelConnected: boolean;
  onRebuild: (direction: string) => void;
  onSaveProducts: (products: StorefrontProductEdit[]) => Promise<boolean>;
}

export function DeliveryStageView({
  project,
  busy,
  exporting,
  onExport,
  onIterate,
  onSaveProducts,
  modelConnected,
  onRebuild,
}: DeliveryViewProps) {
  const workflowHtml = project.files.find((file) => file.path === "public/workspace.html")?.content;
  const workflow = project.preview_spec?.workflow;
  const shopHtml = project.files.find((file) => file.path === "public/shop.html")?.content;
  const catalog = shopHtml && project.files.find((file) => file.path === "src/catalog.json")?.content;
  const defaultCodePath =
    (workflowHtml ? "public/workspace.html" : undefined) || project.files.find((f) => f.path === "src/app/page.tsx")?.path ||
    project.files[0]?.path ||
    "";
  const [selectedPath, setSelectedPath] = useState(defaultCodePath);
  const [copied, setCopied] = useState(false);
  const [iterInput, setIterInput] = useState("");
  const [previewWidth, setPreviewWidth] = useState<"full" | "mobile">("full");

  useEffect(() => {
    setSelectedPath(
      project.files.find((f) => f.path === "src/app/page.tsx")?.path ||
        project.files[0]?.path ||
        ""
    );
  }, [project.id, project.files]);

  const activeFile =
    project.files.find((f) => f.path === selectedPath) || project.files[0];

  const constitution = project.design_bundle?.constitution;
  const qa = project.qa_report;

  async function copyCode() {
    if (!activeFile) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeFile.content);
      } else {
        const ta = document.createElement("textarea");
        ta.value = activeFile.content;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  async function handleIterateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!iterInput.trim() || busy) return;
    if (await onIterate(iterInput.trim())) setIterInput("");
  }

  return (
    <div className="space-y-6">
      {/* Delivery Top Bar */}
      <div className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
              {workflowHtml ? "App built" : "Starter ready"} · v{project.version}
            </span>
            {qa && (
              <span className="rounded border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 text-[10px] font-mono text-[#333333]">
                Source checks: {qa.overall_status.toUpperCase()} · Cycle {qa.cycle_number}/{qa.max_cycles}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            {project.title}
          </h2>
          <p className="mt-1 text-xs text-[#666666]">
            Tokens used: <span className="font-mono text-[#0A0A0A]">{project.tokens_used.toLocaleString()}</span> · Estimated cost: <span className="font-mono text-[#0A0A0A]">${(project.cost_cents / 100).toFixed(3)}</span> · Constitution: <span className="font-medium text-[#0A0A0A]">{constitution?.selected_direction_name}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          {catalog && <ShareStorefront title={project.title} catalog={catalog} version={project.version} theme={project.preview_spec?.design_tokens} />}
          <button type="button" onClick={onExport} disabled={busy || !project.files.length}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#20275a] px-4 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50">
            <Download className="size-4" /> {exporting ? "Preparing ZIP…" : "Export Source (.zip)"}
          </button>
        </div>
      </div>

      {!workflowHtml && !shopHtml?.includes("lookbook-copy") && constitution && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
          <p className="text-sm text-indigo-950">{shopHtml ? "Refresh the storefront design and keep your product edits." : "This project uses the older sample generator. Rebuild it to get the new running app."}</p>
          <button type="button" disabled={busy} onClick={() => onRebuild(constitution.selected_direction_id)}
            className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Rebuild app</button>
        </div>
      )}

      <details open={!shopHtml && !workflowHtml} className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-950">
        <summary className="cursor-pointer font-medium">What’s included in this build</summary>
        <dl className="mt-3 space-y-3 leading-relaxed">
          <div><dt className="font-semibold">Available now</dt><dd>
            {workflowHtml && workflow ? `Working screens for ${workflow.collections.map(item => item.label).join(", ")}. The preview runs the exported app.` : shopHtml ? "Browse the collection, select sizes, edit the bag, and complete demo checkout." :
              "Explore the sample workspace and its record interactions. The export includes starter source and a database migration."}
          </dd></div>
          <div><dt className="font-semibold">Before publishing</dt><dd>
            {workflowHtml && workflow ? workflow.limitations.join(" ") : shopHtml ? "Add your products and connect order fulfilment. Demo checkout takes no payment." :
              "Your requested features still need implementation wherever they go beyond the sample workspace. Connect your production data and test the customer workflows."}
          </dd></div>
          <div><dt className="font-semibold">Your original request</dt><dd className="whitespace-pre-wrap break-words">{project.idea_prompt}</dd></div>
        </dl>
      </details>

      {/* Main Delivery Tabs */}
      <Tabs.Root defaultValue="preview" className="space-y-5">
        <Tabs.List className="flex flex-wrap gap-1 rounded-xl border border-indigo-100 bg-white p-1.5">
          {[
            { value: "preview", label: "Preview", icon: Sparkles },
            ...(catalog ? [{ value: "products", label: "Products", icon: Package }] : []),
            { value: "code", label: `Source Code (${project.files.length})`, icon: Code2 },
            { value: "qa", label: "QA & Engineering", icon: ShieldCheck },
            { value: "constitution", label: "Design Constitution", icon: Layers },
            { value: "history", label: `Versions (${project.versions.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <Tabs.Trigger
                key={tab.value}
                value={tab.value}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-[#666666] transition-colors data-[state=active]:bg-indigo-50 data-[state=active]:text-indigo-950 hover:text-[#0A0A0A]"
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        <Tabs.Content value="preview" forceMount className="data-[state=inactive]:hidden">
          {shopHtml || workflowHtml ? (
            <div className="rounded-xl border bg-neutral-50 p-2 sm:p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-neutral-700">Interactive demo</p>
                <div className="flex gap-1" role="group" aria-label="Preview width">
                  {(["full", "mobile"] as const).map(width => (
                    <button key={width} type="button" aria-pressed={previewWidth === width}
                      className="rounded-md border px-2 py-1 text-xs aria-pressed:bg-neutral-900 aria-pressed:text-white"
                      onClick={() => setPreviewWidth(width)}>
                      {width === "full" ? "Full width" : "Mobile"}
                    </button>
                  ))}
                </div>
              </div>
              {workflowHtml ? (
                <WorkflowFrame projectId={project.id} title={project.title} document={workflowHtml} mobile={previewWidth === "mobile"} />
              ) : (
                <iframe title={project.title + " storefront preview"} sandbox="allow-scripts allow-forms"
                  srcDoc={shopHtml?.replace("preview=false;", "preview=true;")}
                  className={`mx-auto block h-[min(75vh,780px)] min-h-96 w-full rounded-lg border border-[#E5E5E5] bg-white ${previewWidth === "mobile" ? "max-w-[390px]" : ""}`} />
              )}
            </div>
          ) : project.preview_spec && (
            <LiveAppPreview projectId={project.id} spec={project.preview_spec} />
          )}
        </Tabs.Content>

        {catalog && (
          <Tabs.Content value="products" forceMount className="data-[state=inactive]:hidden">
            <StorefrontEditor catalog={catalog} busy={busy} onSave={onSaveProducts} />
          </Tabs.Content>
        )}

        <Tabs.Content value="code">
          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E5E5E5] bg-white lg:grid-cols-4">
            <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] p-3 lg:border-b-0 lg:border-r">
              <p className="mb-2 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                <FolderTree className="h-3.5 w-3.5" /> Repository Files
              </p>
              <div className="space-y-1">
                {project.files.map((gf) => (
                  <button
                    key={gf.path}
                    type="button"
                    onClick={() => setSelectedPath(gf.path)}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors ${
                      activeFile?.path === gf.path
                        ? "bg-[#0A0A0A] text-white"
                        : "text-[#444444] hover:bg-[#EFEFEF]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileCode className="h-3 w-3 shrink-0" />
                      <span className="truncate">{gf.path}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 flex flex-col">
              {activeFile && (
                <>
                  <div className="flex items-center justify-between border-b border-[#E5E5E5] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium">{activeFile.path}</span>
                      <span className="rounded border border-[#E5E5E5] px-1.5 py-0.5 text-[10px] text-[#666666]">
                        {activeFile.department}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={copyCode}
                      className="inline-flex items-center gap-1 rounded border border-[#E5E5E5] px-2.5 py-1 text-[11px] hover:border-[#0A0A0A]"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="max-h-[520px] overflow-auto bg-[#FAFAFA] p-4 font-mono text-xs leading-relaxed text-[#111111]">
                    <code>{activeFile.content}</code>
                  </pre>
                </>
              )}
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="qa" className="space-y-6">
          {/* Task Graph */}
          <section className="rounded-xl border border-[#E5E5E5] bg-white p-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider">
              Stage 04 · Engineering Task Graph
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {project.tasks.map((t) => (
                <div key={t.task_key} className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#666666]">
                      {t.task_key} · {t.department}
                    </span>
                    <span className="rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] text-white">
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold">{t.title}</p>
                  <p className="mt-1 text-xs text-[#555555]">{t.output_summary}</p>
                  <p className="mt-2 font-mono text-[10px] text-[#777777]">
                    {t.model_provider}:{t.model_name} · {t.tokens_used} tokens
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* QA Checks */}
          {qa && (
            <section className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider">
                  Stage 05 · Source checks
                </h3>
                <span className="font-mono text-[11px] text-[#666666]">
                  Source analysis · Cycle {qa.cycle_number}/{qa.max_cycles}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[
                  ...qa.functional_checks,
                  ...qa.visual_checks,
                  ...qa.responsive_checks,
                  ...qa.engineering_security_checks,
                ].map((chk) => (
                  <div key={chk.id} className="rounded-lg border border-[#E5E5E5] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase text-[#666666]">
                        {chk.id} · {chk.category.replace("_", " & ")}
                      </span>
                      <span className="rounded border border-[#0A0A0A] px-2 py-0.5 text-[10px] font-medium">
                        {chk.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium">{chk.title}</p>
                    <p className="mt-1 text-xs text-[#555555]">{chk.detail}</p>
                    <p className="mt-1.5 font-mono text-[10px] text-[#777777]">{chk.evidence}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </Tabs.Content>

        <Tabs.Content value="constitution" className="space-y-6">
          {constitution && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[
                  { title: "Typography", data: constitution.typography },
                  { title: "Colour Tokens", data: constitution.colour },
                  { title: "Layout", data: constitution.layout },
                  { title: "Spacing", data: constitution.spacing },
                  { title: "Components", data: constitution.components },
                  { title: "Icons & Visual Treatment", data: { ...constitution.icons, ...constitution.visual_treatment } },
                  { title: "Animation", data: constitution.animation },
                  { title: "Responsive Behaviour", data: constitution.responsive_behaviour },
                  { title: "Accessibility", data: constitution.accessibility },
                ].map((pillar) => (
                  <div key={pillar.title} className="rounded-xl border border-[#E5E5E5] bg-white p-5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider">
                      {pillar.title}
                    </h4>
                    <dl className="mt-3 space-y-2 text-xs">
                      {Object.entries(pillar.data).map(([k, v]) => (
                        <div key={k} className="border-b border-[#F4F4F5] pb-1.5 last:border-b-0">
                          <dt className="font-mono text-[10px] text-[#777777]">{k}</dt>
                          <dd className="mt-0.5 text-[#111111]">
                            {typeof v === "string" ? v : JSON.stringify(v)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>

              {project.design_bundle?.reviews && (
                <section className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-6">
                  <h4 className="text-xs font-semibold uppercase tracking-wider">
                    Design Review Notes
                  </h4>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                    {project.design_bundle.reviews.map((rev) => (
                      <div key={rev.reviewer_role} className="rounded-lg border border-[#E5E5E5] bg-white p-4">
                        <p className="text-xs font-semibold">{rev.reviewer_role}</p>
                        <p className="font-mono text-[10px] text-[#777777]">{rev.model_used}</p>
                        <p className="mt-2 text-xs text-[#444444]">{rev.finding}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </Tabs.Content>

        <Tabs.Content value="history" className="space-y-6">
          <form
            onSubmit={handleIterateSubmit}
            className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-5"
          >
            <h4 className="text-xs font-semibold uppercase tracking-wider">
              {workflowHtml ? "Change the app" : "Request a change"} · v{project.version}
            </h4>
            <p className="mt-1 text-xs text-[#666666]">
              {workflowHtml ? modelConnected
                ? "Describe a change to the fields, screens, or actions. A successful build updates the preview and export."
                : "Connect Groq or Gemini in Studio settings to update the app from an instruction."
                : "Record the change you want so it stays with the export and version history."}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                aria-label="Change request"
                maxLength={2000}
                disabled={busy}
                value={iterInput}
                onChange={(e) => setIterInput(e.target.value)}
                placeholder="e.g., Add CSV export button and weekly margin breakdown alert..."
                className="h-10 flex-1 rounded-lg border border-[#D4D4D4] bg-white px-3 text-sm outline-none focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                disabled={busy || !iterInput.trim() || Boolean(workflowHtml && !modelConnected)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0A0A0A] px-5 text-xs font-medium text-white disabled:opacity-40"
              >
                {workflowHtml ? "Build update" : "Save change request"}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6">
            <h4 className="text-xs font-semibold uppercase tracking-wider">Version History</h4>
            <div className="mt-4 divide-y divide-[#F0F0F0]">
              {project.versions.map((ver) => (
                <div key={ver.version} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <span className="font-mono font-semibold">v{ver.version}</span>
                    <span className="ml-3 text-[#333333]">{ver.summary}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#888888]">
                    {new Date(ver.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
