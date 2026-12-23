import { describe, expect, it } from "vitest";
import {
  createInspirationSlug,
  normalizeSlug,
  parseContentWrite,
} from "../app/lib/content/content-validation";
import {
  MAX_TAGS_PER_ITEM,
  parseContentTags,
  tagFilterPath,
} from "../app/lib/content/content-tags";
import { formatAdminDate } from "../app/lib/format-admin-date";

describe("content validation", () => {
  it("formats admin timestamps deterministically in Asia/Shanghai", () => {
    expect(formatAdminDate("2026-08-03T06:59:10.000Z")).toBe(
      "2026-08-03 14:59",
    );
  });

  it("normalizes English and Chinese slugs without losing letters", () => {
    expect(normalizeSlug("  Redis 对象 / Notes  ")).toBe("redis-对象-notes");
  });

  it("generates internal Inspiration slugs without a title", () => {
    expect(
      createInspirationSlug(new Date("2026-08-03T08:15:30.000Z"), "A1B2C3"),
    ).toBe("inspiration-20260803081530-a1b2c3");
  });

  it("allows an empty draft body", () => {
    const result = parseContentWrite(
      {
        bodyMarkdown: "",
        slug: "new-draft",
        summary: "",
        title: "New draft",
        tags: [],
        type: "blog",
      },
      "draft",
    );

    expect(result.errors).toBeNull();
    expect(result.value?.status).toBe("draft");
  });

  it("requires a summary and body before publishing a Blog", () => {
    const result = parseContentWrite(
      {
        bodyMarkdown: "  ",
        slug: "publish-me",
        summary: "",
        title: "Publish me",
        tags: [],
        type: "blog",
      },
      "published",
    );

    expect(result.value).toBeNull();
    expect(result.errors).toMatchObject({
      bodyMarkdown: "Published content cannot be empty.",
      summary: "A Blog summary is required before publishing.",
    });
  });

  it("allows Inspiration to publish without a summary", () => {
    const result = parseContentWrite(
      {
        bodyMarkdown: "A small thought.",
        slug: "small-thought",
        summary: "",
        title: "",
        tags: [
          { key: "产品设计", label: "产品设计" },
          { key: "ai工具", label: "AI工具" },
        ],
        type: "inspiration",
      },
      "published",
    );

    expect(result.errors).toBeNull();
    expect(result.value?.type).toBe("inspiration");
    expect(result.value?.title).toBe("");
  });

  it("normalizes explicit related tags without reading Markdown", () => {
    expect(parseContentTags(["#产品设计", " AI 工具 ", "#产品设计"])).toEqual([
      { key: "产品设计", label: "产品设计" },
      { key: "ai-工具", label: "AI 工具" },
    ]);
  });

  it("keeps tags on a Blog and rejects too many of them", () => {
    const blog = {
      bodyMarkdown: "Body",
      slug: "tagged",
      summary: "Summary",
      title: "Tagged",
      type: "blog",
    };
    const withTags = parseContentWrite(
      { ...blog, tags: [{ key: "ignored", label: " #Android " }] },
      "published",
    );
    expect(withTags.value?.tags).toEqual([{ key: "android", label: "Android" }]);

    const tooMany = Array.from({ length: MAX_TAGS_PER_ITEM + 1 }, (_, index) => ({
      key: `t${index}`,
      label: `t${index}`,
    }));
    expect(
      parseContentWrite({ ...blog, tags: tooMany }, "draft").errors?.tags,
    ).toContain(String(MAX_TAGS_PER_ITEM));
  });

  it("builds tag filter links that keep the search query", () => {
    expect(tagFilterPath("/blog", {})).toBe("/blog");
    expect(tagFilterPath("/blog", { tag: "后端" })).toBe(
      "/blog?tag=%E5%90%8E%E7%AB%AF",
    );
    expect(tagFilterPath("/inspiration", { query: "a b", tag: "ai" })).toBe(
      "/inspiration?tag=ai&q=a+b",
    );
  });
});
