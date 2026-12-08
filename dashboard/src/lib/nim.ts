export interface NimCompletion {
  choices?: { message?: { content?: string; reasoning_content?: string } }[];
}

export function extractContent(data: NimCompletion): string {
  const raw =
    data.choices?.[0]?.message?.content?.trim() ||
    data.choices?.[0]?.message?.reasoning_content?.trim() ||
    "";
  let text = raw
    .replace(/```(?:json|md|markdown)?\n?/g, "")
    .replace(/```/g, "")
    .replace(/<[?]{2}[\s\S]*?[\?]{2}>/g, "") // ?>…<? wrapper leakage from thinking models
    .replace(/<think>[\s\S]*?<\s*\/\s*think\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  // ponytail: some models leak reasoning before a stray/malformed closing think tag
  // (e.g. "</think>reasoning< / think >answer"); drop everything up to the last tag.
  const stray = [...text.matchAll(/<[\s/]*think[\s/]*>/gi)];
  if (stray.length > 0) {
    const last = stray[stray.length - 1];
    text = text.slice((last.index ?? 0) + last[0].length);
  }
  return text.trim();
}
