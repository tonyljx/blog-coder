import { z } from "zod";

export const HOME_ICONS = [
  "claude",
  "openai",
  "vscode",
  "cursor",
  "typescript",
  "java",
  "markdown",
] as const;

export type HomeIcon = (typeof HOME_ICONS)[number];

function isAllowedLink(value: string) {
  if (!value) return true;
  if (/^\/(?![/\\])/.test(value)) return true;
  try {
    return ["http:", "https:", "mailto:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const itemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(80, "Name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or fewer."),
  href: z
    .string()
    .trim()
    .max(500, "Link must be 500 characters or fewer.")
    .refine(
      isAllowedLink,
      "Use a full address such as https://example.com, or a path such as /blog.",
    ),
  icon: z.union([z.enum(HOME_ICONS), z.literal("")]),
  note: z.string().trim().max(80, "Note must be 80 characters or fewer."),
});

const sectionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Section title is required.")
    .max(80, "Section title must be 80 characters or fewer."),
  items: z.array(itemSchema).max(30, "Use no more than 30 rows in a section."),
});

export const homeContentSchema = z.object({
  headline: z
    .string()
    .trim()
    .min(1, "Headline is required.")
    .max(120, "Headline must be 120 characters or fewer."),
  /** Paragraphs are separated by a blank line. */
  intro: z
    .string()
    .trim()
    .max(2000, "Introduction must be 2,000 characters or fewer."),
  /** For search results and link previews; not shown on the page. */
  description: z
    .string()
    .trim()
    .max(300, "Search description must be 300 characters or fewer."),
  sections: z.array(sectionSchema).max(12, "Use no more than 12 sections."),
});

export type HomeContent = z.infer<typeof homeContentSchema>;
export type HomeSection = HomeContent["sections"][number];
export type HomeItem = HomeSection["items"][number];

/** Messages keyed by field path, such as `sections.0.items.2.href`. */
export type HomeFieldErrors = Record<string, string>;

export function parseHomeContent(json: string) {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    return {
      errors: { form: "The form data is invalid. Reload this page." },
      value: null,
    } as const;
  }

  const result = homeContentSchema.safeParse(input);
  if (result.success) return { errors: null, value: result.data } as const;

  const errors: HomeFieldErrors = {};
  for (const issue of result.error.issues) {
    errors[issue.path.join(".") || "form"] ??= issue.message;
  }
  return { errors, value: null } as const;
}

/** What the home page shows until it is saved for the first time. */
export const DEFAULT_HOME_CONTENT: HomeContent = {
  headline: "我是一个 Engineer，喜欢自己研究些有趣的玩意。",
  intro: [
    "本职上是一个后端工程师，但很喜欢写前端，也喜欢把工具、产品和一些小想法做成可以真实运行的东西。",
    "这个博客主要用来记录我写代码、折腾工具、学习技术栈，以及偶尔冒出来的产品想法。",
  ].join("\n\n"),
  description:
    "Engineer, backend developer who enjoys writing frontend and building interesting tools.",
  sections: [
    {
      title: "Things I do",
      items: [
        {
          title: "声文记",
          description: "把博客转成带配图的精华逐字稿。",
          href: "https://shengwenji.com/",
          icon: "",
          note: "React, Go",
        },
        {
          title: "RouteCheck",
          description:
            "macOS Claude 专用线路检查与低侵入管控工具，附 DMG 安装包和新机一键配置。",
          href: "/blog/routecheck-claude-network-guard",
          icon: "claude",
          note: "SwiftUI, macOS",
        },
      ],
    },
    {
      title: "Tools",
      items: [
        {
          title: "Claude Code",
          description: "用来做代码理解、重构和长链路实现。",
          href: "",
          icon: "claude",
          note: "",
        },
        {
          title: "Codex",
          description: "日常用来快速实现想法、部署和检查工程细节。",
          href: "",
          icon: "openai",
          note: "",
        },
        {
          title: "VS Code",
          description: "稳定的主力编辑器，适合长时间写代码和调试。",
          href: "",
          icon: "vscode",
          note: "",
        },
      ],
    },
    {
      title: "Tech stack",
      items: [
        {
          title: "JS / TS",
          description: "主要用来写前端、脚本、Worker 和一些全栈小项目。",
          href: "",
          icon: "typescript",
          note: "",
        },
        {
          title: "Java",
          description: "后端工程里的稳定底座，适合做服务、业务系统和长期维护。",
          href: "",
          icon: "java",
          note: "",
        },
        {
          title: "Markdown",
          description: "用来和 AI 表达需求 / 沉淀对话。",
          href: "",
          icon: "markdown",
          note: "",
        },
      ],
    },
    {
      title: "Work with me",
      items: [
        {
          title: "Consultation",
          description: "Get on a paid call with me to discuss your things.",
          href: "https://cal.com/runningpig-pmtfab/chat",
          icon: "",
          note: "",
        },
        {
          title: "Hire me and my team",
          description: "Let's build a world class website for your business.",
          href: "https://x.com/abc30037274",
          icon: "",
          note: "",
        },
      ],
    },
  ],
};
