import { IconCheck, IconCopy, IconX } from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "~/lib/utils";

type CopyStatus = "idle" | "copied" | "failed";

const STATUS_LABEL: Record<CopyStatus, string> = {
  idle: "Copy code",
  copied: "Copied",
  failed: "Copy failed",
};

const STATUS_ICON = { idle: IconCopy, copied: IconCheck, failed: IconX };

/** Wraps a code block and puts a copy button in its top right corner. */
export function CopyableCode({
  code,
  children,
}: {
  code: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  async function copy() {
    let next: CopyStatus = "copied";
    try {
      // Without the final newline, pasting into a terminal waits for Enter.
      await navigator.clipboard.writeText(code.replace(/\n+$/, ""));
    } catch {
      next = "failed";
    }
    setStatus(next);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus("idle"), 2000);
  }

  const Icon = STATUS_ICON[status];

  return (
    // The end padding lets a long line scroll clear of the button.
    <div className="relative [&_pre>code]:block [&_pre>code]:min-w-max [&_pre>code]:pr-9">
      {children}
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={STATUS_LABEL[status]}
        title={STATUS_LABEL[status]}
        className={cn(
          "border-border text-muted-foreground hover:text-foreground focus-visible:outline-link absolute top-2.5 right-2.5 flex size-8 cursor-pointer items-center justify-center rounded-md border bg-[var(--shiki-background)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          status === "copied" && "text-link hover:text-link",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </button>
      <span className="sr-only" role="status">
        {status === "idle" ? "" : STATUS_LABEL[status]}
      </span>
    </div>
  );
}
