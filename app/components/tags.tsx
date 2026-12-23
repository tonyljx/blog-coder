import type { ReactNode } from "react";
import { Link } from "react-router";
import type { ContentTag, ContentTagSummary } from "~/lib/content/content-types";
import { cn } from "~/lib/utils";

/** One line of topics above a list. The active one is marked like the navbar. */
export function TagFilter({
  activeTag,
  className,
  label,
  tagPath,
  tags,
}: {
  activeTag: string;
  className?: string;
  label: string;
  tagPath: (tag?: string) => string;
  tags: ContentTagSummary[];
}) {
  if (!tags.length) return null;

  return (
    <nav aria-label={label} className={className}>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li>
          <FilterLink isActive={!activeTag} to={tagPath()}>
            All
          </FilterLink>
        </li>
        {tags.map((tag) => (
          <li key={tag.key}>
            <FilterLink isActive={activeTag === tag.key} to={tagPath(tag.key)}>
              {tag.label}
              <span className="text-muted-foreground ml-1.5 font-mono text-xs font-normal tabular-nums">
                {tag.count}
              </span>
            </FilterLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FilterLink({
  children,
  isActive,
  to,
}: {
  children: ReactNode;
  isActive: boolean;
  to: string;
}) {
  return (
    <Link
      to={to}
      preventScrollReset
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "inline-block py-1 transition-colors",
        isActive
          ? "text-foreground font-medium"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

/** The topics attached to a single entry. */
export function TagList({
  className,
  tagPath,
  tags,
}: {
  className?: string;
  tagPath: (tag: string) => string;
  tags: ContentTag[];
}) {
  if (!tags.length) return null;

  return (
    <ul
      aria-label="Tags"
      className={cn(
        "text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-[0.8125rem]",
        className,
      )}
    >
      {tags.map((tag) => (
        <li key={tag.key}>
          <Link
            to={tagPath(tag.key)}
            className="hover:text-foreground inline-block py-0.5 transition-colors"
          >
            #{tag.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
