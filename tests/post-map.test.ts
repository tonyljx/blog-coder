import { describe, expect, it } from "vitest";
import { mapPost, mapSize } from "../app/lib/content/post-map";

describe("mapPost", () => {
  it("keeps headings, text, code and diagrams in reading order", () => {
    const segments = mapPost(
      [
        "你好",
        "",
        "再见",
        "## 标题",
        "```ts",
        "const a = 1;",
        "# not a heading",
        "```",
        "```mermaid",
        "graph TD",
        "```",
        "end",
      ].join("\n"),
    );

    expect(segments).toEqual([
      { kind: "text", size: 4 },
      { kind: "heading", size: 0 },
      { kind: "code", size: 21 },
      { kind: "diagram", size: 7 },
      { kind: "text", size: 3 },
    ]);
    expect(mapSize(segments)).toBe(35);
  });

  it("does not close a fence on a shorter or different one", () => {
    expect(mapPost("````md\n```\n~~~\n````\nafter")).toEqual([
      { kind: "code", size: 6 },
      { kind: "text", size: 5 },
    ]);
  });

  it("returns nothing for an empty post", () => {
    expect(mapPost("\n\n")).toEqual([]);
  });
});
