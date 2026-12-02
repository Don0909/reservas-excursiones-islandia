import { Link, useLocation, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useActivity } from "../api/queries";
import { BookingForm } from "../components/BookingForm";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { getBackSearch } from "../lib/backSearch";
import { categoryInfo } from "../lib/categories";
import { formatDuration } from "../lib/formatDuration";
import { formatPrice } from "../lib/formatPrice";
import { NotFoundPage } from "./NotFoundPage";

export function ActivityDetailPage() {
  const { slug } = useParams();
  const location = useLocation();
  const { data: activity, isPending, error, refetch } = useActivity(slug);

  const notFound = error instanceof ApiError && error.status === 404;

  useDocumentTitle(
    activity
      ? `${activity.title} | Reservas Excursiones Islandia`
      : notFound
        ? "Page not found | Reservas Excursiones Islandia"
        : "Reservas Excursiones Islandia",
  );

  if (activity === undefined) {
    if (isPending) return <LoadingMessage text="Loading activity…" />;
    if (notFound) return <NotFoundPage message="We could not find that activity." />;
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }

  const category = categoryInfo[activity.category];
  const backTo = { pathname: "/", search: getBackSearch(location.state) };

  return (
    <article>
      <Link to={backTo} className="text-sm text-emerald-400 hover:underline">
        ← Back to all activities
      </Link>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div
          className="flex h-64 items-center justify-center rounded-xl bg-slate-800 text-8xl"
          aria-hidden="true"
        >
          {category.emoji}
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold tracking-wide text-emerald-400 uppercase">
            {category.label}
          </p>
          <h2 className="text-3xl font-bold">{activity.title}</h2>
          <p className="text-slate-300">{activity.description}</p>
          <dl className="mt-2 grid grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-slate-400">Duration</dt>
              <dd className="font-semibold">{formatDuration(activity.durationMinutes)}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Price per person</dt>
              <dd className="font-semibold">{formatPrice(activity.priceIsk)}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Max guests per day</dt>
              <dd className="font-semibold">{activity.maxGuestsPerDay}</dd>
            </div>
          </dl>
        </div>
      </div>
      <section className="mt-10 max-w-xl" aria-labelledby="booking-heading">
        <h3 id="booking-heading" className="mb-4 text-xl font-semibold">
          Book this activity
        </h3>
        <BookingForm activity={activity} />
      </section>
    </article>
  );
}
