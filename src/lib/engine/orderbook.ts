import type { BookLevel, Order, Side } from "./types";

/** FIFO queue of orders at one price. Uses a head pointer so dequeue is O(1). */
class PriceLevel {
  readonly orders: Order[] = [];
  head = 0;
  volume = 0;
  live = 0;
  constructor(readonly price: number) {}

  push(o: Order) {
    this.orders.push(o);
    this.volume += o.remaining;
    this.live++;
  }

  /** First live order (skips lazily cancelled entries). */
  peek(): Order | undefined {
    while (this.head < this.orders.length) {
      const o = this.orders[this.head];
      if (o && o.remaining > 0 && (o.status === "open" || o.status === "partial")) return o;
      this.head++;
    }
    if (this.head > 64) {
      this.orders.splice(0, this.head);
      this.head = 0;
    }
    return undefined;
  }

  *iterate(): Generator<Order> {
    for (let i = this.head; i < this.orders.length; i++) {
      const o = this.orders[i];
      if (o && o.remaining > 0 && (o.status === "open" || o.status === "partial")) yield o;
    }
  }
}

/**
 * One side of a book: a hash map price -> level for O(1) lookup, plus a price array
 * kept sorted so the best price sits at the END (O(1) access/removal of best level).
 * Bids are stored ascending, asks descending.
 */
class BookSide {
  private levels = new Map<number, PriceLevel>();
  private prices: number[] = [];
  constructor(readonly side: Side) {}

  /** true when a should sit closer to the end (better) than b */
  private better(a: number, b: number) {
    return this.side === "buy" ? a > b : a < b;
  }

  add(o: Order) {
    const price = o.price!;
    let level = this.levels.get(price);
    if (!level) {
      level = new PriceLevel(price);
      this.levels.set(price, level);
      // binary search insertion
      let lo = 0;
      let hi = this.prices.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (this.better(price, this.prices[mid]!)) lo = mid + 1;
        else hi = mid;
      }
      this.prices.splice(lo, 0, price);
    }
    level.push(o);
  }

  bestLevel(): PriceLevel | undefined {
    const p = this.prices[this.prices.length - 1];
    return p === undefined ? undefined : this.levels.get(p);
  }

  bestPrice(): number | null {
    return this.prices[this.prices.length - 1] ?? null;
  }

  /** Called after an order at this level is reduced by qty (fill or cancel). */
  reduce(price: number, qty: number, removedOrder: boolean) {
    const level = this.levels.get(price);
    if (!level) return;
    level.volume -= qty;
    if (removedOrder) level.live--;
    if (level.live <= 0) this.removeLevel(price);
  }

  private removeLevel(price: number) {
    this.levels.delete(price);
    if (this.prices[this.prices.length - 1] === price) {
      this.prices.pop();
      return;
    }
    const idx = this.prices.indexOf(price);
    if (idx >= 0) this.prices.splice(idx, 1);
  }

  depth(limit: number): BookLevel[] {
    const out: BookLevel[] = [];
    for (let i = this.prices.length - 1; i >= 0 && out.length < limit; i--) {
      const lv = this.levels.get(this.prices[i]!);
      if (lv) out.push({ price: lv.price, quantity: lv.volume, orders: lv.live });
    }
    return out;
  }

  /** All resting orders in strict price-time priority. */
  orders(): Order[] {
    const out: Order[] = [];
    for (let i = this.prices.length - 1; i >= 0; i--) {
      const lv = this.levels.get(this.prices[i]!);
      if (lv) for (const o of lv.iterate()) out.push(o);
    }
    return out;
  }

  totalVolume() {
    let v = 0;
    for (const lv of this.levels.values()) v += lv.volume;
    return v;
  }
}

export class OrderBook {
  readonly bids = new BookSide("buy");
  readonly asks = new BookSide("sell");
  constructor(readonly symbol: string) {}
  side(s: Side) {
    return s === "buy" ? this.bids : this.asks;
  }
}
