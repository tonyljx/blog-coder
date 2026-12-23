import { Link, useLocation } from "react-router";
import { cn } from "~/lib/utils";
import { ThemeToggle } from "./theme-toggle";

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

const links = [
  { title: "Home", href: "/" },
  { title: "Inspiration", href: "/inspiration" },
  { title: "Blog", href: "/blog" },
];

export const Navbar = () => {
  const { pathname } = useLocation();

  return (
    <header className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 pt-5 pb-10 sm:pt-8 sm:pb-16">
      <Link
        to="/"
        viewTransition
        aria-label="Tony Liang, home"
        className="flex items-center gap-2.5"
      >
        <img
          src="/favicon.svg"
          alt=""
          width={32}
          height={32}
          className="size-8"
        />
        <span className="hidden font-semibold tracking-tight sm:inline">
          Tony Liang
        </span>
      </Link>
      <div className="flex items-center gap-4 sm:gap-6">
        <nav aria-label="Main">
          <ul className="flex gap-4 text-[0.9375rem] sm:gap-6">
            {links.map((link) => {
              const active = isActivePath(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    viewTransition
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "py-2 transition-colors",
                      active
                        ? "text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {link.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {/* Lines the icon, not its hover area, up with the column edge. */}
        <div className="-mr-[7px]">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
