export type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

export interface Toggle { id: string; on: boolean }
export interface Colors { bg?: string; ink?: string; accent?: string; soft?: string }

export interface Settings {
  user_id: string
  store_name: string
  logo: string | null
  colors: Colors
  monthly_goal: number | null
  min_margin: number
  launch_date: string | null
  channels: string[]
  regions: string[]
  modules: Toggle[]
  cards: Toggle[]
  hidden_alerts: string[]
  ref_method: string | null
}
export interface Commission { id: string; name: string; pct: number; fixed: number; kind: 'always' | 'gateway'; active: boolean; sort: number }
export interface Warranty { id: string; name: string; days: number; sort: number }
export interface Product { id: string; name: string; note: string; archived: boolean; sort: number; created_at?: string }
export interface Variant {
  id: string; product_id: string; name: string; price: number; cost: number; tax: number
  ali_shipping: number; packaging: number; ali_link: string; photo_url: string; sort: number
}
export interface Customer { id: string; name: string; email: string; phone: string; region: string; marketing: boolean; notes: string; created_at?: string }
export interface Coupon { id: string; code: string; pct: number; active: boolean; created_at?: string }
export type OrderStatus = 'pagado' | 'comprado' | 'en_camino' | 'entregado' | 'garantia' | 'reembolso' | 'cancelado'
export interface Order {
  id: string; number: number; date: string
  product_id: string | null; variant_id: string | null; product_name: string; variant_name: string
  qty: number; unit_price: number; unit_cost: number
  coupon_id: string | null; coupon_code: string; total: number
  method_id: string | null; method_name: string; commission: number
  customer_id: string | null; customer_name: string; region: string; channel: string; note: string
  status: OrderStatus
  ali_order: string; ali_cost: number | null; tracking: string; tracking_url: string
  delivered_on: string | null; refund: number | null; created_at?: string
}
export interface OrderEvent { id: string; order_id: string; status: string; note: string; at: string }
export interface FixedCost { id: string; name: string; amount: number; frequency: 'monthly' | 'yearly'; active: boolean }
export interface AdSpend { id: string; date: string; platform: string; campaign: string; amount: number; note: string }
export interface Scenario { id: string; name: string; data: SimInput; created_at?: string }

export interface SimInput {
  price: number; unitCost: number; couponPct: number; couponShare: number
  commissionPct: number; commissionFixed: number; fixed: number; ads: number; units: number
}

export interface Tables {
  commissions: Commission[]; warranties: Warranty[]; products: Product[]; variants: Variant[]
  customers: Customer[]; coupons: Coupon[]; orders: Order[]; order_events: OrderEvent[]
  fixed_costs: FixedCost[]; ad_spend: AdSpend[]; scenarios: Scenario[]
}
export type TableName = keyof Tables
export type Row<T extends TableName> = Tables[T][number]
export interface Data extends Tables { settings: Settings }

export const TABLES: TableName[] = ['commissions', 'warranties', 'products', 'variants', 'customers', 'coupons',
  'orders', 'order_events', 'fixed_costs', 'ad_spend', 'scenarios']
