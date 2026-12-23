import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

/**
 * One line of an index: a short label (a date, a name) in the left column and
 * its content beside it. Every list on the site shares these two columns.
 */
export function Row({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label: ReactNode;
}) {
  return (
    <li
      className={cn(
        "grid gap-y-1 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-x-5",
        className,
      )}
    >
      <div className="text-balance">{label}</div>
      <div className="min-w-0 text-pretty">{children}</div>
    </li>
  );
}

/** A titled group of rows. */
export function Section({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
