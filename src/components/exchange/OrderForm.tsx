import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { fmtPrice, fmtQty, instrument, toCents } from "@/lib/market";
import type { OrderInput, OrderType, Side, SubmitResult } from "@/lib/engine";
import { Panel } from "./Panel";

export function OrderForm({ symbol, bestBid, bestAsk, onSubmit }: { symbol: string; bestBid: number | null; bestAsk: number | null; onSubmit: (o: OrderInput) => SubmitResult }) {
  const [side, setSide] = useState<Side>("buy");
  const [type, setType] = useState<OrderType>("limit");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const inst = instrument(symbol);
  const ref = side === "buy" ? bestAsk : bestBid;
  const q = parseInt(qty, 10);
  const p = type === "limit" ? toCents(price) : ref;
  const notional = Number.isFinite(q) && p && Number.isFinite(p) ? (q * p) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d+$/.test(qty.trim()) || q <= 0) return setError("Enter a whole quantity greater than 0.");
    if (type === "limit" && (!price.trim() || !Number.isFinite(toCents(price)) || toCents(price) <= 0)) return setError("Enter a limit price greater than 0.");
    try {
      const r = onSubmit(type === "limit" ? { symbol, side, type, quantity: q, price: toCents(price), trader: "you" } : { symbol, side, type, quantity: q, trader: "you" });
      const filled = r.order.filled;
      if (r.order.status === "expired" && filled === 0) toast.warning(`Market order expired: no ${side === "buy" ? "sellers" : "buyers"} in the book`);
      else if (filled === 0) toast.success(`${r.order.id} resting: ${side} ${fmtQty(q)} @ ${fmtPrice(r.order.price)}`);
      else toast.success(`${r.order.id} ${r.order.status}: ${fmtQty(filled)}/${fmtQty(q)} filled in ${r.trades.length} trade(s)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order rejected");
    }
  };

  return (
    <Panel title={`Place order · ${symbol}`}>
      <form onSubmit={submit} className="space-y-3 p-3">
        <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1">
          {(["buy", "sell"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSide(s)} aria-pressed={side === s}
              className={cn("rounded py-1.5 text-sm font-semibold uppercase transition-colors", side === s ? (s === "buy" ? "bg-bid text-background" : "bg-ask text-background") : "text-muted-foreground hover:text-foreground")}>
              {s}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
          {(["limit", "market"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t}
              className={cn("rounded py-1 text-xs font-medium capitalize", type === t ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t}
            </button>
          ))}
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label htmlFor="price">Price (USD/{inst.unit})</Label>
            {type === "limit" && ref != null && (
              <button type="button" className="text-xs text-primary hover:underline" onClick={() => setPrice((ref / 100).toFixed(2))}>
                Use best {side === "buy" ? "ask" : "bid"}
              </button>
            )}
          </div>
          {type === "limit" ? (
            <Input id="price" inputMode="decimal" placeholder={ref != null ? (ref / 100).toFixed(2) : "0.00"} value={price} onChange={(e) => setPrice(e.target.value)} className="font-mono" />
          ) : (
            <div className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">Best available price</div>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="qty">Quantity</Label>
          <Input id="qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} className="font-mono" />
          <div className="flex gap-1">
            {[1, 10, 50, 100].map((n) => (
              <button key={n} type="button" onClick={() => setQty(String(n))} className="flex-1 rounded border border-border py-0.5 text-xs text-muted-foreground hover:text-foreground">{n}</button>
            ))}
          </div>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Est. value</span>
          <span className="font-mono text-foreground">{notional ? `$${fmtPrice(notional)}` : "—"}</span>
        </div>
        {error && <p role="alert" className="rounded border border-ask/40 bg-ask/10 px-2 py-1.5 text-xs text-ask">{error}</p>}
        <Button type="submit" className={cn("w-full font-semibold uppercase", side === "buy" ? "bg-bid text-background hover:bg-bid/90" : "bg-ask text-background hover:bg-ask/90")}>
          {side} {symbol}
        </Button>
      </form>
    </Panel>
  );
}
