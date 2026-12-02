// Mini-moteur Markdown sans HTML brut : le rendu passe par React, rien n'est injecté dans le DOM.
export type Inline =
  | { type: "text"; value: string }
  | { type: "strong" | "em" | "code"; value: string }
  | { type: "link"; value: string; href: string };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3; inline: Inline[] }
  | { type: "paragraph"; inline: Inline[] }
  | { type: "quote"; inline: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "code"; value: string };

const INLINE = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function isSafeHref(href: string) {
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:";
  } catch {
    return false;
  }
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push({ type: "text", value: text.slice(last, match.index) });
    if (match[1] !== undefined) out.push({ type: "strong", value: match[1] });
    else if (match[2] !== undefined) out.push({ type: "em", value: match[2] });
    else if (match[3] !== undefined) out.push({ type: "code", value: match[3] });
    else if (isSafeHref(match[5])) out.push({ type: "link", value: match[4], href: match[5] });
    else out.push({ type: "text", value: match[4] });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: Inline[][] } | null = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", inline: parseInline(paragraph.join(" ")) });
    if (list) blocks.push({ type: "list", ...list });
    paragraph = [];
    list = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trimStart().startsWith("```")) {
      flush();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trimStart().startsWith("```")) code.push(lines[index++]);
      blocks.push({ type: "code", value: code.join("\n") });
      continue;
    }
    const heading = /^(#{1,3})\s+(.*\S)\s*$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*\S)\s*$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*\S)\s*$/.exec(line);
    const quote = /^>\s?(.*\S)\s*$/.exec(line);
    if (!line.trim()) flush();
    else if (heading) { flush(); blocks.push({ type: "heading", level: heading[1].length as 1 | 2 | 3, inline: parseInline(heading[2]) }); }
    else if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (paragraph.length || (list && list.ordered !== ordered)) flush();
      list ??= { ordered, items: [] };
      list.items.push(parseInline((bullet ?? numbered)![1]));
    } else if (quote) { flush(); blocks.push({ type: "quote", inline: parseInline(quote[1]) }); }
    else { if (list) flush(); paragraph.push(line.trim()); }
  }
  flush();
  return blocks;
}
