/**
 * Mutex ligero por clave para serializar transiciones Read-Modify-Write
 * sobre AsyncStorage y evitar condiciones de carrera (lost updates).
 */
export class KeyedAsyncMutex {
  private readonly chains = new Map<string, Promise<unknown>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const prev = this.chains.get(key) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(() => task());
    const tracked = next.finally(() => {
      if (this.chains.get(key) === tracked) {
        this.chains.delete(key);
      }
    });
    this.chains.set(key, tracked);
    return next;
  }
}

export const storageMutex = new KeyedAsyncMutex();
