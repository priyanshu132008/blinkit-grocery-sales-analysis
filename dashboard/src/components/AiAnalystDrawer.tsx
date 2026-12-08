"use client";

import { useEffect, useRef, useState } from "react";
import { FileDown, Loader2, MessageCircleQuestion, Send, X } from "lucide-react";

import { AuditDoc, Dashboard, Filters } from "@/lib/blinkit";
import { generateExecutivePdf } from "@/lib/pdf";

type Msg = { role: "user" | "assistant"; content: string };

const PRESETS = [
  "Why do Supermarkets outperform Grocery Stores by ₹55K per store?",
  "Which product categories and fat-content segments drive the highest sales?",
  "Does shelf visibility, weight, or rating actually impact item sales?",
  "Which underperforming outlets and SKUs should management prioritize next?",
];

export function AiAnalystDrawer({
  open,
  onClose,
  csv,
  filters,
  d,
  audit,
}: {
  open: boolean;
  onClose: () => void;
  csv: string;
  filters: Filters;
  d: Dashboard;
  audit: AuditDoc;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, busy]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(true);
    setError(null);
    setInput("");
    const history = [...messages, { role: "user" as const, content: question.trim() }];
    setMessages(history);
    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question.trim(),
          dataset: csv,
          filters,
          audit,
        }),
      });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok || !data.content) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setMessages([...history, { role: "assistant", content: data.content }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI request failed");
      setMessages(history.slice(0, -1));
    } finally {
      setBusy(false);
    }
  };

  const pills: string[] = [
    filters.otype || "All outlet types",
    filters.tier || "All tiers",
    filters.size || "All sizes",
    filters.type || "All categories",
    filters.fat || "All fat segments",
  ];

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-ink/40" onClick={onClose} aria-hidden />}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-xl transition-transform ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
        aria-label="AI Business Analyst"
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <MessageCircleQuestion size={18} className="text-accent" />
          <div className="mr-auto">
            <h2 className="text-sm font-semibold">AI Business Analyst</h2>
            <p className="text-[11px] text-muted">NVIDIA NIM &bull; answers from your active slice only</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-surfaceAlt">
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-2">
          {pills.map((p) => (
            <span key={p} className="rounded-full bg-surfaceAlt px-2 py-0.5 text-[10.5px] text-muted">
              {p}
            </span>
          ))}
          <span className="rounded-full bg-surfaceAlt px-2 py-0.5 text-[10.5px] text-muted">
            {d.kpis.listings.toLocaleString()} listings &bull; {`₹${d.kpis.total.toLocaleString()}`} sales
          </span>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {!messages.length && (
            <div className="rounded-xl border border-line bg-surfaceAlt p-3 text-sm text-muted">
              <p className="font-medium text-ink">Priyanshu&apos;s SapphireIQ copilot is ready.</p>
              <p className="mt-1 text-xs">Pick a preset prompt or ask anything about the active filtered slice.</p>
              <div className="mt-3 space-y-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    onClick={() => ask(p)}
                    className="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-left text-xs hover:border-accent"
                  >
                    &ldquo;{p}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-xl px-3 py-2 text-[13px] leading-relaxed ${
                m.role === "user" ? "ml-6 bg-ink text-yellowSoft" : "mr-2 border border-line bg-surfaceAlt"
              }`}
            >
              <div className="whitespace-pre-wrap">{m.content}</div>
              {m.role === "assistant" && (
                <button
                  onClick={() => generateExecutivePdf(d, filters, audit, messages)}
                  className="mt-2 flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-accent"
                >
                  <FileDown size={12} /> Download PDF Report
                </button>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 px-1 text-xs text-muted">
              <Loader2 size={14} className="animate-spin" /> Analyst is reading the slice&hellip;
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-line bg-surfaceAlt px-3 py-2 text-xs text-ink">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-line p-3">
          <div className="mb-2">
            <button
              onClick={() => generateExecutivePdf(d, filters, audit, messages)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-xs font-medium hover:bg-surfaceAlt"
            >
              <FileDown size={14} /> Generate Full Executive PDF Report
            </button>
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about the active slice&hellip;"
              className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="rounded-lg bg-ink p-2 text-yellowSoft disabled:opacity-40"
              aria-label="Send"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}

