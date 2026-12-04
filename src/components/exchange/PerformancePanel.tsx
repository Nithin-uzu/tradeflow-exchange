import { useState } from "react";
import { Gauge, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Exchange, type Metrics } from "@/lib/engine";
import { INSTRUMENTS, fmtQty, randomOrder } from "@/lib/market";
import { Panel } from "./Panel";

interface Bench { orders: number; trades: number; ms: number; resting: number }

export function PerformancePanel({ metrics, events }: { metrics: Metrics; events: number }) {
  const [bench, setBench] = useState<Bench | null>(null);
  const [running, setRunning] = useState(false);
  const avgUs = metrics.ordersProcessed ? (metrics.totalProcessingMs / metrics.ordersProcessed) * 1000 : 0;
  const rate = metrics.totalProcessingMs > 0 ? metrics.ordersProcessed / (metrics.totalProcessingMs / 1000) : 0;

  const run = () => {
    setRunning(true);
    setTimeout(() => {
      const inst = INSTRUMENTS[0]!;
      const ex = new Exchange([inst.symbol]);
      const N = 50_000;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const orders = Array.from({ length: N }, () => randomOrder(inst.symbol, inst.ref, rnd));
      const t0 = performance.now();
      for (let i = 0; i < N; i++) ex.submit(orders[i]!, i);
      const ms = performance.now() - t0;
      const p = ex.pending(inst.symbol);
      setBench({ orders: N, trades: ex.trades.length, ms, resting: p.bids.length + p.asks.length });
      setRunning(false);
    }, 30);
  };

  const stat = (k: string, v: string) => (
    <div className="rounded border border-border bg-muted/30 p-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="font-mono text-lg">{v}</div>
    </div>
  );

  return (
    <Panel title="Engine performance">
      <div className="space-y-3 p-3">
        <div className="grid grid-cols-2 gap-2">
          {stat("Orders processed", fmtQty(metrics.ordersProcessed))}
          {stat("Executions", fmtQty(metrics.executions))}
          {stat("Cancels", fmtQty(metrics.cancels))}
          {stat("Events logged", fmtQty(events))}
          {stat("Avg latency", `${avgUs.toFixed(1)} µs`)}
          {stat("Throughput", `${fmtQty(Math.round(rate))}/s`)}
        </div>
        <div className="rounded border border-border p-2 text-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Stress test on an isolated book (does not change your market)</span>
            <Button size="sm" variant="secondary" onClick={run} disabled={running}>
              {running ? <Loader2 className="size-4 animate-spin" /> : <Gauge className="size-4" />} {running ? "Running…" : "Run 50k orders"}
            </Button>
          </div>
          {bench ? (
            <div className="grid grid-cols-2 gap-1 font-mono">
              <span className="text-muted-foreground">Elapsed</span><span className="text-right">{bench.ms.toFixed(1)} ms</span>
              <span className="text-muted-foreground">Speed</span><span className="text-right text-bid">{fmtQty(Math.round(bench.orders / (bench.ms / 1000)))} orders/s</span>
              <span className="text-muted-foreground">Trades</span><span className="text-right">{fmtQty(bench.trades)}</span>
              <span className="text-muted-foreground">Resting after</span><span className="text-right">{fmtQty(bench.resting)}</span>
            </div>
          ) : !running && <p className="text-muted-foreground">No stress test run yet.</p>}
        </div>
      </div>
    </Panel>
  );
}
