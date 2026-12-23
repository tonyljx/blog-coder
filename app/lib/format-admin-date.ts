const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Deterministic Asia/Shanghai time for SSR and client hydration. */
export function formatAdminDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";

  const shanghai = new Date(date.getTime() + SHANGHAI_OFFSET_MS);
  const year = shanghai.getUTCFullYear();
  const month = String(shanghai.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shanghai.getUTCDate()).padStart(2, "0");
  const hours = String(shanghai.getUTCHours()).padStart(2, "0");
  const minutes = String(shanghai.getUTCMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}
