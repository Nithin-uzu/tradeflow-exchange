export type Side = "buy" | "sell";
export type OrderType = "market" | "limit";
export type OrderStatus = "open" | "partial" | "filled" | "cancelled" | "expired";

/** Prices are integer ticks (cents) inside the engine to avoid floating-point drift. */
export interface Order {
  id: string;
  seq: number;
  symbol: string;
  side: Side;
  type: OrderType;
  price: number | null;
  quantity: number;
  remaining: number;
  filled: number;
  trader: string;
  timestamp: number;
  status: OrderStatus;
}

export interface Trade {
  id: string;
  seq: number;
  symbol: string;
  price: number;
  quantity: number;
  buyOrderId: string;
  sellOrderId: string;
  aggressorSide: Side;
  timestamp: number;
}

export interface OrderInput {
  symbol: string;
  side: Side;
  type: OrderType;
  /** Price in ticks; required for limit orders. */
  price?: number;
  quantity: number;
  trader?: string;
}

export type ExchangeEvent =
  | { seq: number; ts: number; kind: "ORDER_CREATED"; orderId: string; input: OrderInput }
  | { seq: number; ts: number; kind: "ORDER_CANCELLED"; orderId: string; remaining: number }
  | { seq: number; ts: number; kind: "TRADE_EXECUTED"; trade: Trade };

export interface BookLevel {
  price: number;
  quantity: number;
  orders: number;
}
