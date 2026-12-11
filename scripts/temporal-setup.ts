if (process.env.TEMPORAL_POLYFILL === '1') {
  delete (globalThis as { Temporal?: unknown }).Temporal;
  await import('temporal-polyfill/global');
  if (Function.prototype.toString.call(Temporal.Now.instant).includes('[native code]')) throw new Error('Temporal is still native');
}
