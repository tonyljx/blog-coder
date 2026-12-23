import type { PostSegment } from "~/lib/content/post-map";
import { cn } from "~/lib/utils";

const SEGMENT_STYLES: Record<PostSegment["kind"], string> = {
  heading: "bg-muted-foreground h-2.5 w-0.5 shrink-0",
  text: "bg-map-text h-1 min-w-0.5",
  code: "bg-map-code h-1 min-w-0.5",
  diagram: "bg-map-diagram h-1 min-w-0.5",
};

/**
 * A post drawn as one line, like an editor's minimap laid on its side: text,
 * code and diagrams in reading order, with a tick at every heading.
 */
export function PostMap({
  className,
  scale = 1,
  segments,
}: {
  className?: string;
  /** Share of the available width, 0–1. */
  scale?: number;
  segments: PostSegment[];
}) {
  if (!segments.length) return null;

  return (
    <div aria-hidden className={cn("w-full", className)}>
      <div
        className="flex h-2.5 items-center gap-0.5"
        style={{ width: `${Math.max(scale, 0.04) * 100}%` }}
      >
        {segments.map((segment, index) => (
          <span
            key={index}
            className={cn("rounded-[1px]", SEGMENT_STYLES[segment.kind])}
            style={segment.size ? { flex: `${segment.size} 1 0` } : undefined}
          />
        ))}
      </div>
    </div>
  );
}
