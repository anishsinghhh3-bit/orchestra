"use client";

import { LoaderCircle } from "lucide-react";
import { Stage } from "@/lib/types";

const STATUS: Record<Stage | "iterate" | "save" | "products", string> = {
  research: "Preparing your research draft",
  planning: "Drafting the product plan",
  design: "Preparing design options",
  engineering: "Generating files and checking the source",
  qa: "Checking the source",
  delivery: "Packaging your files",
  iterate: "Saving your change request",
  save: "Saving your plan",
  products: "Saving products and updating the export",
};

export function ThinkingIndicator({phase}: {phase: keyof typeof STATUS}) {
  return (
    <p role="status" className="inline-flex max-w-full items-center gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-xs font-medium">
      <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
      {STATUS[phase]}…
    </p>
  );
}
