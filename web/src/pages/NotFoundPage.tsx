import { Link } from "react-router";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { pageTitle } from "../lib/siteName";

interface NotFoundPageProps {
  message?: string;
}

export function NotFoundPage({
  message = "The page you are looking for does not exist.",
}: NotFoundPageProps) {
  useDocumentTitle(pageTitle("Page not found"));

  return (
    <section className="py-16 text-center">
      <h2 className="text-3xl font-bold">404</h2>
      <p className="mt-2 text-fg">{message}</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg border border-field-line px-4 py-2 text-sm hover:bg-surface-2"
      >
        Back to all activities
      </Link>
    </section>
  );
}
