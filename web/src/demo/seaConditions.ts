import { isRealDate } from "../lib/dates";
import type { SeaConditions, SeaStatus } from "../types/operator";
import { hash, seededRandom } from "./random";

// Copia de api/src/lib/seaConditions.ts para la demo en el navegador: deben dar los mismos
// valores (lo comprueban los tests de ambos lados con las mismas fechas de referencia).
// Previsión del mar SIMULADA para la demo. No es una previsión real: combina una
// estacionalidad (más oleaje en invierno), dos ondas de varios días para que los
// valores cambien de forma suave de un día a otro y un poco de ruido repetible.

// Por encima de este porcentaje del límite, la salida se marca como "caution".
export const CAUTION_SHARE = 0.8;

const DAY_MS = 86_400_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function seaConditionsFor(date: string): SeaConditions {
  if (!isRealDate(date)) throw new Error(`Not a real date: ${date}`);

  const time = Date.parse(`${date}T00:00:00Z`);
  const day = time / DAY_MS;
  const yearStart = Date.UTC(new Date(time).getUTCFullYear(), 0, 1);
  const dayOfYear = (time - yearStart) / DAY_MS;

  // 1 a mediados de enero, -1 a mediados de julio.
  const season = Math.cos((2 * Math.PI * (dayOfYear - 15)) / 365.25);
  const next = seededRandom(hash(`sea|${date}`));

  const wave =
    1.5 +
    0.6 * season +
    0.8 * Math.sin((2 * Math.PI * day) / 6.1) +
    0.5 * Math.sin((2 * Math.PI * day) / 2.9 + 1.3) +
    0.3 * (next() * 2 - 1);
  const waveHeightM = round1(Math.min(6, Math.max(0.2, wave)));
  const windSpeedMs = round1(Math.max(0, 3 + waveHeightM * 3.2 + 2 * (next() * 2 - 1)));

  return { waveHeightM, windSpeedMs };
}

export function seaStatus(waveHeightM: number, limitM: number): SeaStatus {
  if (waveHeightM > limitM) return "no-go";
  if (waveHeightM > limitM * CAUTION_SHARE) return "caution";
  return "go";
}
