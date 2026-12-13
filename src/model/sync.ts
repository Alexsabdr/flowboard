import type { Doc, Op } from './doc';
import type { Vec } from '@/geometry/vec';

/** Someone else looking at the same board in another tab. */
export interface Peer {
  id: string;
  name: string;
  color: string;
  cursor: Vec | null;
  selection: string[];
  /** The part of the board their screen shows: lets others follow them. */
  view?: { x: number; y: number; w: number; h: number } | null;
  seenAt: number;
}

type Message =
  | { type: 'ops'; from: string; ops: Op[] }
  // a tab that just opened asks; every open tab answers with everything it knows
  | { type: 'hello'; from: string }
  | { type: 'state'; from: string; to: string; ops: Op[] }
  | { type: 'presence'; from: string; peer: Omit<Peer, 'seenAt'> }
  | { type: 'bye'; from: string };

/** The bit of BroadcastChannel this needs: tests pass an in-memory stand-in. */
export interface Channel {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
  close(): void;
}

/** A peer that has not said anything for this long has closed its tab without saying goodbye. */
export const PEER_TIMEOUT = 6000;

/**
 * Keeps a board in step across tabs of the same browser. There is no server: every local edit is broadcast,
 * every remote one merged; the document's merge rules make the order and duplicates harmless.
 */
export class Sync {
  readonly peers = new Map<string, Peer>();
  private listeners = new Set<() => void>();
  private unsubscribe: () => void;

  constructor(
    private readonly doc: Doc,
    private readonly channel: Channel,
    private readonly now = Date.now,
  ) {
    channel.addEventListener('message', this.onMessage);
    this.unsubscribe = doc.subscribe((change) => {
      if (change.origin === 'local' && change.ops.length) this.post({ type: 'ops', from: doc.peer, ops: change.ops });
    });
    this.post({ type: 'hello', from: doc.peer });
  }

  /** Peers changed: someone came, went, moved the cursor or selected something. */
  onPeers(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  announce(peer: Omit<Peer, 'seenAt' | 'id'>) {
    this.post({ type: 'presence', from: this.doc.peer, peer: { ...peer, id: this.doc.peer } });
  }

  /** Forgets peers that went quiet. Called on a timer. */
  prune() {
    const cutoff = this.now() - PEER_TIMEOUT;
    let changed = false;
    for (const [id, peer] of this.peers) {
      if (peer.seenAt < cutoff) {
        this.peers.delete(id);
        changed = true;
      }
    }
    if (changed) this.notify();
  }

  close() {
    this.post({ type: 'bye', from: this.doc.peer });
    this.unsubscribe();
    this.channel.removeEventListener('message', this.onMessage);
    this.channel.close();
  }

  private post(message: Message) {
    this.channel.postMessage(message);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  private onMessage = (e: MessageEvent) => {
    const message = e.data as Message;
    if (!message || message.from === this.doc.peer) return;
    switch (message.type) {
      case 'ops':
        this.doc.receive(message.ops);
        break;
      case 'hello':
        this.post({ type: 'state', from: this.doc.peer, to: message.from, ops: this.doc.snapshot() });
        break;
      case 'state':
        if (message.to === this.doc.peer) this.doc.receive(message.ops);
        break;
      case 'presence':
        this.peers.set(message.from, { ...message.peer, seenAt: this.now() });
        this.notify();
        break;
      case 'bye':
        if (this.peers.delete(message.from)) this.notify();
        break;
    }
  };
}

/** A set of channels that deliver to each other, like tabs sharing a BroadcastChannel name. */
export function memoryChannels() {
  const members = new Set<{ listeners: Set<(e: MessageEvent) => void> }>();
  return () => {
    const self = { listeners: new Set<(e: MessageEvent) => void>() };
    members.add(self);
    const channel: Channel = {
      postMessage(data) {
        // structured clone, like the real channel: receivers never share objects with the sender
        const copy = structuredClone(data);
        for (const m of members) if (m !== self) m.listeners.forEach((l) => l({ data: copy } as MessageEvent));
      },
      addEventListener: (_, l) => self.listeners.add(l),
      removeEventListener: (_, l) => self.listeners.delete(l),
      close: () => members.delete(self),
    };
    return channel;
  };
}
