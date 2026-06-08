#!/usr/bin/env node
// Interactive scaffolder for a new blog post.
// Usage: npm run cb
import prompts from "prompts";
import { writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";

const BLOG_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "content", "blog");

// "Hello World!" -> "hello-world"
const slugify = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9一-龥]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Local date as YYYY-MM-DD
const today = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

const fileExists = (p) =>
  access(p).then(
    () => true,
    () => false,
  );

async function main() {
  const answers = await prompts(
    [
      {
        type: "text",
        name: "slug",
        message: "Blog 名称 (文件名 / slug)",
        validate: (v) => (slugify(v) ? true : "名称不能为空"),
        format: (v) => slugify(v),
      },
      {
        type: "text",
        name: "title",
        message: "Title",
        format: (v) => v.trim(),
      },
      {
        type: "text",
        name: "summary",
        message: "Summary",
        format: (v) => v.trim(),
      },
    ],
    { onCancel: () => process.exit(0) }, // Ctrl-C / Esc → quiet exit
  );

  const { slug, title, summary } = answers;
  const publishedAt = today();
  const filePath = join(BLOG_DIR, `${slug}.mdx`);

  if (await fileExists(filePath)) {
    console.log(`\n❌ 已存在: content/blog/${slug}.mdx，未覆盖。`);
    process.exitCode = 1;
    return;
  }

  const esc = (s) => s.replace(/"/g, '\\"');
  const content = `---
title: "${esc(title)}"
publishedAt: "${publishedAt}"
summary: "${esc(summary)}"
---

`;

  await writeFile(filePath, content, "utf8");
  console.log(`\n✅ 已创建: content/blog/${slug}.mdx  (publishedAt: ${publishedAt})`);

  // 用 Typora 打开 content/blog 目录，方便编辑（macOS）。
  const opener = spawn("open", ["-a", "Typora", BLOG_DIR], {
    stdio: "ignore",
    detached: true,
  });
  opener.on("error", () =>
    console.log("  ⚠️  未能用 Typora 打开（请确认已安装 Typora）。"),
  );
  opener.unref();
}

main();
