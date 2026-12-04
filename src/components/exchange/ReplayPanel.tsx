import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Exchange, type ExchangeEvent } from "@/lib/engine";
import { SYMBOLS, fmtPrice, fmtQty } from "@/lib/market";
import { describeEvent } from "./Tables";
import { Empty } from "./Panel";

export function ReplayPanel({ events, symbol, liveHash, onRebuild }: { events: ExchangeEvent[]; symbol: string; liveHash: string; onRebuild: () => { before: string; after: string; mismatches: number } }) {
  const total = events.length;
  const [pos, setPos] = useState<number | null>(null);
  const at = Math.min(pos ?? total, total);
  const snap = useMemo(() => {
    try {
      const upTo = at === 0 ? 0 : events[at - 1]!.seq;
      const { exchange, mismatches } = Exchange.replay(SYMBOLS, events, upTo);
      const d = exchange.depth(symbol, 5);
      const trades = exchange.trades.filter((t) => t.symbol === symbol);
      return { ok: true as const, d, trades: trades.length, last: trades.at(-1)?.price ?? null, hash: exchange.stateHash(), mismatches, pending: Object.values(exchange.pending(symbol)).reduce((s, a) => s + a.length, 0) };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Replay failed" };
    }
  }, [events, at, symbol]);

  if (total === 0) return <Empty>The event log is empty. Place an order to start recording.</Empty>;
  const ev = at > 0 ? events[at - 1] : undefined;

  return (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="outline" className="size-8" aria-label="Go to start" onClick={() => setPos(0)}><ChevronFirst className="size-4" /></Button>
        <Button size="icon" variant="outline" className="size-8" aria-label="Step back" onClick={() => setPos(Math.max(0, at - 1))}><ChevronLeft className="size-4" /></Button>
        <Button size="icon" variant="outline" className="size-8" aria-label="Step forward" onClick={() => setPos(Math.min(total, at + 1))}><ChevronRight className="size-4" /></Button>
        <Button size="icon" variant="outline" className="size-8" aria-label="Go to latest" onClick={() => setPos(null)}><ChevronLast className="size-4" /></Button>
        <span className="font-mono text-xs text-muted-foreground">event {at} / {total}</span>
        <Button size="sm" className="ml-auto" onClick={() => {
          const r = onRebuild();
          if (r.before === r.after && r.mismatches === 0) toast.success(`Live state rebuilt from ${total} events — state hash ${r.after} matches exactly`);
          else toast.error(`Replay diverged: ${r.before} → ${r.after} (${r.mismatches} mismatches)`);
        }}>
          <RotateCcw className="size-4" /> Rebuild live state from log
        </Button>
      </div>
      <Slider min={0} max={total} step={1} value={[at]} onValueChange={(v) => setPos(v[0] === total ? null : (v[0] ?? 0))} aria-label="Replay position" />
      <div className="rounded border border-border bg-muted/30 px-3 py-2 font-mono text-xs">
        {ev ? <><span className="text-muted-foreground">#{ev.seq} {ev.kind} · </span>{describeEvent(ev)}</> : <span className="text-muted-foreground">Initial empty market</span>}
      </div>
      {!snap.ok ? (
        <p role="alert" className="text-sm text-ask">{snap.message}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          {(["bids", "asks"] as const).map((k) => (
            <div key={k}>
              <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">{symbol} {k} at this point</div>
              {snap.d[k].length === 0 ? <div className="text-xs text-muted-foreground">empty</div> : snap.d[k].map((l) => (
                <div key={l.price} className="flex justify-between font-mono text-xs">
                  <span className={k === "bids" ? "text-bid" : "text-ask"}>{fmtPrice(l.price)}</span><span>{fmtQty(l.quantity)}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="space-y-1 text-xs md:min-w-48">
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Last price</span><span className="font-mono">{fmtPrice(snap.last)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">{symbol} trades</span><span className="font-mono">{snap.trades}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Pending orders</span><span className="font-mono">{snap.pending}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">State hash</span><span className="font-mono">{snap.hash}</span></div>
            {at === total && (
              <div className={snap.hash === liveHash && snap.mismatches === 0 ? "text-bid" : "text-ask"}>
                {snap.hash === liveHash && snap.mismatches === 0 ? "✓ Matches live market state" : "✗ Differs from live state"}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
