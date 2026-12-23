import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";

import "./app.css";
import { Navbar } from "~/components/navbar";
import { Footer } from "~/components/footer";
import { isAdminPath } from "~/lib/auth/admin-paths";
import { ThemeProvider } from "~/lib/theme";

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var t=s||'system';var r=t==='system'?(d?'dark':'light'):t;if(r==='dark')document.documentElement.classList.add('dark');}catch(e){}})();`;
const PLAUSIBLE_DOMAIN = "blog.codertony.com";
const PLAUSIBLE_SCRIPT_SRC =
  "https://plausible-analytics-ce-production-2ebc.up.railway.app/js/script.pageview-props.tagged-events.js";

function PlausibleAnalytics() {
  return (
    <script
      defer
      data-domain={PLAUSIBLE_DOMAIN}
      src={PLAUSIBLE_SCRIPT_SRC}
    />
  );
}

/** Pages for the owner: in English, without the site chrome or analytics. */
function isOwnerPath(pathname: string) {
  return pathname === "/login" || isAdminPath(pathname);
}

export function links() {
  return [
    { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
    { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    { rel: "preconnect", href: "https://fonts.googleapis.com" },
    {
      rel: "preconnect",
      href: "https://fonts.gstatic.com",
      crossOrigin: "anonymous",
    },
    {
      rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap",
    },
  ];
}

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <html
      lang={isOwnerPath(pathname) ? "en" : "zh-CN"}
      className="font-sans antialiased"
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {isOwnerPath(pathname) ? null : <PlausibleAnalytics />}
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isOwner = isOwnerPath(pathname);

  return (
    <ThemeProvider>
      {isOwner ? null : <Navbar />}
      <main>
        <Outlet />
      </main>
      {isOwner ? null : <Footer />}
    </ThemeProvider>
  );
}

export function ErrorBoundary({ error }: { error: unknown }) {
  let title = "Something went wrong";
  let detail = "Try reloading the page.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = "Page not found";
      detail = "The link may be wrong, or the post has been taken down.";
    } else if (typeof error.data === "string" && error.data.trim()) {
      detail = error.data;
    } else {
      detail = error.statusText || detail;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    detail = error.message;
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground mt-3">{detail}</p>
      <Link
        to="/"
        className="text-link decoration-link/30 hover:decoration-link mt-6 inline-block underline underline-offset-4 transition-colors"
      >
        Back to home
      </Link>
    </main>
  );
}
