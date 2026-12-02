export interface GameEvents {
  resize: { width: number; height: number };
  qualityChanged: { preset: 'low' | 'medium' | 'high' };
  carImpact: { strength: number };
  honk: { x: number; y: number; z: number };
}

type Listener<T> = (payload: T) => void;

/** Minimal typed publish/subscribe event bus. */
export class EventBus<TEvents extends object = GameEvents> {
  private readonly listeners = new Map<keyof TEvents, Set<Listener<never>>>();

  on<K extends keyof TEvents>(event: K, fn: Listener<TEvents[K]>): void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<never>);
  }

  off<K extends keyof TEvents>(event: K, fn: Listener<TEvents[K]>): void {
    this.listeners.get(event)?.delete(fn as Listener<never>);
  }

  emit<K extends keyof TEvents>(event: K, payload: TEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<TEvents[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
