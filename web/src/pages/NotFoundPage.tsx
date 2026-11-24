import { Link } from "react-router";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

interface NotFoundPageProps {
  message?: string;
}

export function NotFoundPage({
  message = "The page you are looking for does not exist.",
}: NotFoundPageProps) {
  useDocumentTitle("Page not found | Reservas Excursiones Islandia");

  return (
    <section className="py-16 text-center">
      <h2 className="text-3xl font-bold">404</h2>
      <p className="mt-2 text-slate-300">{message}</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
      >
        Back to all activities
      </Link>
    </section>
  );
}
