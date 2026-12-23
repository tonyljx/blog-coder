export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/**
 * Where to go after signing in. Only paths under `/admin` are accepted, so a
 * crafted `/login?next=…` link cannot send the owner to another site.
 */
export function safeAdminPath(value: string | null | undefined) {
  if (!value?.startsWith("/")) return "/admin";
  try {
    const base = "https://admin.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || !isAdminPath(url.pathname)) return "/admin";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/admin";
  }
}

export function loginPath(next: string, error?: string) {
  const params = new URLSearchParams();
  const target = safeAdminPath(next);
  if (target !== "/admin") params.set("next", target);
  if (error) params.set("error", error);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}
