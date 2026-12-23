import { ExternalLink } from "./external-link";
import { Row, Section } from "./row";

const projects = [
  {
    title: "声文记",
    description: "把博客转成带配图的精华逐字稿。",
    href: "https://shengwenji.com/",
    stack: ["React", "Go"],
  },
];

export const Work = () => {
  return (
    <Section title="Things I do">
      <ul className="flex flex-col gap-4">
        {projects.map((project) => (
          <Row
            key={project.href}
            label={
              <ExternalLink href={project.href} className="font-medium">
                {project.title}
              </ExternalLink>
            }
          >
            <p className="text-muted-foreground">
              {project.description}
              <span className="ml-3 font-mono text-[0.8125rem] whitespace-nowrap">
                {project.stack.join(", ")}
              </span>
            </p>
          </Row>
        ))}
      </ul>
    </Section>
  );
};
