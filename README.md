# TradeFlow Exchange

Create a complete, professional, responsive web application named TradeFlow – High-Throughput Electronic Securities and Commodity Exchange.

The application must simulate an electronic trading exchange. It must not use real money or require real financial market APIs.

Required functionality:

1. Trading dashboard with selected commodity, current price, buy/sell activity and market statistics.

2. Buy and sell order forms with quantity, price and market/limit order selection.

3. Functional order-matching engine using strict price-time priority.

4. Support partial order execution and remaining quantities.

5. Order book showing pending buy and sell orders, sorted by price and time.

6. Trade history showing executed trades, prices, quantities and timestamps.

7. Allow users to cancel pending orders.

8. Event log recording order creation, cancellation and trade execution in chronological sequence.

9. Event replay feature that reconstructs the exact market state from recorded events.

10. Performance panel showing processed orders, execution count and processing speed.

Technical requirements:

- Implement deterministic price-time priority.

- Use efficient data structures for pending orders.

- Ensure every trade is recorded consistently.

- Replay must reproduce the same final market state.

- Persist data using localStorage.

- Include realistic sample orders and demo mode.

- Every button and form must work.

- Include loading, empty and error states.

- Use React and TypeScript.

- Use a professional dark financial trading interface.

- Do not create fake buttons or nonfunctional features.

First implement and test the core matching engine. Then build the user interface around it. Do not sacrifice functionality for appearance.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4c523f99-793e-42ec-8de5-27e9d052688c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
