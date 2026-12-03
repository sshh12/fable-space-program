/**
 * A `Transport` of the wire over a message port: the link between the page's `NetSession` and the server half
 * in its worker. A frame travels as its bytes (transferred, not copied twice); a close as `{ close }`. The
 * port delivers in order and loses nothing, as a socket does; latency and stalls are the injector's
 * (`injectTransport` of src/net) on the page's end. Both ends count the bytes that pass.
 */
import type { CloseInfo, Transport, TransportHandler, TransportState } from '@/net';

/** The part of a `MessagePort` this uses. */
export interface PortLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent) => void) | null;
  close?(): void;
}

export class PortTransport implements Transport {
  readonly kind = 'port';
  state: TransportState = 'open';
  readonly bufferedAmount = 0;
  bytesOut = 0;
  bytesIn = 0;
  private handler: TransportHandler | null = null;

  constructor(private readonly port: PortLike) {
    port.onmessage = (event) => {
      if (this.state !== 'open') return;
      const data = event.data as ArrayBuffer | { close: CloseInfo };
      if (data instanceof ArrayBuffer) {
        this.bytesIn += data.byteLength;
        this.handler?.frame(new Uint8Array(data));
        return;
      }
      this.state = 'closed';
      this.handler?.close(data.close);
    };
  }

  setHandler(handler: TransportHandler): void {
    this.handler = handler;
  }

  send(frame: Uint8Array): void {
    if (this.state !== 'open') return;
    const copy = frame.slice();
    this.bytesOut += copy.byteLength;
    this.port.postMessage(copy.buffer, [copy.buffer]);
  }

  close(code = 1000, reason = ''): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    const info: CloseInfo = { code, reason, clean: true };
    this.port.postMessage({ close: info });
    // (Never inside the caller's own turn: a sender is not re-entered by its own close.)
    queueMicrotask(() => this.handler?.close(info));
  }
}
