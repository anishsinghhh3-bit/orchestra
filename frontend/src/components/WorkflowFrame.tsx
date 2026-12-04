"use client";

import { useEffect, useRef } from "react";

const MAX_STORAGE_BYTES = 350_000;

export function WorkflowFrame({projectId, title, document, mobile}: {
  projectId: string; title: string; document: string; mobile: boolean;
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const connection = useRef<MessagePort | null>(null);
  const key = "orchestra-workflow-preview:" + projectId;

  useEffect(() => () => connection.current?.close(), [projectId]);

  function connect() {
    const window = iframe.current?.contentWindow;
    if (!window) return;
    connection.current?.close();
    const channel = new MessageChannel();
    connection.current = channel.port1;
    channel.port1.onmessage = ({data}) => {
      if (data?.type !== "save" || typeof data.records !== "string" || data.records.length > MAX_STORAGE_BYTES) return;
      try { localStorage.setItem(key, data.records); } catch { /* The embedded app remains usable. */ }
    };
    let saved = "";
    try { saved = localStorage.getItem(key)?.slice(0, MAX_STORAGE_BYTES) || ""; } catch {}
    window.postMessage({type: "orchestra-workspace-preview", projectId, saved}, "*", [channel.port2]);
  }

  return (
    <iframe ref={iframe} title={title + " application preview"} onLoad={connect}
      sandbox="allow-scripts allow-forms allow-downloads"
      srcDoc={document}
      className={`mx-auto block h-[min(80vh,850px)] min-h-96 w-full rounded-lg border border-slate-200 bg-white ${mobile ? "max-w-[390px]" : ""}`} />
  );
}
