import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, AlertTriangle, Loader2, Trash2, Database } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useExchange } from "@/hooks/use-exchange";
import { INSTRUMENTS, fmtPrice } from "@/lib/market";
import { cn } from "@/lib/utils";
import { OrderForm } from "@/components/exchange/OrderForm";
import { OrderBookPanel } from "@/components/exchange/OrderBookPanel";
import { MarketHeader } from "@/components/exchange/MarketHeader";
import { EventLog, PendingOrders, TradeHistory } from "@/components/exchange/Tables";
import { ReplayPanel } from "@/components/exchange/ReplayPanel";
import { PerformancePanel } from "@/components/exchange/PerformancePanel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TradeFlow – Electronic Securities & Commodity Exchange" },
      { name: "description", content: "Simulated high-throughput exchange with price-time priority matching, order book, trade history and event replay." },
      { property: "og:title", content: "TradeFlow – Electronic Exchange Simulator" },
      { property: "og:description", content: "Price-time priority matching engine with live order book and deterministic event replay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { exchange, version, load, submit, cancel, reset, rebuild, demo, setDemo } = useExchange();
  const [symbol, setSymbol] = useState(INSTRUMENTS[0]!.symbol);

  const view = useMemo(() => {
    void version;
    const book = exchange.book(symbol);
    const lastBy = new Map<string, number>();
    for (const t of exchange.trades) lastBy.set(t.symbol, t.price);
    return {
      depth: exchange.depth(symbol, 12),
      pending: exchange.pending(symbol),
      trades: exchange.trades.filter((t) => t.symbol === symbol),
      events: exchange.events.slice(),
      bestBid: book.bids.bestPrice(),
      bestAsk: book.asks.bestPrice(),
      lastBy,
      metrics: { ...exchange.metrics },
      hash: exchange.stateHash(),
    };
  }, [exchange, version, symbol]);

  if (load.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Replaying saved market events…
      </div>
    );
  }
  if (load.status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-lg border border-ask/40 bg-card p-6 text-center">
          <AlertTriangle className="mx-auto size-8 text-ask" />
          <h1 className="mt-3 text-lg font-semibold">Saved market data could not be loaded</h1>
          <p className="mt-1 text-sm text-muted-foreground">{load.message}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={() => reset(true)}>Start fresh with sample orders</Button>
            <Button variant="outline" onClick={() => reset(false)}>Start empty</Button>
          </div>
        </div>
      </div>
    );
  }

  const last = view.trades.at(-1)?.price ?? null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded bg-primary text-primary-foreground"><Activity className="size-5" /></div>
            <div>
              <div className="text-sm font-bold tracking-tight">TradeFlow</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Electronic Securities & Commodity Exchange · Simulated</div>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch id="demo" checked={demo} onCheckedChange={setDemo} />
              <Label htmlFor="demo" className="text-xs">Demo mode {demo && <span className="ml-1 inline-block size-2 animate-pulse rounded-full bg-bid" />}</Label>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline"><Trash2 className="size-4" /> Reset</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset the exchange?</AlertDialogTitle>
                  <AlertDialogDescription>All orders, trades and the event log saved in this browser will be erased.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep data</AlertDialogCancel>
                  <AlertDialogAction onClick={() => { setDemo(false); reset(false); }}>Reset to empty</AlertDialogAction>
                  <AlertDialogAction onClick={() => { setDemo(false); reset(true); }}><Database className="size-4" /> Reset with sample orders</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1600px] gap-1 overflow-x-auto px-4 pb-2">
          {INSTRUMENTS.map((i) => {
            const p = view.lastBy.get(i.symbol);
            return (
              <button key={i.symbol} onClick={() => setSymbol(i.symbol)} aria-pressed={symbol === i.symbol}
                className={cn("shrink-0 rounded border px-3 py-1.5 text-left transition-colors", symbol === i.symbol ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}>
                <div className="text-xs font-semibold">{i.symbol}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{fmtPrice(p ?? null)}</div>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-3 p-3 lg:grid-cols-[280px_minmax(0,1fr)_300px]">
        <div className="space-y-3">
          <OrderForm symbol={symbol} bestBid={view.bestBid} bestAsk={view.bestAsk} onSubmit={submit} />
          <PerformancePanel metrics={view.metrics} events={view.events.length} />
        </div>
        <div className="min-w-0 space-y-3">
          <MarketHeader symbol={symbol} trades={view.trades} bestBid={view.bestBid} bestAsk={view.bestAsk} />
          <section className="rounded-lg border border-border bg-card">
            <Tabs defaultValue="pending">
              <TabsList className="m-2">
                <TabsTrigger value="pending">Pending orders</TabsTrigger>
                <TabsTrigger value="trades">Trade history</TabsTrigger>
                <TabsTrigger value="events">Event log</TabsTrigger>
                <TabsTrigger value="replay">Replay</TabsTrigger>
              </TabsList>
              <TabsContent value="pending"><PendingOrders bids={view.pending.bids} asks={view.pending.asks} onCancel={cancel} /></TabsContent>
              <TabsContent value="trades"><TradeHistory trades={view.trades} /></TabsContent>
              <TabsContent value="events"><EventLog events={view.events} /></TabsContent>
              <TabsContent value="replay"><ReplayPanel events={view.events} symbol={symbol} liveHash={view.hash} onRebuild={rebuild} /></TabsContent>
            </Tabs>
          </section>
        </div>
        <OrderBookPanel bids={view.depth.bids} asks={view.depth.asks} last={last} />
      </main>
    </div>
  );
}
