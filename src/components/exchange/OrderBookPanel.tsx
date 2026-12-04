import type { BookLevel } from "@/lib/engine";
import { fmtPrice, fmtQty } from "@/lib/market";
import { Empty, Panel } from "./Panel";

export function OrderBookPanel({ bids, asks, last }: { bids: BookLevel[]; asks: BookLevel[]; last: number | null }) {
  const max = Math.max(1, ...bids.map((b) => b.quantity), ...asks.map((a) => a.quantity));
  const spread = bids[0] && asks[0] ? asks[0].price - bids[0].price : null;
  const Row = ({ l, side }: { l: BookLevel; side: "bid" | "ask" }) => (
    <div className="relative grid grid-cols-3 px-3 py-0.5 font-mono text-xs">
      <div className={side === "bid" ? "absolute inset-y-0 right-0 bg-bid/15" : "absolute inset-y-0 right-0 bg-ask/15"} style={{ width: `${(l.quantity / max) * 100}%` }} />
      <span className={side === "bid" ? "relative text-bid" : "relative text-ask"}>{fmtPrice(l.price)}</span>
      <span className="relative text-right">{fmtQty(l.quantity)}</span>
      <span className="relative text-right text-muted-foreground">{l.orders}</span>
    </div>
  );
  return (
    <Panel title="Order book">
      <div className="grid grid-cols-3 px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>Price</span><span className="text-right">Qty</span><span className="text-right">Orders</span>
      </div>
      <div className="flex min-h-40 flex-col justify-end">
        {asks.length === 0 ? <Empty>No sell orders</Empty> : [...asks].reverse().map((l) => <Row key={l.price} l={l} side="ask" />)}
      </div>
      <div className="my-1 flex items-center justify-between border-y border-border bg-muted/40 px-3 py-1.5">
        <span className="font-mono text-base font-semibold">{fmtPrice(last)}</span>
        <span className="text-xs text-muted-foreground">Spread {spread == null ? "—" : fmtPrice(spread)}</span>
      </div>
      <div className="min-h-40">
        {bids.length === 0 ? <Empty>No buy orders</Empty> : bids.map((l) => <Row key={l.price} l={l} side="bid" />)}
      </div>
    </Panel>
  );
}
