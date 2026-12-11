// Start uten nett (gjennomgang 10. des): service workeren (public/sw.js) husker appen, så den
// åpner seg også med dårlig eller ingen dekning. Varsler på låst skjerm bruker samme fil.
export function startOfflineSupport() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (process.env.NODE_ENV !== 'production') return;
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}
