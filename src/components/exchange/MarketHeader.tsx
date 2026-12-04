import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Trade } from "@/lib/engine";
import { fmtPrice, fmtQty, fmtTime, instrument } from "@/lib/market";
import { cn } from "@/lib/utils";
import { Empty, Panel } from "./Panel";

export function MarketHeader({ symbol, trades, bestBid, bestAsk }: { symbol: string; trades: Trade[]; bestBid: number | null; bestAsk: number | null }) {
  const inst = instrument(symbol);
  const last = trades.at(-1)?.price ?? null;
  const first = trades[0]?.price ?? inst.ref;
  const change = last != null ? last - first : 0;
  const pct = first ? (change / first) * 100 : 0;
  const high = trades.length ? Math.max(...trades.map((t) => t.price)) : null;
  const low = trades.length ? Math.min(...trades.map((t) => t.price)) : null;
  const vol = trades.reduce((s, t) => s + t.quantity, 0);
  const buyVol = trades.filter((t) => t.aggressorSide === "buy").reduce((s, t) => s + t.quantity, 0);
  const buyPct = vol ? (buyVol / vol) * 100 : 50;
  const vwap = vol ? trades.reduce((s, t) => s + t.price * t.quantity, 0) / vol : null;
  const data = trades.slice(-150).map((t) => ({ id: t.id, ts: t.timestamp, p: t.price / 100 }));
  const up = change >= 0;

  const stats: [string, string][] = [
    ["Best bid", fmtPrice(bestBid)],
    ["Best ask", fmtPrice(bestAsk)],
    ["High", fmtPrice(high)],
    ["Low", fmtPrice(low)],
    ["VWAP", fmtPrice(vwap == null ? null : Math.round(vwap))],
    ["Volume", fmtQty(vol)],
    ["Trades", fmtQty(trades.length)],
  ];

  return (
    <Panel title={<span>{inst.kind} · {inst.name}</span>}>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 px-3 pt-3">
        <div>
          <div className="text-xs text-muted-foreground">{symbol} / USD per {inst.unit}</div>
          <div className="font-mono text-3xl font-semibold">{fmtPrice(last)}</div>
        </div>
        <div className={cn("pb-1 font-mono text-sm", up ? "text-bid" : "text-ask")}>
          {up ? "+" : ""}{fmtPrice(change)} ({up ? "+" : ""}{pct.toFixed(2)}%)
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-4 lg:grid-cols-7">
        {stats.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div>
            <div className="truncate font-mono text-sm">{v}</div>
          </div>
        ))}
      </div>
      <div className="px-3">
        <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider">
          <span className="text-bid">Buy-initiated {buyPct.toFixed(0)}%</span>
          <span className="text-ask">Sell-initiated {(100 - buyPct).toFixed(0)}%</span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-ask">
          <div className="bg-bid" style={{ width: `${buyPct}%` }} />
        </div>
      </div>
      <div className="h-56 px-1 py-3">
        {data.length < 2 ? (
          <Empty>Not enough trades yet to chart. Place crossing orders or turn on demo mode.</Empty>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="pf" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="ts" tickFormatter={(t: number) => fmtTime(t).slice(0, 8)} stroke="var(--muted-foreground)" fontSize={10} minTickGap={40} />
              <YAxis domain={["auto", "auto"]} stroke="var(--muted-foreground)" fontSize={10} width={64} tickFormatter={(v: number) => v.toFixed(2)} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", fontSize: 12 }} labelFormatter={(t) => fmtTime(Number(t))} formatter={(v) => [Number(v).toFixed(2), "Price"]} />
              <Area type="stepAfter" dataKey="p" stroke="var(--primary)" fill="url(#pf)" strokeWidth={1.5} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  );
}
