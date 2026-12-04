import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExchangeEvent, Order, Trade } from "@/lib/engine";
import { fmtPrice, fmtQty, fmtTime } from "@/lib/market";
import { cn } from "@/lib/utils";
import { Empty } from "./Panel";

const th = "sticky top-0 bg-card px-3 py-1.5 text-left text-[10px] font-medium uppercase tracking-wider text-muted-foreground";
const td = "px-3 py-1 font-mono text-xs whitespace-nowrap";

export function PendingOrders({ bids, asks, onCancel }: { bids: Order[]; asks: Order[]; onCancel: (id: string) => void }) {
  const [mine, setMine] = useState(false);
  const rows = [...bids.map((o, i) => ({ o, rank: i + 1 })), ...asks.map((o, i) => ({ o, rank: i + 1 }))].filter((r) => !mine || r.o.trader === "you");
  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-2 text-xs">
        <span className="text-muted-foreground">{rows.length} pending · buys then sells, in price-time priority</span>
        <Button size="sm" variant={mine ? "secondary" : "outline"} className="ml-auto h-7 text-xs" onClick={() => setMine((m) => !m)}>
          {mine ? "Showing my orders" : "Show only mine"}
        </Button>
      </div>
      {rows.length === 0 ? (
        <Empty>{mine ? "You have no pending orders for this instrument." : "No pending orders. The book is empty."}</Empty>
      ) : (
        <div className="max-h-80 overflow-auto">
          <table className="w-full">
            <thead><tr><th className={th}>#</th><th className={th}>Order</th><th className={th}>Side</th><th className={th}>Price</th><th className={th}>Remaining</th><th className={th}>Trader</th><th className={th}>Time</th><th className={th}></th></tr></thead>
            <tbody>
              {rows.map(({ o, rank }) => (
                <tr key={o.id} className="border-t border-border/50 hover:bg-muted/30">
                  <td className={cn(td, "text-muted-foreground")}>{rank}</td>
                  <td className={td}>{o.id}</td>
                  <td className={cn(td, o.side === "buy" ? "text-bid" : "text-ask")}>{o.side.toUpperCase()}</td>
                  <td className={td}>{fmtPrice(o.price)}</td>
                  <td className={td}>{fmtQty(o.remaining)}<span className="text-muted-foreground">/{fmtQty(o.quantity)}</span>{o.status === "partial" && <span className="ml-1 text-warning">partial</span>}</td>
                  <td className={cn(td, o.trader === "you" && "text-primary")}>{o.trader}</td>
                  <td className={cn(td, "text-muted-foreground")}>{fmtTime(o.timestamp)}</td>
                  <td className="px-2 py-0.5 text-right">
                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-muted-foreground hover:text-ask" aria-label={`Cancel ${o.id}`}
                      onClick={() => { try { onCancel(o.id); toast.success(`${o.id} cancelled`); } catch (e) { toast.error(e instanceof Error ? e.message : "Cancel failed"); } }}>
                      <X className="size-3" /> Cancel
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function TradeHistory({ trades }: { trades: Trade[] }) {
  const rows = trades.slice(-300).reverse();
  if (rows.length === 0) return <Empty>No trades executed yet for this instrument.</Empty>;
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full">
        <thead><tr><th className={th}>Trade</th><th className={th}>Time</th><th className={th}>Price</th><th className={th}>Qty</th><th className={th}>Aggressor</th><th className={th}>Buy order</th><th className={th}>Sell order</th></tr></thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-border/50">
              <td className={td}>{t.id}</td>
              <td className={cn(td, "text-muted-foreground")}>{fmtTime(t.timestamp)}</td>
              <td className={cn(td, t.aggressorSide === "buy" ? "text-bid" : "text-ask")}>{fmtPrice(t.price)}</td>
              <td className={td}>{fmtQty(t.quantity)}</td>
              <td className={td}>{t.aggressorSide}</td>
              <td className={td}>{t.buyOrderId}</td>
              <td className={td}>{t.sellOrderId}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {trades.length > 300 && <p className="px-3 py-2 text-xs text-muted-foreground">Showing latest 300 of {fmtQty(trades.length)} trades.</p>}
    </div>
  );
}

export function describeEvent(e: ExchangeEvent) {
  if (e.kind === "ORDER_CREATED") {
    const i = e.input;
    return `${e.orderId} ${i.symbol} ${i.side.toUpperCase()} ${fmtQty(i.quantity)} ${i.type === "limit" ? "@ " + fmtPrice(i.price) : "MARKET"} by ${i.trader}`;
  }
  if (e.kind === "ORDER_CANCELLED") return `${e.orderId} cancelled (${fmtQty(e.remaining)} unfilled)`;
  const t = e.trade;
  return `${t.id} ${t.symbol} ${fmtQty(t.quantity)} @ ${fmtPrice(t.price)} (buy ${t.buyOrderId} / sell ${t.sellOrderId})`;
}

const kindStyle: Record<ExchangeEvent["kind"], string> = {
  ORDER_CREATED: "text-primary",
  ORDER_CANCELLED: "text-warning",
  TRADE_EXECUTED: "text-bid",
};

export function EventLog({ events }: { events: ExchangeEvent[] }) {
  const [filter, setFilter] = useState<"all" | ExchangeEvent["kind"]>("all");
  const shown = (filter === "all" ? events : events.filter((e) => e.kind === filter)).slice(-400);
  return (
    <div>
      <div className="flex flex-wrap gap-1 px-3 py-2">
        {(["all", "ORDER_CREATED", "ORDER_CANCELLED", "TRADE_EXECUTED"] as const).map((k) => (
          <Button key={k} size="sm" variant={filter === k ? "secondary" : "ghost"} className="h-7 text-xs" onClick={() => setFilter(k)}>
            {k === "all" ? "All" : k.replace("_", " ").toLowerCase()}
          </Button>
        ))}
        <span className="ml-auto self-center text-xs text-muted-foreground">{fmtQty(events.length)} events total</span>
      </div>
      {shown.length === 0 ? <Empty>No events recorded.</Empty> : (
        <div className="max-h-80 overflow-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Seq</th><th className={th}>Time</th><th className={th}>Event</th><th className={th}>Details</th></tr></thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.seq} className="border-t border-border/50">
                  <td className={cn(td, "text-muted-foreground")}>{e.seq}</td>
                  <td className={cn(td, "text-muted-foreground")}>{fmtTime(e.ts)}</td>
                  <td className={cn(td, kindStyle[e.kind])}>{e.kind}</td>
                  <td className={td}>{describeEvent(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
