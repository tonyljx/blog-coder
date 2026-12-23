import { useMemo, useState } from "react";
import { IconHash, IconX } from "@tabler/icons-react";
import {
  MAX_TAGS_PER_ITEM,
  normalizeTagKey,
  parseContentTags,
} from "~/lib/content/content-tags";
import type { ContentTag, ContentTagSummary } from "~/lib/content/content-types";
import { cn } from "~/lib/utils";

/** Tag input shared by both editors. Submits one hidden `tags` value per tag. */
export function TagField({
  availableTags,
  boxClassName,
  error,
  onChange,
  tags,
}: {
  availableTags: ContentTagSummary[];
  boxClassName?: string;
  error?: string;
  onChange: (tags: ContentTag[]) => void;
  tags: ContentTag[];
}) {
  const [draft, setDraft] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const suggestions = useMemo(() => {
    if (!isFocused) return [];
    const query = normalizeTagKey(draft);
    return availableTags
      .filter(
        (tag) =>
          !tags.some((selectedTag) => selectedTag.key === tag.key) &&
          (!query ||
            tag.key.includes(query) ||
            tag.label.toLocaleLowerCase("en-US").includes(query)),
      )
      .slice(0, 6);
  }, [availableTags, isFocused, draft, tags]);
  const parsedDraft = useMemo(() => parseContentTags([draft])[0], [draft]);
  const pendingTag =
    parsedDraft && !tags.some((tag) => tag.key === parsedDraft.key)
      ? parsedDraft
      : undefined;

  function addTag(value: string) {
    const tag = parseContentTags([value])[0];
    setDraft("");
    if (
      !tag ||
      tags.length >= MAX_TAGS_PER_ITEM ||
      tags.some((selectedTag) => selectedTag.key === tag.key)
    ) {
      return;
    }
    onChange([...tags, tag]);
  }

  function removeTag(key: string) {
    onChange(tags.filter((tag) => tag.key !== key));
  }

  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-4">
        <label
          htmlFor="content-tags"
          className="text-foreground/60 inline-flex items-center gap-1 font-mono text-xs tracking-wide uppercase"
        >
          <IconHash aria-hidden className="size-3.5" stroke={1.8} />
          Related tags
        </label>
        <span className="text-foreground/30 font-mono text-[11px] tabular-nums">
          {tags.length}/{MAX_TAGS_PER_ITEM}
        </span>
      </div>
      <div
        className={cn(
          "bg-background focus-within:ring-foreground/15 flex min-h-11 flex-wrap items-center gap-2 px-2.5 py-2 outline-none transition focus-within:ring-2",
          boxClassName,
        )}
      >
        {tags.map((tag) => (
          <span
            key={tag.key}
            className="bg-foreground/5 text-foreground/65 inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-2.5 text-xs"
          >
            #{tag.label}
            <input type="hidden" name="tags" value={tag.label} />
            <button
              type="button"
              onClick={() => removeTag(tag.key)}
              aria-label={`Remove tag ${tag.label}`}
              className="text-foreground/35 hover:bg-foreground/10 hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-5 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2"
            >
              <IconX aria-hidden className="size-3" stroke={1.8} />
            </button>
          </span>
        ))}
        <input
          id="content-tags"
          value={draft}
          onBlur={() => setIsFocused(false)}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onFocus={() => setIsFocused(true)}
          onKeyDown={(event) => {
            // Enter also confirms an IME candidate; don't treat that as "add".
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              if (draft.trim()) addTag(draft);
            } else if (event.key === "Backspace" && !draft && tags.length) {
              removeTag(tags[tags.length - 1].key);
            }
          }}
          disabled={tags.length >= MAX_TAGS_PER_ITEM}
          placeholder={tags.length ? "Add another…" : "Type #topic, then press Enter"}
          className="placeholder:text-foreground/30 min-w-44 flex-1 bg-transparent px-1 py-0.5 text-sm outline-none disabled:cursor-not-allowed"
        />
        {pendingTag ? (
          <input type="hidden" name="tags" value={pendingTag.label} />
        ) : null}
      </div>
      {error ? <p className="text-destructive mt-1 text-xs">{error}</p> : null}
      <p className="text-foreground/35 mt-2 text-xs">
        Kept separate from Markdown. Press Enter or comma to add a topic.
      </p>

      {isFocused && (suggestions.length || pendingTag) ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-live="polite">
          {pendingTag ? (
            <span className="text-foreground/40 text-xs">
              Enter to add #{pendingTag.label}
            </span>
          ) : null}
          {suggestions.map((tag) => (
            <button
              key={tag.key}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => addTag(tag.label)}
              className="border-border text-foreground/60 hover:border-foreground/30 hover:text-foreground focus-visible:ring-foreground/20 rounded-full border px-2.5 py-1 text-xs outline-none transition-colors focus-visible:ring-2"
            >
              #{tag.label} · {tag.count}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
