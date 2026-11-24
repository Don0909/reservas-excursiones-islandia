import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";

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
      <header className="border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <Link to="/" className="text-2xl font-bold hover:text-emerald-400">
            Reservas Excursiones Islandia
          </Link>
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
