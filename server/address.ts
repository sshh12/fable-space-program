/**
 * WHOSE ADDRESS A LIMIT IS COUNTED ON (docs/ARCHITECTURE.md 26; review 1 of this package, finding 4). Every
 * per-address limit of the door (accounts an hour, recovery codes an hour, the publisher's and the API's byte
 * windows) is as good as the address it is counted on. A forwarding header is the sender's own text unless the
 * peer that hands the request over is a proxy this deployment names: so THE HEADER IS BELIEVED ONLY WHEN THE
 * SOCKET'S PEER IS A CONFIGURED TRUSTED PROXY (`TRUSTED_PROXIES`: addresses and CIDR blocks, comma-separated;
 * DEFAULT: NONE, the socket's own address). And an IPv6 subscriber is a /64, not one address of it.
 *
 * What Railway's edge sends, and from which addresses, is NOT VERIFIED here (the review could not either): it is
 * deploy-loadtest's to establish with one request against the deployed stage, and the setting is then a
 * variable of the deployment. Until it is set the limits count the edge's own address: too strict, never open.
 */
import net from 'node:net';

export interface TrustedProxy {
  /** The block's address as 16 bytes (IPv4 mapped) and how many of its leading bits count. */
  bytes: Uint8Array;
  bits: number;
  text: string;
}

function bytesOf(address: string): Uint8Array | null {
  let a = address.trim();
  if (a.startsWith('[') && a.endsWith(']')) a = a.slice(1, -1);
  const zone = a.indexOf('%');
  if (zone >= 0) a = a.slice(0, zone);
  const out = new Uint8Array(16);
  if (net.isIPv4(a)) {
    out[10] = 0xff;
    out[11] = 0xff;
    a.split('.').forEach((p, i) => (out[12 + i] = Number(p)));
    return out;
  }
  if (!net.isIPv6(a)) return null;
  // An embedded dotted quad (::ffff:1.2.3.4) is its last two groups.
  const dot = a.lastIndexOf(':');
  if (a.includes('.')) {
    const quad = a.slice(dot + 1).split('.').map(Number);
    a = `${a.slice(0, dot + 1)}${((quad[0]! << 8) | quad[1]!).toString(16)}:${((quad[2]! << 8) | quad[3]!).toString(16)}`;
  }
  const [head, tail] = a.split('::') as [string, string | undefined];
  const left = head === '' ? [] : head.split(':');
  const right = tail === undefined || tail === '' ? [] : tail.split(':');
  const groups = tail === undefined ? left : [...left, ...new Array<string>(8 - left.length - right.length).fill('0'), ...right];
  if (groups.length !== 8) return null;
  groups.forEach((g, i) => {
    const n = parseInt(g, 16);
    out[2 * i] = n >> 8;
    out[2 * i + 1] = n & 0xff;
  });
  return out;
}

const isMapped = (b: Uint8Array): boolean => b.subarray(0, 10).every((x) => x === 0) && b[10] === 0xff && b[11] === 0xff;

/** The setting's text as blocks. An entry that is no address or block is an error of the configuration: it is refused by name, never passed over. */
export function trustedProxiesOf(text: string | undefined): TrustedProxy[] {
  const out: TrustedProxy[] = [];
  for (const entry of (text ?? '').split(',').map((s) => s.trim()).filter((s) => s !== '')) {
    const slash = entry.indexOf('/');
    const bytes = bytesOf(slash < 0 ? entry : entry.slice(0, slash));
    const width = bytes && isMapped(bytes) ? 32 : 128;
    const bits = slash < 0 ? width : Number(entry.slice(slash + 1));
    if (!bytes || !Number.isInteger(bits) || bits < 0 || bits > width) throw new Error(`TRUSTED_PROXIES: "${entry}" is not an address or a CIDR block`);
    out.push({ bytes, bits: isMapped(bytes) ? 96 + bits : bits, text: entry });
  }
  return out;
}

function within(address: Uint8Array, block: TrustedProxy): boolean {
  for (let bit = 0; bit < block.bits; bit += 8) {
    const mask = block.bits - bit >= 8 ? 0xff : (0xff << (8 - (block.bits - bit))) & 0xff;
    if ((address[bit >> 3]! & mask) !== (block.bytes[bit >> 3]! & mask)) return false;
  }
  return true;
}

/** What a limit is counted on for an address: an IPv4 address as it is (a mapped one unmapped), an IPv6 address by its /64. */
export function addressKey(address: string): string {
  const b = bytesOf(address);
  if (!b) return address.trim().toLowerCase() || 'unknown';
  if (isMapped(b)) return `${b[12]}.${b[13]}.${b[14]}.${b[15]}`;
  const groups: string[] = [];
  for (let i = 0; i < 8; i += 2) groups.push(((b[i]! << 8) | b[i + 1]!).toString(16));
  return `${groups.join(':')}::/64`;
}

/**
 * The client's address for a request: the socket's peer, unless the peer is a trusted proxy AND it named one
 * (`forwarded`: the header's value; the last of a list, which is the hop the proxy itself saw).
 */
export function clientAddress(peer: string | undefined, forwarded: string | string[] | undefined, trusted: readonly TrustedProxy[]): string {
  const own = peer ?? 'unknown';
  if (trusted.length === 0 || forwarded === undefined) return addressKey(own);
  const peerBytes = bytesOf(own);
  if (!peerBytes || !trusted.some((t) => within(peerBytes, t))) return addressKey(own);
  const said = (Array.isArray(forwarded) ? forwarded[forwarded.length - 1] ?? '' : forwarded).split(',').map((s) => s.trim()).filter((s) => s !== '');
  const named = said[said.length - 1];
  return named !== undefined && bytesOf(named) !== null ? addressKey(named) : addressKey(own);
}
