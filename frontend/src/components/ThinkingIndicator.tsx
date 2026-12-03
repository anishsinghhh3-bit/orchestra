"use client";

import React, { useEffect, useState } from "react";
import { Lottie } from "lottie-react";
import { AnimatePresence, motion } from "motion/react";
import thinkingAnimation from "@/lib/thinking-lottie.json";
import { Stage } from "@/lib/types";

const STAGE_MESSAGES: Record<Stage | "iterate", string[]> = {
  research: [
    "Investigating target users and daily pain points...",
    "Auditing competitor strengths, gaps, and expectations...",
    "Separating verified facts from product assumptions...",
  ],
  planning: [
    "Structuring core features and user journeys...",
    "Designing Supabase PostgreSQL tables and RLS rules...",
    "Mapping edge cases and permission boundaries...",
  ],
  design: [
    "Researching visual principles and layout proportions...",
    "Composing three distinct design directions...",
    "Running independent usability and hierarchy reviews...",
  ],
  engineering: [
    "Negotiating shared frontend and backend contracts...",
    "Writing Design Constitution tokens and React views...",
    "Generating Supabase migrations and API route handlers...",
  ],
  qa: [
    "Launching isolated sandbox verification...",
    "Checking Design Constitution rules and responsive grids...",
    "Running bounded correction and security audits...",
  ],
  delivery: [
    "Preparing live application preview and test evidence...",
    "Packaging exportable source code and documentation...",
    "Recording project version snapshot...",
  ],
  iterate: [
    "Analyzing revision against Design Constitution...",
    "Applying targeted code updates in sandbox...",
    "Verifying updated build and version history...",
  ],
};

interface ThinkingIndicatorProps {
  phase: Stage | "iterate";
  compact?: boolean;
}

export function ThinkingIndicator({ phase, compact = false }: ThinkingIndicatorProps) {
  const messages = STAGE_MESSAGES[phase] || STAGE_MESSAGES.research;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [phase, messages.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 border border-[#E5E5E5] bg-[#FAFAFA] text-[#0A0A0A] ${
        compact ? "rounded-full px-3 py-1" : "rounded-full px-3.5 py-1.5"
      }`}
    >
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden"
        style={{ width: compact ? 20 : 24, height: compact ? 20 : 24 }}
        aria-hidden="true"
      >
        <Lottie
          src={thinkingAnimation}
          loop
          autoplay
          style={{ width: compact ? 22 : 26, height: compact ? 26 : 30 }}
        />
      </div>

      <div className="relative flex min-w-[240px] items-center overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.span
            key={`${phase}-${index}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="text-xs font-medium tracking-tight text-[#0A0A0A]"
          >
            {messages[index]}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
