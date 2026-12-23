import { formatPostDate } from "~/lib/format-post-date";

export function PostDate({ value }: { value: string }) {
  return (
    <time
      dateTime={value}
      className="text-muted-foreground font-mono text-[0.8125rem] leading-6 tabular-nums"
    >
      {formatPostDate(value)}
    </time>
  );
}
