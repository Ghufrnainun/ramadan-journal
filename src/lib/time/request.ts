export function requestDeadline(parent?: AbortSignal) {
  const controller = new AbortController();
  let interrupt!: () => void;
  const interrupted = new Promise<null>(resolve => { interrupt = () => resolve(null); });
  const abort = () => {
    controller.abort();
    interrupt();
  };
  if (parent?.aborted) abort();
  else parent?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 8000);
  return {
    signal: controller.signal,
    wait<T>(pending: Promise<T>) {
      return Promise.race([pending, interrupted]);
    },
    close() {
      clearTimeout(timer);
      parent?.removeEventListener('abort', abort);
    },
  };
}
