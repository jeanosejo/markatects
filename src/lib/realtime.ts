// In-process pub/sub that feeds the SSE streams. Fine for a single Node process
// on one VPS; swap for Redis pub/sub if you ever run more than one instance.
type Listener = (event: string, data: unknown) => void;

const g = globalThis as unknown as { __mkChannels?: Map<string, Set<Listener>> };
const channels: Map<string, Set<Listener>> = (g.__mkChannels ??= new Map());

export const appChannel = (applicationId: string) => `app:${applicationId}`;

export function subscribe(channel: string, fn: Listener) {
  let set = channels.get(channel);
  if (!set) channels.set(channel, (set = new Set()));
  set.add(fn);
  return () => {
    set.delete(fn);
    if (set.size === 0) channels.delete(channel);
  };
}

export function publish(channel: string, event: string, data: unknown) {
  channels.get(channel)?.forEach((fn: Listener) => {
    try {
      fn(event, data);
    } catch {}
  });
}
