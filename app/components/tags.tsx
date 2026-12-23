import type { ReactNode } from "react";
import { Link } from "react-router";
import type { ContentTag, ContentTagSummary } from "~/lib/content/content-types";
import { cn } from "~/lib/utils";

/** The topics above a list, as buttons. The active one is filled. */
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
      <ul className="flex flex-wrap gap-2 text-sm">
        <li>
          <FilterLink isActive={!activeTag} to={tagPath()}>
            All
          </FilterLink>
        </li>
        {tags.map((tag) => (
          <li key={tag.key}>
            <FilterLink isActive={activeTag === tag.key} to={tagPath(tag.key)}>
              {tag.label}
              <span className="ml-1.5 font-mono text-xs tabular-nums opacity-70">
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
        "inline-block rounded-md border px-2.5 py-1 transition-colors",
        isActive
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input hover:border-link hover:bg-link/8 hover:text-link",
      )}
    >
      {children}
    </Link>
  );
}

/** The topics attached to a single entry, each a link to its other entries. */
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
        "flex flex-wrap gap-1.5 text-[0.8125rem] leading-5",
        className,
      )}
    >
      {tags.map((tag) => (
        <li key={tag.key}>
          <Link
            to={tagPath(tag.key)}
            className="bg-link/10 text-link hover:bg-link/20 inline-block rounded-md px-2 py-0.5 transition-colors"
          >
            #{tag.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
