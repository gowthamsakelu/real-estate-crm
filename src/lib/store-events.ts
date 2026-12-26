// Tells open views that a record store was written, so counts and alerts stay current without a reload.
const listeners = new Set<() => void>();
let version = 1;

export function emitStoreChange() {
  version += 1;
  listeners.forEach((notify) => notify());
}

export const getStoreVersion = () => version;

export function subscribeToStores(notify: () => void) {
  listeners.add(notify);
  // Another tab wrote to the same localStorage.
  window.addEventListener('storage', emitStoreChange);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener('storage', emitStoreChange);
  };
}
