import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { isDemoMode } from "../api/transport";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <ScrollToTop />
      {isDemoMode() && (
        <div
          role="note"
          className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200"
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
      <header className="border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <Link to="/" className="text-2xl font-bold hover:text-emerald-400">
              Reservas Excursiones Islandia
            </Link>
            <nav aria-label="Main">
              <Link to="/bookings" className="text-sm text-slate-300 hover:text-emerald-400">
                My bookings
              </Link>
            </nav>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Portfolio project with demo data only. Please do not enter real personal data.
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
