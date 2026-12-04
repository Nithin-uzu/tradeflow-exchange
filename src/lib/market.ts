import type { OrderInput } from "./engine";

export interface Instrument {
  symbol: string;
  name: string;
  unit: string;
  /** reference price in cents */
  ref: number;
  kind: "Commodity" | "Security";
}

export const INSTRUMENTS: Instrument[] = [
  { symbol: "GOLD", name: "Gold Spot", unit: "oz", ref: 235000, kind: "Commodity" },
  { symbol: "CRUDE", name: "WTI Crude Oil", unit: "bbl", ref: 7850, kind: "Commodity" },
  { symbol: "SILVER", name: "Silver Spot", unit: "oz", ref: 2840, kind: "Commodity" },
  { symbol: "COPPER", name: "Copper HG", unit: "lb", ref: 435, kind: "Commodity" },
  { symbol: "TFX", name: "TradeFlow Holdings", unit: "sh", ref: 14220, kind: "Security" },
];
export const SYMBOLS = INSTRUMENTS.map((i) => i.symbol);
export const instrument = (s: string) => INSTRUMENTS.find((i) => i.symbol === s) ?? INSTRUMENTS[0]!;

export const fmtPrice = (cents: number | null | undefined) =>
  cents == null ? "—" : (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtQty = (q: number) => q.toLocaleString("en-US");
export const fmtTime = (ts: number) => {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-GB", { hour12: false }) + "." + String(d.getMilliseconds()).padStart(3, "0");
};
export const toCents = (v: string) => Math.round(parseFloat(v) * 100);

const TRADERS = ["mm-alpha", "mm-beta", "fund-k", "hedge-7", "desk-3", "algo-x"];

/** Random order around a mid price; tick = ~0.05% of ref. */
export function randomOrder(symbol: string, mid: number, rnd: () => number = Math.random): OrderInput {
  const inst = instrument(symbol);
  const tick = Math.max(1, Math.round(inst.ref * 0.0005));
  const side = rnd() < 0.5 ? "buy" : "sell";
  const market = rnd() < 0.12;
  const offset = Math.floor(rnd() * 8) - 2; // mostly passive, sometimes crossing
  const price = Math.max(1, side === "buy" ? mid - offset * tick : mid + offset * tick);
  const quantity = 1 + Math.floor(rnd() * (inst.ref > 50000 ? 20 : 200));
  const trader = TRADERS[Math.floor(rnd() * TRADERS.length)]!;
  return market ? { symbol, side, type: "market", quantity, trader } : { symbol, side, type: "limit", price, quantity, trader };
}

/** Realistic resting book for every instrument (no crossing). */
export function sampleOrders(): OrderInput[] {
  const out: OrderInput[] = [];
  for (const inst of INSTRUMENTS) {
    const tick = Math.max(1, Math.round(inst.ref * 0.0005));
    for (let lvl = 1; lvl <= 6; lvl++) {
      for (let k = 0; k < 2; k++) {
        const q = (inst.ref > 50000 ? 3 : 40) * (lvl + k) + 5 * k;
        out.push({ symbol: inst.symbol, side: "buy", type: "limit", price: inst.ref - lvl * tick, quantity: q, trader: TRADERS[(lvl + k) % 6]! });
        out.push({ symbol: inst.symbol, side: "sell", type: "limit", price: inst.ref + lvl * tick, quantity: q + 2, trader: TRADERS[(lvl + k + 3) % 6]! });
      }
    }
    // a few crossing orders to create initial trades
    out.push({ symbol: inst.symbol, side: "buy", type: "market", quantity: inst.ref > 50000 ? 4 : 60, trader: "fund-k" });
    out.push({ symbol: inst.symbol, side: "sell", type: "limit", price: inst.ref - tick, quantity: inst.ref > 50000 ? 2 : 30, trader: "hedge-7" });
  }
  return out;
}
