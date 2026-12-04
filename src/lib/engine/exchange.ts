import { OrderBook } from "./orderbook";
import type { ExchangeEvent, Order, OrderInput, Trade } from "./types";

export class OrderValidationError extends Error {}

export interface SubmitResult {
  order: Order;
  trades: Trade[];
}

export interface Metrics {
  ordersProcessed: number;
  cancels: number;
  executions: number;
  volume: number;
  totalProcessingMs: number;
  lastProcessingMs: number;
}

/**
 * Deterministic matching engine. Given the same sequence of ORDER_CREATED and
 * ORDER_CANCELLED events (with their timestamps), it always produces identical
 * orders, trades and books. Trade events are derived output.
 */
export class Exchange {
  readonly books = new Map<string, OrderBook>();
  readonly orders = new Map<string, Order>();
  readonly trades: Trade[] = [];
  readonly events: ExchangeEvent[] = [];
  private seq = 0;
  private orderSeq = 0;
  private tradeSeq = 0;
  metrics: Metrics = {
    ordersProcessed: 0,
    cancels: 0,
    executions: 0,
    volume: 0,
    totalProcessingMs: 0,
    lastProcessingMs: 0,
  };

  constructor(readonly symbols: string[]) {
    for (const s of symbols) this.books.set(s, new OrderBook(s));
  }

  book(symbol: string): OrderBook {
    const b = this.books.get(symbol);
    if (!b) throw new OrderValidationError(`Unknown symbol ${symbol}`);
    return b;
  }

  private validate(input: OrderInput) {
    this.book(input.symbol);
    if (input.side !== "buy" && input.side !== "sell") throw new OrderValidationError("Invalid side");
    if (!Number.isInteger(input.quantity) || input.quantity <= 0)
      throw new OrderValidationError("Quantity must be a positive whole number");
    if (input.type === "limit") {
      if (input.price === undefined || !Number.isInteger(input.price) || input.price <= 0)
        throw new OrderValidationError("Limit price must be greater than zero");
    } else if (input.type !== "market") throw new OrderValidationError("Invalid order type");
  }

  submit(input: OrderInput, ts: number): SubmitResult {
    this.validate(input);
    const t0 = now();
    const id = `O${++this.orderSeq}`;
    const clean: OrderInput = {
      symbol: input.symbol,
      side: input.side,
      type: input.type,
      quantity: input.quantity,
      trader: input.trader ?? "you",
      ...(input.type === "limit" ? { price: input.price! } : {}),
    };
    this.events.push({ seq: ++this.seq, ts, kind: "ORDER_CREATED", orderId: id, input: clean });
    const order: Order = {
      id,
      seq: this.orderSeq,
      symbol: clean.symbol,
      side: clean.side,
      type: clean.type,
      price: clean.type === "limit" ? clean.price! : null,
      quantity: clean.quantity,
      remaining: clean.quantity,
      filled: 0,
      trader: clean.trader!,
      timestamp: ts,
      status: "open",
    };
    this.orders.set(id, order);
    const trades = this.match(order, ts);
    if (order.remaining > 0) {
      if (order.type === "limit") this.book(order.symbol).side(order.side).add(order);
      else order.status = "expired"; // market orders are immediate-or-cancel
    }
    const dt = now() - t0;
    this.metrics.ordersProcessed++;
    this.metrics.totalProcessingMs += dt;
    this.metrics.lastProcessingMs = dt;
    return { order, trades };
  }

  private match(taker: Order, ts: number): Trade[] {
    const book = this.book(taker.symbol);
    const opposite = book.side(taker.side === "buy" ? "sell" : "buy");
    const out: Trade[] = [];
    while (taker.remaining > 0) {
      const level = opposite.bestLevel();
      if (!level) break;
      if (taker.type === "limit") {
        const crosses = taker.side === "buy" ? level.price <= taker.price! : level.price >= taker.price!;
        if (!crosses) break;
      }
      const maker = level.peek();
      if (!maker) break;
      const qty = Math.min(taker.remaining, maker.remaining);
      maker.remaining -= qty;
      maker.filled += qty;
      taker.remaining -= qty;
      taker.filled += qty;
      maker.status = maker.remaining === 0 ? "filled" : "partial";
      taker.status = taker.remaining === 0 ? "filled" : "partial";
      opposite.reduce(level.price, qty, maker.remaining === 0);
      const trade: Trade = {
        id: `T${++this.tradeSeq}`,
        seq: this.tradeSeq,
        symbol: taker.symbol,
        price: level.price,
        quantity: qty,
        buyOrderId: taker.side === "buy" ? taker.id : maker.id,
        sellOrderId: taker.side === "sell" ? taker.id : maker.id,
        aggressorSide: taker.side,
        timestamp: ts,
      };
      this.trades.push(trade);
      this.events.push({ seq: ++this.seq, ts, kind: "TRADE_EXECUTED", trade });
      this.metrics.executions++;
      this.metrics.volume += qty;
      out.push(trade);
    }
    return out;
  }

  cancel(orderId: string, ts: number): Order {
    const o = this.orders.get(orderId);
    if (!o) throw new OrderValidationError("Order not found");
    if (o.status !== "open" && o.status !== "partial")
      throw new OrderValidationError(`Order ${orderId} is ${o.status} and cannot be cancelled`);
    const remaining = o.remaining;
    o.status = "cancelled";
    o.remaining = 0;
    this.book(o.symbol).side(o.side).reduce(o.price!, remaining, true);
    this.events.push({ seq: ++this.seq, ts, kind: "ORDER_CANCELLED", orderId, remaining });
    this.metrics.cancels++;
    return o;
  }

  pending(symbol: string) {
    const b = this.book(symbol);
    return { bids: b.bids.orders(), asks: b.asks.orders() };
  }

  depth(symbol: string, limit = 12) {
    const b = this.book(symbol);
    return { bids: b.bids.depth(limit), asks: b.asks.depth(limit) };
  }

  /** Canonical fingerprint of market state; equal hashes mean identical state. */
  stateHash(): string {
    const parts: string[] = [];
    for (const s of this.symbols) {
      const p = this.pending(s);
      parts.push(s, ...p.bids.map((o) => `${o.id}:${o.price}:${o.remaining}`), "|", ...p.asks.map((o) => `${o.id}:${o.price}:${o.remaining}`));
    }
    for (const o of this.orders.values()) parts.push(`${o.id}${o.status}${o.filled}`);
    for (const t of this.trades) parts.push(`${t.id}:${t.price}:${t.quantity}:${t.buyOrderId}:${t.sellOrderId}:${t.timestamp}`);
    return fnv1a(parts.join(","));
  }

  /**
   * Rebuild a fresh exchange by re-applying the command events (creations and
   * cancels) up to and including event seq `upTo`. Recorded trade events are checked
   * against the regenerated ones so any divergence is reported.
   */
  static replay(symbols: string[], events: ExchangeEvent[], upTo = Infinity): { exchange: Exchange; mismatches: number } {
    const ex = new Exchange(symbols);
    let mismatches = 0;
    for (const e of events) {
      if (e.seq > upTo) break;
      if (e.kind === "ORDER_CREATED") {
        const r = ex.submit(e.input, e.ts);
        if (r.order.id !== e.orderId) mismatches++;
      } else if (e.kind === "ORDER_CANCELLED") {
        ex.cancel(e.orderId, e.ts);
      } else {
        const t = ex.trades.find((x) => x.id === e.trade.id);
        if (!t || t.price !== e.trade.price || t.quantity !== e.trade.quantity || t.buyOrderId !== e.trade.buyOrderId || t.sellOrderId !== e.trade.sellOrderId) mismatches++;
      }
    }
    return { exchange: ex, mismatches };
  }
}

function now() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function fnv1a(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
