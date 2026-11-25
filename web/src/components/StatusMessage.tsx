import { describeError } from "../api/errors";

export function LoadingMessage({ text }: { text: string }) {
  return (
    <p role="status" className="rounded-xl border border-slate-800 p-8 text-center text-slate-400">
      {text}
    </p>
  );
}

interface ErrorMessageProps {
  error: unknown;
  onRetry: () => void;
}

export function ErrorMessage({ error, onRetry }: ErrorMessageProps) {
  return (
    <div role="alert" className="rounded-xl border border-red-900 bg-red-950/40 p-8 text-center">
      <p className="text-red-200">{describeError(error)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
      >
        Try again
      </button>
    </div>
  );
}
