import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOME_CONTENT,
  parseHomeContent,
  type HomeContent,
} from "../app/lib/home/home-content";

function withItem(change: Partial<HomeContent["sections"][0]["items"][0]>) {
  const [section] = DEFAULT_HOME_CONTENT.sections;
  return JSON.stringify({
    ...DEFAULT_HOME_CONTENT,
    sections: [{ ...section, items: [{ ...section.items[0], ...change }] }],
  });
}

describe("home page content", () => {
  it("accepts the original text unchanged", () => {
    const { value } = parseHomeContent(JSON.stringify(DEFAULT_HOME_CONTENT));
    expect(value).toEqual(DEFAULT_HOME_CONTENT);
  });

  it("points each error at its field", () => {
    const { errors } = parseHomeContent(withItem({ href: "example", title: " " }));
    expect(Object.keys(errors ?? {}).sort()).toEqual([
      "sections.0.items.0.href",
      "sections.0.items.0.title",
    ]);
  });

  it("accepts web, mail, and site links only", () => {
    for (const href of [
      "",
      "https://example.com/a?b=c",
      "mailto:hi@example.com",
      "/blog",
    ]) {
      expect(parseHomeContent(withItem({ href })).errors).toBeNull();
    }
    for (const href of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "data:text/html,x",
      "//evil.example",
      "/\\evil.example",
    ]) {
      expect(parseHomeContent(withItem({ href })).errors).not.toBeNull();
    }
  });

  it("rejects data that is not a home page", () => {
    expect(parseHomeContent("not json").errors).toHaveProperty("form");
    expect(parseHomeContent("[]").errors).not.toBeNull();
  });
});
