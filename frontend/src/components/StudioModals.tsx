"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Cpu, X } from "lucide-react";
import type { BuildConnection } from "@/lib/api";

interface StudioModalsProps {
  connection: BuildConnection | null;
  onConnect: (connection: BuildConnection | null) => void;
  totalTokensUsed: number;
}

export function WorkforceModal({connection, onConnect, totalTokensUsed}: StudioModalsProps) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<BuildConnection["provider"]>("groq");
  const [key, setKey] = useState("");

  function finish(next: BuildConnection | null) {
    onConnect(next);
    setKey("");
    setOpen(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={value => { setKey(""); setOpen(value); }}>
      <Dialog.Trigger asChild>
        <button type="button" aria-label="Studio settings" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-indigo-100 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:border-indigo-400">
          <Cpu className="size-4 text-indigo-700" /> <span className="hidden sm:inline">{connection ? "Model connected" : "Studio settings"}</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-white p-6 shadow-xl">
          <div className="flex items-center justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold">Studio settings</Dialog.Title>
            <Dialog.Close aria-label="Close" className="rounded-md p-1"><X className="size-4" /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-slate-600">
            A model can generate custom workflows from your brief and update them from instructions. The built-in compiler can create inventory, booking, and client workspaces.
          </Dialog.Description>
          <p className="my-4 rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-950">
            {connection ? `${connection.provider === "groq" ? "Groq" : "Gemini"} connected for this tab` : "Using built-in generation"} · {totalTokensUsed.toLocaleString()} model tokens recorded
          </p>
          <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (key.trim()) finish({provider, key: key.trim()}); }}>
            <label className="block text-sm font-medium">Provider
              <select value={provider} onChange={event => setProvider(event.target.value as BuildConnection["provider"])}
                className="mt-1 block w-full rounded-lg border px-3 py-2">
                <option value="groq">Groq · GPT-OSS 120B</option>
                <option value="gemini">Gemini · Flash-Lite</option>
              </select>
            </label>
            <label className="block text-sm font-medium">API key
              <input value={key} onChange={event => setKey(event.target.value)} type="password" maxLength={256} autoComplete="off"
                className="mt-1 block w-full rounded-lg border px-3 py-2" />
            </label>
            <p className="text-xs leading-relaxed text-slate-600">The key stays in this tab and is sent through Orchestra to the selected provider for generation. Refreshing clears the key. Your provider may meter requests.</p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={!key.trim()} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Use for this tab</button>
              {connection && <button type="button" onClick={() => finish(null)} className="rounded-lg border px-3 py-2 text-sm">Disconnect</button>}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
