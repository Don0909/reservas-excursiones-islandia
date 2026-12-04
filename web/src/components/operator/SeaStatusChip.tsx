import { statusColorClass, statusLabel, statusSymbol } from "../../lib/sea";
import type { SeaStatus } from "../../types/operator";

export function SeaStatusChip({ status }: { status: SeaStatus }) {
  const color = statusColorClass[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border bg-canvas px-1 py-0.5 text-xs whitespace-nowrap text-fg ${color.border}`}
    >
      <span aria-hidden="true" className={color.symbol}>
        {statusSymbol[status]}
      </span>
      {statusLabel[status]}
    </span>
  );
}
