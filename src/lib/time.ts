/** «akkurat nå», «for 5 min siden», «for 2 t siden». */
export function ago(from: Date, now: Date): string {
  const min = Math.max(0, Math.floor((now.getTime() - from.getTime()) / 60_000));
  if (min < 1) return 'akkurat nå';
  if (min < 60) return `for ${min} min siden`;
  return `for ${Math.floor(min / 60)} t siden`;
}
