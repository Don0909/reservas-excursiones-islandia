export function formatPrice(priceIsk: number): string {
  if (!Number.isInteger(priceIsk) || priceIsk < 0) {
    throw new RangeError("The price must be a non-negative integer amount of ISK");
  }
  return `${priceIsk.toLocaleString("en-US")} ISK`;
}
