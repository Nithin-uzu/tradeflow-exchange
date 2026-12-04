import { describe, expect, it } from "vitest";
import { Exchange, OrderValidationError } from "@/lib/engine";

const S = "GOLD";
const mk = () => new Exchange([S]);

describe("matching engine", () => {
  it("gives priority to better price, then earlier time", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 101, quantity: 5 }, 1);
    const a = ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 5 }, 2).order;
    const b = ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 5 }, 3).order;
    const { trades } = ex.submit({ symbol: S, side: "buy", type: "limit", price: 101, quantity: 7 }, 4);
    expect(trades.map((t) => [t.sellOrderId, t.price, t.quantity])).toEqual([
      [a.id, 100, 5],
      [b.id, 100, 2],
    ]);
    expect(b.remaining).toBe(3);
    expect(b.status).toBe("partial");
  });

  it("orders the book by price then time", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "buy", type: "limit", price: 99, quantity: 1 }, 1);
    ex.submit({ symbol: S, side: "buy", type: "limit", price: 100, quantity: 1 }, 2);
    ex.submit({ symbol: S, side: "buy", type: "limit", price: 99, quantity: 1 }, 3);
    expect(ex.pending(S).bids.map((o) => o.id)).toEqual(["O2", "O1", "O3"]);
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 105, quantity: 1 }, 4);
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 103, quantity: 1 }, 5);
    expect(ex.pending(S).asks.map((o) => o.id)).toEqual(["O5", "O4"]);
  });

  it("trades at the resting order's price", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "buy", type: "limit", price: 105, quantity: 2 }, 1);
    const { trades } = ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 2 }, 2);
    expect(trades[0]?.price).toBe(105);
  });

  it("rests the unfilled part of a limit order", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 3 }, 1);
    const { order } = ex.submit({ symbol: S, side: "buy", type: "limit", price: 100, quantity: 10 }, 2);
    expect(order.filled).toBe(3);
    expect(order.remaining).toBe(7);
    expect(ex.depth(S).bids).toEqual([{ price: 100, quantity: 7, orders: 1 }]);
    expect(ex.depth(S).asks).toEqual([]);
  });

  it("market orders sweep levels and expire the rest", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 2 }, 1);
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 110, quantity: 2 }, 2);
    const { order, trades } = ex.submit({ symbol: S, side: "buy", type: "market", quantity: 5 }, 3);
    expect(trades.map((t) => t.price)).toEqual([100, 110]);
    expect(order.status).toBe("expired");
    expect(order.remaining).toBe(1);
    expect(ex.pending(S).bids).toEqual([]);
  });

  it("cancelled orders never trade and leave the book", () => {
    const ex = mk();
    const a = ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 5 }, 1).order;
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 5 }, 2);
    ex.cancel(a.id, 3);
    expect(ex.depth(S).asks).toEqual([{ price: 100, quantity: 5, orders: 1 }]);
    const { trades } = ex.submit({ symbol: S, side: "buy", type: "market", quantity: 5 }, 4);
    expect(trades[0]?.sellOrderId).toBe("O2");
    expect(() => ex.cancel(a.id, 5)).toThrow(OrderValidationError);
  });

  it("rejects invalid orders without recording events", () => {
    const ex = mk();
    expect(() => ex.submit({ symbol: S, side: "buy", type: "limit", quantity: 0, price: 1 }, 1)).toThrow();
    expect(() => ex.submit({ symbol: S, side: "buy", type: "limit", quantity: 1 }, 1)).toThrow();
    expect(ex.events).toHaveLength(0);
  });

  it("records every trade as an event", () => {
    const ex = mk();
    ex.submit({ symbol: S, side: "sell", type: "limit", price: 100, quantity: 5 }, 1);
    ex.submit({ symbol: S, side: "buy", type: "market", quantity: 3 }, 2);
    ex.cancel("O1", 3);
    expect(ex.events.map((e) => e.kind)).toEqual(["ORDER_CREATED", "ORDER_CREATED", "TRADE_EXECUTED", "ORDER_CANCELLED"]);
    expect(ex.events.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
  });

  it("replay reproduces the exact final state", () => {
    const ex = mk();
    let r = 12345;
    const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 2000; i++) {
      if (i % 7 === 0) {
        const open = ex.pending(S).bids[0];
        if (open) ex.cancel(open.id, i);
        continue;
      }
      ex.submit(
        { symbol: S, side: rnd() < 0.5 ? "buy" : "sell", type: rnd() < 0.15 ? "market" : "limit", price: 950 + Math.floor(rnd() * 100), quantity: 1 + Math.floor(rnd() * 50) },
        i,
      );
    }
    const { exchange, mismatches } = Exchange.replay([S], ex.events);
    expect(mismatches).toBe(0);
    expect(exchange.stateHash()).toBe(ex.stateHash());
    expect(exchange.trades.length).toBe(ex.trades.length);
  });
});
