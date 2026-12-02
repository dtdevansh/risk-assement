"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/hooks/useSession";
import type { Role } from "@/types/auth";

const NAV_LINKS: Record<Role, { href: string; label: string }[]> = {
  ADMIN: [
    { href: "/admin", label: "Admin" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/borrowers", label: "Borrowers" },
    { href: "/admin/assignments", label: "Assignments" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/alerts", label: "Alerts" },
    { href: "/portfolio", label: "Portfolio" },
    { href: "/audit", label: "Audit" },
  ],
  MANAGER: [
    { href: "/portfolio", label: "Portfolio" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/alerts", label: "Alerts" },
    { href: "/audit", label: "Audit" },
  ],
  ANALYST: [
    { href: "/dashboard", label: "My borrowers" },
    { href: "/alerts", label: "My alerts" },
  ],
  BORROWER: [{ href: "/me", label: "My account" }],
};

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: actor } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);

  const links = actor ? NAV_LINKS[actor.role] : [];

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-sm font-bold tracking-tight text-slate-900"
          >
            Borrower EWS
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {links.map((link) => {
              const active =
                pathname === link.href ||
                (link.href !== "/admin" && pathname.startsWith(`${link.href}/`));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
        {actor && (
          <div className="flex items-center gap-3 text-xs">
            <div className="text-right">
              <div className="font-medium text-slate-900">{actor.name}</div>
              <div className="text-[11px] text-slate-500">{actor.role}</div>
            </div>
            <Link
              href="/change-password"
              className="rounded border border-slate-300 px-2.5 py-1 text-slate-700 hover:bg-slate-50"
            >
              Password
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="rounded bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              {loggingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
