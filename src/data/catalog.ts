export type ShipClass = 'small' | 'medium' | 'bulky'

export interface Product {
  id: string
  sku: string
  name: string
  priceCents: number
  unitCostCents: number
  shipClass: ShipClass
  returnRate: number
}

export type ChannelId = 'meta' | 'google' | 'tiktok' | 'email' | 'organic' | 'direct'

export interface Channel {
  id: ChannelId
  name: string
  orderShare: number
  cpaCents: number
}

// Loss-makers on purpose: the floor cushion, the wool throw and the
// planter are bulky to ship; the linen dress and the wide-leg trousers
// come back often.
export const PRODUCTS: Product[] = [
  { id: 'p01', sku: 'TEE-ORG-BLK', name: 'Organic cotton tee', priceCents: 3200, unitCostCents: 900, shipClass: 'small', returnRate: 0.03 },
  { id: 'p02', sku: 'TEE-HVY-OAT', name: 'Heavyweight pocket tee', priceCents: 3800, unitCostCents: 1150, shipClass: 'small', returnRate: 0.04 },
  { id: 'p03', sku: 'HOO-FLC-CHR', name: 'Fleece hoodie', priceCents: 7800, unitCostCents: 2600, shipClass: 'medium', returnRate: 0.05 },
  { id: 'p04', sku: 'CRW-MER-NVY', name: 'Merino crew sweater', priceCents: 8800, unitCostCents: 3300, shipClass: 'medium', returnRate: 0.06 },
  { id: 'p05', sku: 'DRS-LIN-SGE', name: 'Linen midi dress', priceCents: 8900, unitCostCents: 3100, shipClass: 'medium', returnRate: 0.3 },
  { id: 'p06', sku: 'TRS-WDL-BLK', name: 'Wide-leg trousers', priceCents: 7200, unitCostCents: 2500, shipClass: 'medium', returnRate: 0.26 },
  { id: 'p07', sku: 'SCK-WOL-3PK', name: 'Wool socks 3 pack', priceCents: 2400, unitCostCents: 650, shipClass: 'small', returnRate: 0.01 },
  { id: 'p08', sku: 'CAP-CNV-OLV', name: 'Canvas cap', priceCents: 2800, unitCostCents: 700, shipClass: 'small', returnRate: 0.02 },
  { id: 'p09', sku: 'MUG-STN-WHT', name: 'Stoneware mug', priceCents: 2200, unitCostCents: 650, shipClass: 'small', returnRate: 0.03 },
  { id: 'p10', sku: 'CND-SOY-CDR', name: 'Cedar soy candle', priceCents: 3400, unitCostCents: 800, shipClass: 'small', returnRate: 0.02 },
  { id: 'p11', sku: 'TWL-BTH-SET', name: 'Waffle bath towel set', priceCents: 5600, unitCostCents: 1900, shipClass: 'medium', returnRate: 0.04 },
  { id: 'p12', sku: 'DUV-LIN-QN', name: 'Linen duvet cover queen', priceCents: 14800, unitCostCents: 6100, shipClass: 'bulky', returnRate: 0.1 },
  { id: 'p13', sku: 'CSH-FLR-RST', name: 'Floor cushion', priceCents: 6400, unitCostCents: 2500, shipClass: 'bulky', returnRate: 0.16 },
  { id: 'p14', sku: 'THR-WOL-GRY', name: 'Wool throw blanket', priceCents: 8800, unitCostCents: 4200, shipClass: 'bulky', returnRate: 0.08 },
  { id: 'p15', sku: 'PLT-CER-LG', name: 'Large ceramic planter', priceCents: 5800, unitCostCents: 2300, shipClass: 'bulky', returnRate: 0.12 },
  { id: 'p16', sku: 'BWL-SRV-ASH', name: 'Ash serving bowl', priceCents: 4600, unitCostCents: 1500, shipClass: 'medium', returnRate: 0.03 },
  { id: 'p17', sku: 'TOT-CNV-NAT', name: 'Canvas tote', priceCents: 2600, unitCostCents: 600, shipClass: 'small', returnRate: 0.01 },
  { id: 'p18', sku: 'WAL-LTH-BRN', name: 'Leather card wallet', priceCents: 4800, unitCostCents: 1400, shipClass: 'small', returnRate: 0.02 },
  { id: 'p19', sku: 'BLT-LTH-BLK', name: 'Leather belt', priceCents: 5400, unitCostCents: 1700, shipClass: 'small', returnRate: 0.05 },
  { id: 'p20', sku: 'SNG-ACT-TRT', name: 'Acetate sunglasses', priceCents: 6800, unitCostCents: 1600, shipClass: 'small', returnRate: 0.04 },
  { id: 'p21', sku: 'BTL-STL-750', name: 'Steel water bottle', priceCents: 3000, unitCostCents: 850, shipClass: 'small', returnRate: 0.02 },
  { id: 'p22', sku: 'BNE-RIB-RST', name: 'Ribbed beanie', priceCents: 2600, unitCostCents: 650, shipClass: 'small', returnRate: 0.02 },
  { id: 'p23', sku: 'JKT-CHR-OLV', name: 'Chore jacket', priceCents: 11800, unitCostCents: 4400, shipClass: 'medium', returnRate: 0.09 },
  { id: 'p24', sku: 'PJS-FLN-SET', name: 'Flannel pajama set', priceCents: 6900, unitCostCents: 2400, shipClass: 'medium', returnRate: 0.06 },
]

export const CHANNELS: Channel[] = [
  { id: 'meta', name: 'Meta ads', orderShare: 0.3, cpaCents: 2300 },
  { id: 'google', name: 'Google ads', orderShare: 0.22, cpaCents: 1900 },
  { id: 'tiktok', name: 'TikTok ads', orderShare: 0.12, cpaCents: 2700 },
  { id: 'email', name: 'Email', orderShare: 0.12, cpaCents: 150 },
  { id: 'organic', name: 'Organic search', orderShare: 0.14, cpaCents: 0 },
  { id: 'direct', name: 'Direct', orderShare: 0.1, cpaCents: 0 },
]

export const PAID_CHANNELS: Channel[] = CHANNELS.filter((c) => c.cpaCents > 0)

export const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]))
