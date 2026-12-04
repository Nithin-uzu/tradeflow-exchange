import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Exchange, OrderValidationError, type ExchangeEvent, type OrderInput } from "@/lib/engine";
import { SYMBOLS, instrument, randomOrder, sampleOrders } from "@/lib/market";

const KEY = "tradeflow:v1:events";

export type LoadState = { status: "loading" } | { status: "ready" } | { status: "error"; message: string };

function seeded(): Exchange {
  const ex = new Exchange(SYMBOLS);
  const base = Date.now() - 60_000;
  sampleOrders().forEach((o, i) => ex.submit(o, base + i * 250));
  return ex;
}

export function midPrice(ex: Exchange, symbol: string) {
  const b = ex.book(symbol);
  const bid = b.bids.bestPrice();
  const ask = b.asks.bestPrice();
  if (bid != null && ask != null) return Math.round((bid + ask) / 2);
  const last = [...ex.trades].reverse().find((t) => t.symbol === symbol);
  return last?.price ?? bid ?? ask ?? instrument(symbol).ref;
}

export function useExchange() {
  const ref = useRef<Exchange>(new Exchange(SYMBOLS));
  const [version, setVersion] = useState(0);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const persist = useCallback(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ref.current.events));
    } catch {
      toast.error("Could not save to browser storage", { description: "Storage may be full. Reset the exchange to free space." });
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const events = JSON.parse(raw) as ExchangeEvent[];
        if (!Array.isArray(events)) throw new Error("Saved data is not an event list");
        const { exchange, mismatches } = Exchange.replay(SYMBOLS, events);
        if (mismatches > 0) throw new Error(`Replay found ${mismatches} inconsistent events`);
        ref.current = exchange;
      } else {
        ref.current = seeded();
        localStorage.setItem(KEY, JSON.stringify(ref.current.events));
      }
      setLoad({ status: "ready" });
      bump();
    } catch (e) {
      setLoad({ status: "error", message: e instanceof Error ? e.message : "Unknown error" });
    }
  }, [bump]);

  const submit = useCallback(
    (input: OrderInput) => {
      try {
        const r = ref.current.submit(input, Date.now());
        persist();
        bump();
        return r;
      } catch (e) {
        if (e instanceof OrderValidationError) throw e;
        throw new OrderValidationError("Order failed: " + (e instanceof Error ? e.message : "unknown"));
      }
    },
    [persist, bump],
  );

  const cancel = useCallback(
    (id: string) => {
      ref.current.cancel(id, Date.now());
      persist();
      bump();
    },
    [persist, bump],
  );

  const reset = useCallback(
    (withSamples: boolean) => {
      ref.current = withSamples ? seeded() : new Exchange(SYMBOLS);
      persist();
      setLoad({ status: "ready" });
      bump();
    },
    [persist, bump],
  );

  /** Replace live state with a full replay of the event log. */
  const rebuild = useCallback(() => {
    const before = ref.current.stateHash();
    const { exchange, mismatches } = Exchange.replay(SYMBOLS, ref.current.events);
    const after = exchange.stateHash();
    ref.current = exchange;
    bump();
    return { before, after, mismatches };
  }, [bump]);

  // Demo mode: random flow around the mid price of a random instrument
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (!demo || load.status !== "ready") return;
    const id = setInterval(() => {
      const ex = ref.current;
      const s = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]!;
      ex.submit(randomOrder(s, midPrice(ex, s)), Date.now());
      if (Math.random() < 0.1) {
        const p = ex.pending(s);
        const victim = [...p.bids, ...p.asks].find((o) => o.trader !== "you");
        if (victim) ex.cancel(victim.id, Date.now());
      }
      persist();
      bump();
    }, 450);
    return () => clearInterval(id);
  }, [demo, load.status, persist, bump]);

  return { exchange: ref.current, version, load, submit, cancel, reset, rebuild, demo, setDemo };
}
