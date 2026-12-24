import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { cn } from "~/lib/utils";

type TocItem = {
  id: string;
  text: string;
  /** 0 for the article's top heading level, then 1, 2. */
  level: number;
};

const TICK_WIDTHS = ["w-4", "w-2.5", "w-1.5"];
const LINK_INDENTS = ["pl-3", "pl-6", "pl-9"];

function slugifyHeading(text: string, index: number) {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[\s/]+/g, "-")
    .replace(/[^\p{Letter}\p{Number}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || `section-${index + 1}`;
}

function uniqueSlug(base: string, seen: Map<string, number>) {
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function collectHeadings(selector: string): TocItem[] {
  const article = document.querySelector<HTMLElement>(selector);
  if (!article) return [];

  const seen = new Map<string, number>();
  const headings = Array.from(
    article.querySelectorAll<HTMLHeadingElement>("h2, h3, h4"),
  ).filter((heading) => heading.textContent?.trim());
  const depths = headings.map((heading) => Number(heading.tagName.slice(1)));
  const topDepth = Math.min(...depths);

  return headings.map((heading, index) => {
    const text = heading.textContent?.trim() ?? "";
    heading.id ||= uniqueSlug(slugifyHeading(text, index), seen);
    return { id: heading.id, text, level: depths[index] - topDepth };
  });
}

function OutlineLinks({
  items,
  activeId,
  onSelect,
}: {
  items: TocItem[];
  activeId?: string;
  onSelect: (event: MouseEvent, id: string) => void;
}) {
  return items.map((item) => {
    const isActive = item.id === activeId;
    return (
      <li key={item.id}>
        <a
          href={`#${item.id}`}
          aria-current={isActive ? "location" : undefined}
          onClick={(event) => onSelect(event, item.id)}
          className={cn(
            "hover:bg-foreground/5 block rounded-md py-1.5 pr-3 leading-5 transition-colors",
            LINK_INDENTS[item.level],
            isActive
              ? "text-link font-medium"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item.text}
        </a>
      </li>
    );
  });
}

/**
 * Outline fixed at the top right of the article. Where the margin has room
 * (70rem and up) the full list is always shown; on narrower screens it is a
 * column of ticks that unfolds on hover, tap or keyboard.
 */
export function TableOfContents({
  className,
  contentSelector = "[data-mdx-content]",
}: {
  className?: string;
  contentSelector?: string;
}) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLUListElement>(null);
  const pinnedRef = useRef<HTMLUListElement>(null);
  const closeTimer = useRef<number>(undefined);

  useEffect(() => {
    const nextItems = collectHeadings(contentSelector);
    setItems(nextItems);
    setActiveId(nextItems[0]?.id);
    if (nextItems.length === 0) return;

    const updateActiveHeading = () => {
      const headings = nextItems
        .map((item) => document.getElementById(item.id))
        .filter((heading): heading is HTMLElement => Boolean(heading));
      if (headings.length === 0) return;

      const isBottom =
        Math.abs(
          window.scrollY + window.innerHeight - document.body.offsetHeight,
        ) < 2;
      const anchorOffset = 112;
      const current = isBottom
        ? headings[headings.length - 1]
        : (headings
            .filter(
              (heading) =>
                heading.getBoundingClientRect().top - anchorOffset <= 0,
            )
            .at(-1) ?? headings[0]);
      setActiveId(current.id);
    };

    let frame = 0;
    const scheduleUpdate = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(updateActiveHeading);
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [contentSelector]);

  useEffect(() => {
    if (!isOpen) return;

    // Long outlines scroll on their own; start at the current section.
    const panel = panelRef.current;
    const active = panel?.querySelector<HTMLElement>("[aria-current]");
    if (panel && active) {
      panel.scrollTop =
        active.offsetTop - (panel.clientHeight - active.offsetHeight) / 2;
    }

    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panelRef.current?.contains(document.activeElement)) {
        buttonRef.current?.focus();
      }
      setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    // Keep the current section in view when the pinned list is taller than the screen.
    const list = pinnedRef.current;
    const active = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !active) return;
    const top = active.offsetTop;
    const bottom = top + active.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - active.offsetHeight) / 2;
    }
  }, [activeId]);

  if (items.length < 2) return null;

  function goTo(event: MouseEvent, id: string) {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    window.history.replaceState(window.history.state, "", `#${id}`);
    // A mouse is still over the list and may pick another section.
    if (!window.matchMedia("(hover: hover)").matches) setIsOpen(false);
  }

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      className={className}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        setIsOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        closeTimer.current = window.setTimeout(() => setIsOpen(false), 160);
      }}
      onBlur={(event) => {
        // Tabbing past the last section closes the list.
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setIsOpen(false);
        }
      }}
    >
      <ul
        ref={pinnedRef}
        className="relative hidden max-h-[calc(100vh-8rem)] w-[min(15rem,calc(50vw-22.75rem))] overflow-y-auto overscroll-contain text-sm min-[70rem]:block"
      >
        <OutlineLinks items={items} activeId={activeId} onSelect={goTo} />
      </ul>

      <button
        ref={buttonRef}
        type="button"
        aria-label="On this page"
        aria-expanded={isOpen}
        // Only the keyboard toggles; a mouse press lands while hover has opened it.
        onClick={(event) =>
          setIsOpen((open) => (event.detail === 0 ? !open : true))
        }
        className={cn(
          "flex max-h-[60vh] flex-col items-end rounded-md px-3 py-2 transition-opacity duration-150 min-[70rem]:hidden",
          isOpen && "opacity-0",
        )}
      >
        {items.map((item) => (
          <span
            key={item.id}
            className="flex h-3 min-h-0 shrink items-center"
            aria-hidden
          >
            <span
              className={cn(
                "h-0.5 rounded-full transition-colors duration-200",
                TICK_WIDTHS[item.level],
                item.id === activeId ? "bg-link" : "bg-foreground/20",
              )}
            />
          </span>
        ))}
      </button>

      <ul
        ref={panelRef}
        className={cn(
          "bg-popover absolute top-0 right-0 max-h-[70vh] w-64 origin-top-right overflow-y-auto overscroll-contain border-border rounded-xl border p-2 text-sm shadow-[0_8px_30px_rgb(0_0_0/0.08)] transition-[opacity,scale,visibility] duration-150 ease-out motion-reduce:transition-none min-[70rem]:hidden",
          isOpen ? "visible scale-100 opacity-100" : "invisible scale-[0.97] opacity-0",
        )}
      >
        <OutlineLinks items={items} activeId={activeId} onSelect={goTo} />
      </ul>
    </nav>
  );
}
