// Spreads a post's pictures through its text. Input must be sanitize-html
// output (well formed). Image 0 leads the post and is not placed here.

export type Segment =
  | { type: "html"; html: string }
  | { type: "images"; indexes: number[] };

type Block = { html: string; list?: "ul" | "ol"; open?: string };

const VOID = /^<(br|img|hr)\b/i;

/** Top-level paragraphs, list items and loose text, in reading order. */
function toBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  let buffer = "";
  let depth = 0;
  let list: { tag: "ul" | "ol"; open: string } | null = null;
  let breaks = 0;

  function flush() {
    const hasText = buffer.replace(/<[^>]*>|&nbsp;|\s/g, "") !== "";
    if (hasText) {
      blocks.push({ html: buffer, list: list?.tag, open: list?.open });
    }
    buffer = "";
  }

  for (const token of html.match(/<[^>]+>|[^<]+/g) ?? []) {
    const tag = token.match(/^<\/?([a-z0-9]+)/i)?.[1].toLowerCase();

    // A blank line (two <br>) in loose text ends a block.
    if (depth === 0 && tag === "br") {
      breaks += 1;
      if (breaks >= 2) flush();
      else buffer += token;
      continue;
    }
    if (token.trim()) breaks = 0;

    if (!tag || VOID.test(token)) {
      buffer += token;
      continue;
    }

    const closing = token.startsWith("</");

    if (depth === 0 && !closing && (tag === "ul" || tag === "ol")) {
      flush();
      list = { tag, open: token };
      depth = 1;
      continue;
    }
    if (list && closing && depth === 1 && tag === list.tag) {
      flush();
      list = null;
      depth = 0;
      continue;
    }

    const isBlock = tag === "p" || tag === "blockquote";
    if (depth === 0 && !closing && isBlock) flush();

    buffer += token;
    depth += closing ? -1 : 1;

    // Each finished paragraph, or list item, is its own block.
    if (closing && ((depth === 0 && isBlock) || (list && depth === 1 && tag === "li"))) {
      flush();
    }
  }
  flush();
  return blocks;
}

/** Puts neighbouring list items back into one list. */
function toHtml(blocks: Block[], numberBefore: Map<Block, number>): string {
  let out = "";
  let open: "ul" | "ol" | undefined;
  for (const block of blocks) {
    if (block.list !== open) {
      if (open) out += `</${open}>`;
      if (block.list === "ul") out += "<ul>";
      if (block.list === "ol") out += `<ol start="${numberBefore.get(block)}">`;
      open = block.list;
    }
    out += block.html;
  }
  if (open) out += `</${open}>`;
  return out;
}

export function layoutPost(html: string, imageCount: number): Segment[] {
  const blocks = toBlocks(html);
  const extra = Math.max(0, imageCount - 1);

  const numberBefore = new Map<Block, number>();
  let number = 0;
  for (const block of blocks) {
    if (block.list === "ol") numberBefore.set(block, ++number);
    else if (!block.list) number = 0;
  }

  // How far through the text each block ends, from 0 to 1.
  const lengths = blocks.map((b) => b.html.replace(/<[^>]*>/g, "").length || 1);
  const total = lengths.reduce((a, b) => a + b, 0);
  const ends = lengths.map((_, i) =>
    lengths.slice(0, i + 1).reduce((a, b) => a + b, 0) / total,
  );

  // Give each picture the break nearest its even share of the page.
  const after = new Map<number, number[]>();
  let from = 0;
  for (let i = 0; i < extra && blocks.length > 0; i++) {
    const target = (i + 1) / (extra + 1);
    let best = from;
    for (let k = from + 1; k < blocks.length; k++) {
      if (Math.abs(ends[k] - target) < Math.abs(ends[best] - target)) best = k;
    }
    after.set(best, [...(after.get(best) ?? []), i + 1]);
    // The next picture takes a later break while there are enough to go round.
    from = Math.min(best + 1, blocks.length - 1);
  }

  const segments: Segment[] = [];
  let pending: Block[] = [];
  blocks.forEach((block, i) => {
    pending.push(block);
    const indexes = after.get(i);
    if (!indexes) return;
    segments.push({ type: "html", html: toHtml(pending, numberBefore) });
    segments.push({ type: "images", indexes });
    pending = [];
  });
  if (pending.length) {
    segments.push({ type: "html", html: toHtml(pending, numberBefore) });
  }
  if (blocks.length === 0 && extra > 0) {
    segments.push({
      type: "images",
      indexes: Array.from({ length: extra }, (_, i) => i + 1),
    });
  }
  return segments;
}
