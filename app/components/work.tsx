import { IconArticle, IconCards } from "@tabler/icons-react";
import { Link } from "react-router";
import { cn } from "~/lib/utils";
import { Box } from "./box";
import { Subheading } from "./subheading";

const Stack = ({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) => (
  <div className={cn("flex items-center gap-1.5", className)}>
    {items.map((item) => (
      <span
        key={item}
        className="text-foreground/60 rounded-sm bg-neutral-100 px-1.5 py-0.5 font-mono text-xs dark:bg-neutral-800"
      >
        {item}
      </span>
    ))}
  </div>
);

export const Work = () => {
  return (
    <div>
      <Subheading>Things I do</Subheading>
      <div className="mt-4 flex flex-col gap-4">
        <Link
          to="/flashcards"
          viewTransition
          className="group flex flex-col gap-1.5"
        >
          <div className="flex flex-col items-start gap-1 md:flex-row md:items-center md:gap-2">
            <Box className="mr-4">
              <IconCards
                className="size-4 text-white drop-shadow-xl drop-shadow-black/40"
                stroke={2}
              />
            </Box>
            <p className="text-foreground font-medium">Flashcards</p>
            <div className="hidden size-1 rounded-full bg-neutral-200 md:block dark:bg-neutral-700" />
            <p className="text-foreground/70">
              借助 Anki 风格的卡片帮我把读过的内容真正记住。
            </p>
          </div>
          <Stack className="md:pl-12" items={["React"]} />
        </Link>

        <a
          href="https://shengwenji.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col gap-1.5"
        >
          <div className="flex flex-col items-start gap-1 md:flex-row md:items-center md:gap-2">
            <Box className="mr-4">
              <IconArticle
                className="size-4 text-white drop-shadow-xl drop-shadow-black/40"
                stroke={2}
              />
            </Box>
            <p className="text-foreground font-medium">声文记</p>
            <div className="hidden size-1 rounded-full bg-neutral-200 md:block dark:bg-neutral-700" />
            <p className="text-foreground/70">把博客转成带配图的精华逐字稿。</p>
          </div>
          <Stack className="md:pl-12" items={["React", "Go"]} />
        </a>
      </div>
    </div>
  );
};
