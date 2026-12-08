import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/insights/route";
import { extractContent } from "@/lib/nim";

const KEY = "test-key";

function request(body: unknown): Request {
  return new Request("http://localhost/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const VALID_BODY = {
  message: "Why do supermarkets win?",
  dataset: "Item Identifier,Sales\nFDU12,100\nFDT07,90\n",
  filters: { otype: "", tier: "", size: "", type: "", fat: "", year: "" },
};

beforeEach(() => {
  process.env.NVIDIA_API_KEY = KEY;
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.NVIDIA_API_KEY;
});

describe("/api/insights validation", () => {
  it("returns 503 when NVIDIA_API_KEY is not configured", async () => {
    delete process.env.NVIDIA_API_KEY;
    const res = await POST(request(VALID_BODY));
    expect(res.status).toBe(503);
  });

  it("returns 400 on missing message, bad JSON, or missing dataset/filters", async () => {
    expect((await POST(request({ filters: VALID_BODY.filters, dataset: "x" }))).status).toBe(400);
    expect((await POST(request({ ...VALID_BODY, message: "  " }))).status).toBe(400);
    expect(
      (await POST(request({ ...VALID_BODY, dataset: "x", filters: { bad: 1 } }))).status,
    ).toBe(400);
    const empty = await POST(new Request("http://x", { method: "POST", body: "not json" }));
    expect(empty.status).toBe(400);
  });
});

describe("/api/insights NIM integration (mocked fetch)", () => {
  it("extracts message content and forwards NIM params", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "Breadth wins. Total ₹5,54,000." } }] }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(request(VALID_BODY));
    const data = (await res.json()) as { content: string; model: string };
    expect(res.status).toBe(200);
    expect(data.content).toContain("Breadth wins");

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    const payload = JSON.parse(String(init.body));
    expect(payload.temperature).toBe(0.2);
    expect(payload.top_p).toBe(0.7);
    expect(payload.max_tokens).toBe(1536);
    expect(payload.stream).toBe(false);
    expect(payload.chat_template_kwargs).toEqual({ enable_thinking: false });
    expect(payload.model).toBe(process.env.NVIDIA_MODEL || "z-ai/glm-5-3-flash");
    expect(payload.messages[0].role).toBe("system");
    expect(payload.messages[1].content).toContain("Active slice context");
    expect(payload.messages[1].content).toContain(VALID_BODY.message);
    // Schema-boundary guidance + grounded matchedRecords context travel with every call.
    expect(payload.messages[0].content).toContain("no daily order dates");
    expect(JSON.parse(payload.messages[1].content
      .slice(payload.messages[1].content.indexOf(":") + 1, payload.messages[1].content.indexOf("\n\nQuestion:"))))
      .toHaveProperty("matchedRecords");
  });

  it("returns 502 when upstream errors or returns empty content", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("boom", { status: 500 })));
    expect((await POST(request(VALID_BODY))).status).toBe(502);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "  " } }] }), { status: 200 })),
    );
    expect((await POST(request(VALID_BODY))).status).toBe(502);
  });

  it("returns 502 when fetch throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    expect((await POST(request(VALID_BODY))).status).toBe(502);
  });

  it("falls back to reasoning_content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { reasoning_content: "fallback text" } }] }), { status: 200 }),
      ),
    );
    const res = await POST(request(VALID_BODY));
    const data = (await res.json()) as { content: string };
    expect(data.content).toBe("fallback text");
  });
});

describe("extractContent", () => {
  it("strips code fences, think wrappers, and comment leakage", () => {
    expect(extractContent({ choices: [{ message: { content: "```json\n{\"a\":1}\n```" } }] })).toBe('{"a":1}');
    expect(
      extractContent({ choices: [{ message: { content: "</think>hidden reasoning< / think >real answer" } }] }),
    ).toBe("real answer");
    expect(extractContent({ choices: [{ message: { content: "<!-- leak --><p>answer</p>" } }] })).toBe(
      "<p>answer</p>",
    );
    expect(extractContent({})).toBe("");
  });
});
