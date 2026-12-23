import type { DataConnection, PeerOptions } from 'peerjs';

/** Eén verbinding met een ander apparaat. */
export interface Wire {
  send(msg: unknown): void;
  /** Er wacht nog veel op verzending: deze lijn kan het niet bijhouden. */
  readonly busy: boolean;
  onMessage: (msg: unknown) => void;
  onClose: () => void;
  close(): void;
}
export interface Hosting { code: string; close(): void }
export type NetError = 'geen-kamer' | 'geen-verbinding' | 'niet-ondersteund';

/** Berichten die de verbinding zelf gebruikt om te merken dat iemand weg is. */
const PING = '~', PING_EVERY = 3000, SILENT = 20_000;
const PREFIX = 'boykesplayworld-', LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const makeCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

/** Tijdens ontwikkelen kan `?broker=localhost:9000` naar een eigen PeerJS-server wijzen. */
function options(): PeerOptions {
  const broker = import.meta.env.DEV ? new URLSearchParams(location.search).get('broker') : null;
  if (!broker) return { debug: 0 };
  const [host, port] = broker.split(':');
  return { host, port: +port, path: '/', secure: false, debug: 1, config: { iceServers: [] } };
}

function wrap(conn: DataConnection): Wire {
  let last = performance.now(), open = true;
  const wire: Wire = {
    get busy() { return conn.dataChannel?.bufferedAmount > 24_000; },
    send: (msg) => { if (open && conn.open) conn.send(JSON.stringify(msg)); },
    onMessage: () => {}, onClose: () => {},
    close: () => { end(false); },
  };
  const end = (tell: boolean) => { if (!open) return; open = false; clearInterval(timer); setTimeout(() => conn.close(), 150); if (tell) wire.onClose(); };
  const timer = setInterval(() => { if (conn.open) conn.send(PING); if (performance.now() - last > SILENT) end(true); }, PING_EVERY);
  conn.on('data', (raw) => {
    last = performance.now();
    if (!open || typeof raw !== 'string' || raw === PING || raw.length > 20_000) return;
    let msg: unknown; try { msg = JSON.parse(raw); } catch { return; }
    wire.onMessage(msg);
  });
  conn.on('close', () => end(true)); conn.on('error', () => end(true));
  return wire;
}

const load = async () => {
  const { Peer, util } = await import('peerjs');
  if (!util.supports.data) throw 'niet-ondersteund' satisfies NetError;
  return Peer;
};

/** Opent een kamer. De openbare PeerJS-server brengt apparaten alleen met elkaar in contact; het spel loopt rechtstreeks. */
export async function openRoom(onWire: (w: Wire) => void, onLost: () => void): Promise<Hosting> {
  const Peer = await load();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeCode(), peer = new Peer(PREFIX + code, options());
    const taken = await new Promise<boolean>((ok, fail) => {
      const timer = setTimeout(() => { peer.destroy(); fail('geen-verbinding' satisfies NetError); }, 15_000);
      peer.on('open', () => { clearTimeout(timer); ok(false); });
      peer.on('error', (e) => { clearTimeout(timer); if (e.type === 'unavailable-id') ok(true); else fail('geen-verbinding' satisfies NetError); });
    });
    if (taken) { peer.destroy(); continue; }
    let closed = false;
    peer.on('connection', (conn) => { conn.on('open', () => onWire(wrap(conn))); });
    // Valt alleen het contact met de server weg, dan blijven bestaande verbindingen werken en melden we ons opnieuw.
    peer.on('disconnected', () => { setTimeout(() => { if (!closed && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('close', () => { if (!closed) onLost(); });
    return { code, close: () => { closed = true; setTimeout(() => peer.destroy(), 300); } };
  }
  throw 'geen-verbinding' satisfies NetError;
}

export async function joinRoom(code: string): Promise<Wire> {
  const Peer = await load(), peer = new Peer(options());
  return new Promise((ok, fail) => {
    let settled = false;
    const stop = (reason: NetError) => { if (settled) return; settled = true; clearTimeout(timer); peer.destroy(); fail(reason); };
    const timer = setTimeout(() => stop('geen-verbinding'), 20_000);
    peer.on('error', (e) => stop(e.type === 'peer-unavailable' ? 'geen-kamer' : 'geen-verbinding'));
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        const wire = wrap(conn), close = wire.close;
        wire.close = () => { close(); setTimeout(() => peer.destroy(), 300); };
        ok(wire);
      });
      conn.on('error', () => stop('geen-verbinding'));
    });
  });
}
