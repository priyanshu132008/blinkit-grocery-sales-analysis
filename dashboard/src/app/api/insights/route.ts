import { NextResponse } from "next/server";

import {
  AuditDoc,
  BlinkitRow,
  Filters,
  computeDashboard,
  filterRows,
  parseBlinkitCsv,
} from "@/lib/blinkit";
import { SYSTEM_PROMPT, buildDatasetContext } from "@/lib/analystContext";
import { extractContent, NimCompletion } from "@/lib/nim";

const NIM_URL_PATH = "/chat/completions";

interface InsightsBody {
  message: string;
  dataset: string; // full cleaned CSV (8,523 rows)
  filters: Filters;
  audit?: AuditDoc;
}

const isFilters = (f: unknown): f is Filters =>
  typeof f === "object" && f !== null &&
  ["otype", "tier", "size", "type", "fat", "year"].every(
    (k) => typeof (f as Record<string, unknown>)[k] === "string",
  );

export async function POST(req: Request): Promise<Response> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "NVIDIA_API_KEY is not configured. Set it in dashboard/.env.local." },
      { status: 503 },
    );
  }

  let body: InsightsBody | null;
  try {
    body = (await req.json()) as InsightsBody;
  } catch {
    body = null;
  }
  if (!body || typeof body.message !== "string" || !body.message.trim()) {
    return NextResponse.json({ error: "message (non-empty string) is required." }, { status: 400 });
  }
  if (typeof body.dataset !== "string" || !isFilters(body.filters)) {
    return NextResponse.json(
      { error: "dataset (CSV string) and filters object are required." },
      { status: 400 },
    );
  }

  // Full dataset feeds the entity matcher; the active slice drives the aggregates.
  const rows: BlinkitRow[] = parseBlinkitCsv(body.dataset);
  const slice = filterRows(rows, body.filters);
  const dashboard = computeDashboard(slice);
  const context = buildDatasetContext(rows, slice, body.filters, dashboard, body.message, body.audit);

  const baseUrl = (process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1").replace(/\/$/, "");
  const model = process.env.NVIDIA_MODEL || "z-ai/glm-5-3-flash";

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}${NIM_URL_PATH}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        top_p: 0.7,
        max_tokens: 1536,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Active slice context (JSON):\n${context}\n\nQuestion: ${body.message.trim()}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(1000 * 60 * 2),
    });
  } catch (e) {
    return NextResponse.json(
      { error: `NVIDIA NIM request failed: ${e instanceof Error ? e.message : "unknown error"}` },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: `NVIDIA NIM error ${upstream.status}: ${(await upstream.text()).slice(0, 300)}` },
      { status: 502 },
    );
  }

  const data = (await upstream.json()) as NimCompletion;
  const content = extractContent(data);
  if (!content) {
    return NextResponse.json({ error: "NVIDIA NIM returned an empty response." }, { status: 502 });
  }
  return NextResponse.json({ content, model });
}
