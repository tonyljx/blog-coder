export const inputClassName =
  "border-input bg-background text-foreground focus:border-foreground/40 focus:ring-foreground/10 w-full rounded-md border px-3 py-2 text-sm outline-none transition focus:ring-2";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-destructive mt-1 text-xs">{message}</p>;
}
