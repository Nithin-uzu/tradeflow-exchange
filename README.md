# TradeFlow Exchange
### High-Throughput Electronic Securities & Commodity Exchange

**TradeFlow** is a browser-based electronic trading exchange simulator built to demonstrate how modern securities and commodity exchanges process buy and sell orders efficiently and reliably.

The application simulates a trading environment with a matching engine, real-time order book, trade history, chronological event logging, event replay, and performance monitoring.

> **Note:** This is an educational simulation. It does not use real money, execute real financial transactions, or require external financial market APIs.

## Live Demo

- **Live Website:** To be added after Vercel deployment.
- **GitHub Repository:** https://github.com/Nithin-uzu/tradeflow-exchange

## Problem Statement

**High-Throughput Electronic Securities & Commodity Exchange**

The objective is to develop a web application that simulates an electronic trading exchange where buy and sell orders are matched according to price-time priority while maintaining accurate transaction records and reproducible market state.

## Key Features

### 1. Interactive Trading Dashboard
- Professional dark-themed trading interface.
- Five sample instruments: Gold, Crude Oil, Silver, Copper, and TFX stock.
- Live-looking market prices and trading statistics.
- Price charts and market activity indicators.

### 2. Order Management
- Place BUY and SELL orders.
- Support for Market and Limit orders.
- Quantity and price selection.
- Cancel pending orders.
- Track remaining quantities.

### 3. Matching Engine
- Deterministic price-time priority.
- Best-priced compatible orders execute first.
- FIFO execution for orders at the same price.
- Partial order execution.
- Multiple orders can be matched against a single incoming order.
- Unfilled market-order quantities are cancelled.

### 4. Order Book
- Displays pending buy and sell orders.
- Orders are arranged according to price and time priority.
- Shows order quantities and number of orders at each price level.

### 5. Trade History
- Displays executed transactions.
- Shows execution prices, quantities, and timestamps.

### 6. Event Logging and Replay
- Chronological recording of trading events.
- Records order activity, cancellations, and executions.
- Event navigation and historical market reconstruction.
- State comparison after replay to verify consistency.

### 7. Performance Monitoring
- Orders processed.
- Number of executions and cancellations.
- Average processing latency.
- Order throughput.
- Isolated 50,000-order stress-test functionality.

### 8. Data Persistence
- Uses browser localStorage for demo-state persistence.
- Preserves supported trading data across browser refreshes.

## Matching Engine Logic

TradeFlow follows these execution rules:

| Rule | Description |
|---|---|
| Price Priority | Better-priced compatible orders execute first. |
| Time Priority | Earlier orders execute first at the same price. |
| Buy Matching | Buy orders match against the lowest available sell price. |
| Sell Matching | Sell orders match against the highest available buy price. |
| Partial Fills | Unfilled quantities remain pending for limit orders. |
| Market Orders | Execute against available opposite-side orders; cancel any unfilled remainder. |
| Cancellation | Cancelled orders cannot execute afterward. |
| Event Replay | Reconstructs market state from the recorded event sequence. |

## Technology Stack

- **Frontend:** React
- **Language:** TypeScript
- **Build Tool:** Vite
- **Application Framework:** TanStack Start
- **Styling:** Tailwind CSS
- **Testing:** Vitest

## Performance Test

One observed run of the isolated 50,000-order stress test reported:

| Metric | Result |
|---|---:|
| Orders submitted | 50,000 |
| Execution time | 115.4 ms |
| Reported throughput | 433,276 orders/second |
| Trades generated | 31,093 |

These are results from the application's simulated stress-test environment. Actual performance depends on the hardware and runtime environment.

## Screenshots

Screenshots of the application will be included here:

- Trading dashboard
- Order book and pending orders
- Trade history and event log
- Event replay interface
- Performance and stress-test panel

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/Nithin-uzu/tradeflow-exchange.git
```

Navigate to the project directory:

```bash
cd tradeflow-exchange
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

### Build for Production

```bash
npm run build
```

### Run Tests

```bash
npm test
```

### Run Code Quality Checks

```bash
npm run lint
```

## Project Objective

TradeFlow demonstrates the fundamental concepts behind electronic trading systems, including:

- Efficient order matching.
- Deterministic execution.
- Fair price-time priority.
- Reliable transaction recording.
- Reproducible market-state reconstruction.
- Performance measurement under simulated workloads.

The project prioritizes correctness, functionality, transparency, and performance over purely visual presentation.

---

**Built for the Bid2Build Competition**

**Problem:** High-Throughput Electronic Securities & Commodity Exchange

**Repository:** https://github.com/Nithin-uzu/tradeflow-exchange
