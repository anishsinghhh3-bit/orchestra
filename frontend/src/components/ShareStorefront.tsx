"use client";

import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, Link2, X } from "lucide-react";
import { encodeDemo } from "@/lib/storefront-demo";

export function ShareStorefront({title, catalog, version, theme}: {title: string; catalog: string; version: number; theme?: Record<string, string>}) {
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function prepare(open: boolean) {
    if (!open) return;
    setStatus("");
    try {
      setLink(window.location.origin + "/demo#" + encodeDemo(title, catalog, version, theme));
    } catch {
      setLink("");
      setStatus("This catalog could not be shared. You can still download the source.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Demo link copied.");
    } catch {
      input.current?.select();
      setStatus("The link is selected. Copy it with your browser or keyboard.");
    }
  }

  return (
    <Dialog.Root onOpenChange={prepare}>
      <Dialog.Trigger asChild>
        <button type="button" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 text-sm font-semibold text-indigo-800 hover:bg-indigo-50">
          <Link2 className="size-4" /> Share demo
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-semibold">Share {title}</Dialog.Title>
            <Dialog.Close className="rounded-md p-1" aria-label="Close share dialog"><X className="size-5" /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-slate-600">
            Anyone with the link can try the storefront from version {version}. The link keeps this copy of the products and prices. Checkout is for demos.
          </Dialog.Description>
          {link && (
            <div className="mt-5 space-y-3">
              <input ref={input} aria-label="Demo link" value={link} readOnly onFocus={event => event.target.select()}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copy} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Copy demo link</button>
                <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium">
                  Open demo <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          )}
          {status && <p role="status" className="mt-3 text-sm text-slate-700">{status}</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
