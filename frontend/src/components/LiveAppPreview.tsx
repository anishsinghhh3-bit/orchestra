"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Monitor,
  Plus,
  Search,
  Smartphone,
  Tablet,
} from "lucide-react";
import { PreviewAppSpec } from "@/lib/types";

interface LiveAppPreviewProps {
  projectId: string;
  spec: PreviewAppSpec;
}

export function LiveAppPreview({ projectId, spec }: LiveAppPreviewProps) {
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [activeNav, setActiveNav] = useState(spec.nav_items[0]?.id || "overview");
  const [records, setRecords] = useState(spec.records);
  const [query, setQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");

  useEffect(() => {
    setRecords(spec.records);
    setActiveNav(spec.nav_items[0]?.id || "overview");
    setQuery("");
  }, [projectId, spec.records, spec.nav_items]);

  const radius = spec.design_tokens.radius || "6px";
  const bg = spec.design_tokens.background || "#FFFFFF";
  const surface = spec.design_tokens.surface || "#FAFAFA";
  const fg = spec.design_tokens.foreground || "#0A0A0A";
  const muted = spec.design_tokens.muted || "#6B6B6B";
  const border = spec.design_tokens.border || "#E5E5E5";
  const accent = spec.design_tokens.accent || "#0A0A0A";

  const filtered = records.filter(
    (r) =>
      r.name.toLowerCase().includes(query.toLowerCase()) ||
      r.id.toLowerCase().includes(query.toLowerCase())
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setRecords((prev) => [
      {
        id: `NEW-${prev.length + 101}`,
        name: newTitle.trim(),
        meta: "Added inside live preview",
        status: "Active",
        metric: "Verified",
      },
      ...prev,
    ]);
    setNewTitle("");
  }

  const frameWidth =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
      ? "max-w-[768px]"
      : "max-w-full";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5 rounded-lg">
        <div className="flex items-center gap-2 text-xs text-[#666666]">
          <span className="inline-block h-2 w-2 rounded-full bg-[#0A0A0A]" />
          <span className="font-medium text-[#0A0A0A]">Interactive Preview</span>
          <span>·</span>
          <span className="font-mono">{spec.app_name}</span>
        </div>

        <div className="flex items-center gap-1 border border-[#E5E5E5] bg-white p-0.5 rounded-md">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${
              viewport === "desktop"
                ? "bg-[#0A0A0A] text-white"
                : "text-[#666666] hover:text-[#0A0A0A]"
            }`}
          >
            <Monitor className="h-3.5 w-3.5" /> Desktop
          </button>
          <button
            type="button"
            onClick={() => setViewport("tablet")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${
              viewport === "tablet"
                ? "bg-[#0A0A0A] text-white"
                : "text-[#666666] hover:text-[#0A0A0A]"
            }`}
          >
            <Tablet className="h-3.5 w-3.5" /> Tablet
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${
              viewport === "mobile"
                ? "bg-[#0A0A0A] text-white"
                : "text-[#666666] hover:text-[#0A0A0A]"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> Mobile
          </button>
        </div>
      </div>

      <div className="flex justify-center border border-[#E5E5E5] bg-[#F4F4F5] p-4 sm:p-6 rounded-xl">
        <div
          className={`w-full transition-all duration-300 border shadow-xs overflow-hidden ${frameWidth}`}
          style={{
            backgroundColor: bg,
            color: fg,
            borderColor: border,
            borderRadius: radius,
          }}
        >
          {/* Generated App Header */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
            style={{ borderColor: border }}
          >
            <div>
              <p
                className="text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ color: muted }}
              >
                {spec.domain_type.replace("_", " ")}
              </p>
              <h3 className="text-base font-semibold tracking-tight">{spec.app_name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {spec.nav_items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className="px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    borderRadius: radius,
                    backgroundColor: activeNav === item.id ? accent : "transparent",
                    color: activeNav === item.id ? "#FFFFFF" : muted,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* KPI Strip */}
            <div
              className={`grid gap-3 ${
                viewport === "mobile"
                  ? "grid-cols-1"
                  : viewport === "tablet"
                  ? "grid-cols-2"
                  : "grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {spec.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="border p-3.5"
                  style={{
                    backgroundColor: surface,
                    borderColor: border,
                    borderRadius: radius,
                  }}
                >
                  <p className="text-[11px]" style={{ color: muted }}>
                    {kpi.label}
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tabular-nums">{kpi.value}</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: muted }}>
                    {kpi.delta}
                  </p>
                </div>
              ))}
            </div>

            {/* Workspace Split */}
            <div
              className={`grid gap-4 ${
                viewport === "desktop" ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1"
              }`}
            >
              <div
                className={`border p-4 ${viewport === "desktop" ? "lg:col-span-2" : ""}`}
                style={{ borderColor: border, borderRadius: radius }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">{spec.primary_records_title}</h4>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5"
                      style={{ color: muted }}
                    />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter..."
                      className="h-7.5 border pl-8 pr-2.5 text-xs outline-none"
                      style={{
                        borderColor: border,
                        backgroundColor: surface,
                        borderRadius: radius,
                      }}
                    />
                  </div>
                </div>

                <form onSubmit={handleAdd} className="mt-3 flex gap-2">
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Try adding a live record..."
                    className="h-8 flex-1 border px-2.5 text-xs outline-none"
                    style={{ borderColor: border, borderRadius: radius }}
                  />
                  <button
                    type="submit"
                    className="inline-flex h-8 items-center gap-1 px-3 text-xs font-medium text-white"
                    style={{ backgroundColor: accent, borderRadius: radius }}
                  >
                    <Plus className="h-3.5 w-3.5" /> {spec.quick_action_label}
                  </button>
                </form>

                <div className="mt-3 divide-y" style={{ borderColor: border }}>
                  {filtered.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between py-2.5 text-xs"
                      style={{ borderColor: border }}
                    >
                      <div>
                        <p className="font-medium">{row.name}</p>
                        <p className="text-[11px]" style={{ color: muted }}>
                          {row.id} · {row.meta}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className="border px-2 py-0.5 text-[11px]"
                          style={{ borderColor: border, borderRadius: radius }}
                        >
                          {row.status}
                        </span>
                        <span className="font-medium tabular-nums">{row.metric}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="border p-4"
                style={{
                  backgroundColor: surface,
                  borderColor: border,
                  borderRadius: radius,
                }}
              >
                <h4 className="text-sm font-semibold">{spec.secondary_panel_title}</h4>
                <div className="mt-3 space-y-3">
                  {spec.secondary_items.map((item) => (
                    <div
                      key={item.title}
                      className="border-b pb-2.5 last:border-b-0"
                      style={{ borderColor: border }}
                    >
                      <p className="flex items-center gap-1.5 text-xs font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed" style={{ color: muted }}>
                        {item.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
