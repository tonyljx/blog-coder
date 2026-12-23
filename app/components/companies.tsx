import { Row, Section } from "./row";
import {
  ClaudeAiIcon,
  JavaIcon,
  MarkdownIcon,
  OpenAiIcon,
  TypeScriptIcon,
  VSCodeIcon,
} from "./icons/tech-stack";

export const Companies = () => {
  const tools = [
    {
      title: "Claude Code",
      description: "用来做代码理解、重构和长链路实现。",
      icon: ClaudeAiIcon,
      iconClassName: "size-4.5",
    },
    {
      title: "Codex",
      description: "日常用来快速实现想法、部署和检查工程细节。",
      icon: OpenAiIcon,
      iconClassName: "size-4.5",
    },
    {
      title: "VS Code",
      description: "稳定的主力编辑器，适合长时间写代码和调试。",
      icon: VSCodeIcon,
      iconClassName: "size-4.5",
    },
  ];

  const stacks = [
    {
      title: "JS / TS",
      description: "主要用来写前端、脚本、Worker 和一些全栈小项目。",
      icon: TypeScriptIcon,
      iconClassName: "size-4.5",
    },
    {
      title: "Java",
      description: "后端工程里的稳定底座，适合做服务、业务系统和长期维护。",
      icon: JavaIcon,
      iconClassName: "h-5 w-4.5",
    },
    {
      title: "Markdown",
      description: "用来和 AI 表达需求 / 沉淀对话。",
      icon: MarkdownIcon,
      iconClassName: "h-3 w-5",
    },
  ];

  const groups = [
    { title: "Tools", items: tools },
    { title: "Tech stack", items: stacks },
  ];

  return groups.map((group) => (
    <Section key={group.title} title={group.title}>
      <ul className="flex flex-col gap-4">
        {group.items.map((item) => {
          const Icon = item.icon;

          return (
            <Row
              key={item.title}
              label={
                <span className="flex items-center gap-2 text-[0.9375rem] font-medium whitespace-nowrap">
                  <span className="flex w-5 shrink-0 justify-center">
                    <Icon aria-hidden="true" className={item.iconClassName} />
                  </span>
                  {item.title}
                </span>
              }
            >
              <p className="text-muted-foreground">{item.description}</p>
            </Row>
          );
        })}
      </ul>
    </Section>
  ));
};
