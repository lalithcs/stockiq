// Stock types
export interface Stock {
  id?: number;
  symbol: string;
  company_name: string;
  sector?: string;
  market_cap?: string;
}

export interface PortfolioHolding extends Stock {
  quantity: number;
  buy_price: number;
  buy_date: string;
  current_price?: number;
  current_value?: number;
  gain_loss?: number;
  gain_loss_percent?: number;
}

export interface WatchlistStock extends Stock {
  added_at?: string;
}

export interface PriceCache {
  symbol: string;
  price: number;
  change: number;
  change_percent: number;
  volume: number;
  last_updated?: string;
}

export interface PriceAlert {
  id?: number;
  symbol: string;
  target_price: number;
  condition: 'above' | 'below';
  triggered?: number;
  created_at?: string;
}

export interface StockData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  previousClose?: number;
  open?: number;
  dayHigh?: number;
  dayLow?: number;
}
