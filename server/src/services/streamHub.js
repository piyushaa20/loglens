/**
 * Lightweight in-memory Server-Sent Events (SSE) hub.
 * Tracks open client connections per user so events from a project are
 * pushed immediately to that owner's open browser tabs.
 */
class StreamHub {
  constructor() {
    this.clientsByUser = new Map();
  }

  addClient(userId, res) {
    const key = String(userId);
    if (!this.clientsByUser.has(key)) {
      this.clientsByUser.set(key, new Set());
    }
    this.clientsByUser.get(key).add(res);
  }

  removeClient(userId, res) {
    const key = String(userId);
    const set = this.clientsByUser.get(key);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) {
      this.clientsByUser.delete(key);
    }
  }

  publishToUser(userId, eventName, payload) {
    const set = this.clientsByUser.get(String(userId));
    if (!set || set.size === 0) return;

    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of set) {
      try {
        res.write(frame);
      } catch {
        set.delete(res);
      }
    }
  }
}

export const streamHub = new StreamHub();
