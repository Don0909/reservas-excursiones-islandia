import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { isDemoMode } from "../api/transport";
import { ThemeToggle } from "./ThemeToggle";
import { SITE_NAME } from "../lib/siteName";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function Layout() {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <ScrollToTop />
      {isDemoMode() && (
        <div
          role="note"
          className="border-b border-warn-line bg-warn-bg px-4 py-2 text-center text-xs text-warn-fg"
        >
          Demo mode: the data is simulated in your browser and resets when you reload.{" "}
          <a
            className="underline"
            href="https://github.com/Don0909/reservas-excursiones-islandia"
            target="_blank"
            rel="noreferrer"
          >
            See the code and run the real API locally
          </a>
          .
        </div>
      )}
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
              <Link to="/">{SITE_NAME}</Link>
            </h1>
            <nav aria-label="Main" className="flex items-center gap-4">
              <Link to="/bookings" className="text-sm font-medium text-link hover:underline">
                My bookings
              </Link>
              <Link to="/operator" className="text-sm font-medium text-link hover:underline">
                Operator
              </Link>
              <ThemeToggle />
            </nav>
          </div>
          <p className="mt-1 text-sm text-muted">
            Portfolio project with demo data only. Please do not enter real personal data.
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl space-y-1 border-t border-line px-4 py-6 text-xs text-muted">
        <p>
          On a phone:{" "}
          <a
            className="text-link underline"
            href="https://don0909.github.io/reservas-excursiones-islandia/guide/"
            target="_blank"
            rel="noreferrer"
          >
            the guide app
          </a>{" "}
          that tour guides use to check guests in, even without signal.
        </p>
        <p>
          Related project:{" "}
          <a
            className="text-link underline"
            href="https://don0909.github.io/vessel-data-dashboard/"
            target="_blank"
            rel="noreferrer"
          >
            Logn, a fleet console
          </a>{" "}
          that turns simulated vessel data (speed, impacts and fuel) into alerts for the manager on
          shore and the skipper on board.
        </p>
      </footer>
    </div>
  );
}
