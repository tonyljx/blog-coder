import { afterEach, describe, expect, it, vi } from "vitest";
import { noteFileName, shareBatches } from "../app/lib/note/note-options";
import { getNoteTexts, markdownToPlainText } from "../app/lib/note/note-text";
import { loader as imageLoader } from "../app/routes/admin-image";

describe("note text", () => {
  it("turns Markdown into text that reads well without formatting", () => {
    const markdown = [
      "## 感受",
      "",
      "用 `cf` 和 **AI** 做[网站](https://example.com)",
      "",
      "- 上站",
      "- 维护",
      "\t- 客服",
      "",
      "3. 三",
      "4. 四",
      "",
      "> 引用",
      "",
      "![封面](https://example.com/a.png)",
      "",
      "```mermaid",
      "graph TD; A-->B",
      "```",
      "",
      "| 名称 | 用途 |",
      "| --- | --- |",
      "| Orca | 客服 |",
    ].join("\n");

    expect(markdownToPlainText(markdown)).toBe(
      [
        "感受",
        "用 cf 和 AI 做网站",
        "· 上站\n· 维护\n  · 客服",
        "3. 三\n4. 四",
        "引用",
        "名称 | 用途\nOrca | 客服",
      ].join("\n\n"),
    );
  });

  it("adds hashtags without spaces and leaves out empty fields", () => {
    const tags = [{ key: "ai 工具", label: "AI 工具" }];

    expect(
      getNoteTexts({ bodyMarkdown: "正文", summary: "摘要", tags, title: "标题" })
        .map(({ id, value }) => [id, value]),
    ).toEqual([
      ["title", "标题"],
      ["caption", "摘要\n\n#AI工具"],
      ["body", "正文\n\n#AI工具"],
    ]);
    expect(
      getNoteTexts({ bodyMarkdown: "想法", summary: "", tags: [], title: "" })
        .map(({ id, value }) => [id, value]),
    ).toEqual([["body", "想法"]]);
  });
});

describe("note pictures", () => {
  it("names files so they sort in reading order", () => {
    expect(noteFileName("year", 0, 9)).toBe("year-01.png");
    expect(noteFileName("year", 11, 120)).toBe("year-012.png");
  });

  it("splits pictures into batches the share sheet accepts", () => {
    const batches = shareBatches(Array.from({ length: 12 }, (_, index) => index));

    expect(batches.map(({ first, items }) => [first, items.length])).toEqual([
      [1, 10],
      [11, 2],
    ]);
  });
});

describe("admin image proxy", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function load(source: string, env: Record<string, string>) {
    const request = new Request(
      `http://localhost:5173/admin/image?src=${encodeURIComponent(source)}`,
    );
    try {
      return await imageLoader({
        context: { cloudflare: { env } },
        params: {},
        request,
      } as unknown as Parameters<typeof imageLoader>[0]);
    } catch (error) {
      if (error instanceof Response) return error;
      throw error;
    }
  }
  const admin = { ADMIN_DEV_BYPASS: "true" };

  it("serves an image with headers that stop an SVG from running scripts", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response("png", { headers: { "Content-Type": "image/png" } }),
    );
    const response = await load("https://img.example.com/a.png", admin);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Content-Security-Policy")).toContain("sandbox");
  });

  it("refuses visitors, other protocols and files that are not images", async () => {
    const fetchSpy = vi.fn(async () =>
      new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    expect((await load("https://img.example.com/a.png", {})).status).not.toBe(200);
    expect((await load("http://img.example.com/a.png", admin)).status).toBe(400);
    expect((await load("not a url", admin)).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await load("https://example.com/", admin)).status).toBe(415);
  });
});
