export type PostSegment = {
  kind: "heading" | "text" | "code" | "diagram";
  /** Visible characters; 0 for a heading, which only marks a position. */
  size: number;
};

function visibleLength(line: string) {
  return line.replace(/\s/g, "").length;
}

/** Reduces a post to what it is made of, in order, for drawing its map. */
export function mapPost(markdown: string): PostSegment[] {
  const segments: PostSegment[] = [];
  let fence: { kind: "code" | "diagram"; marker: string } | undefined;

  function add(kind: "text" | "code" | "diagram", size: number) {
    if (!size) return;
    const last = segments.at(-1);
    if (last?.kind === kind) last.size += size;
    else segments.push({ kind, size });
  }

  for (const line of markdown.split("\n")) {
    const text = line.trim();

    if (fence) {
      const isClosing =
        text.startsWith(fence.marker) && !/[^`~]/.test(text);
      if (isClosing) fence = undefined;
      else add(fence.kind, visibleLength(text));
      continue;
    }

    const opening = /^(`{3,}|~{3,})\s*([^\s`]*)/.exec(text);
    if (opening) {
      fence = {
        kind: opening[2].toLowerCase() === "mermaid" ? "diagram" : "code",
        marker: opening[1],
      };
    } else if (/^#{1,6}\s/.test(text)) {
      segments.push({ kind: "heading", size: 0 });
    } else {
      add("text", visibleLength(text));
    }
  }

  return segments;
}

export function mapSize(segments: PostSegment[]) {
  return segments.reduce((total, segment) => total + segment.size, 0);
}
