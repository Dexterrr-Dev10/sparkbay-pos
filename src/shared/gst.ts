import type {
  DiscountType,
  OrderItemInput,
  ServiceItem,
  TaxMode,
  VehicleType,
} from './types';

export const VEHICLE_TYPES: Array<{
  id: VehicleType;
  label: string;
  shortLabel: string;
  examples: string;
}> = [
  {
    id: 'hatchback',
    label: 'Hatchback',
    shortLabel: 'Hatch',
    examples: 'Swift, i20, Baleno',
  },
  {
    id: 'sedan',
    label: 'Sedan',
    shortLabel: 'Sedan',
    examples: 'City, Dzire, Verna',
  },
  {
    id: 'suv',
    label: 'SUV / MUV',
    shortLabel: 'SUV',
    examples: 'Creta, Nexon, Innova',
  },
  {
    id: 'truck',
    label: 'Truck / Luxury',
    shortLabel: 'Truck / Lux',
    examples: 'Fortuner, Hilux, BMW/Audi',
  },
];

export const SERVICE_CATEGORIES = [
  'Exterior Wash',
  'Interior & Deep Clean',
  'Detailing & Coating',
  'Combo Packages',
  'Add-Ons',
] as const;

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(round2(value));
}

export function getServicePriceForVehicle(
  service: Pick<
    ServiceItem,
    'priceHatchback' | 'priceSedan' | 'priceSuv' | 'priceTruck'
  >,
  vehicleType: VehicleType
): number {
  switch (vehicleType) {
    case 'hatchback':
      return service.priceHatchback;
    case 'sedan':
      return service.priceSedan;
    case 'suv':
      return service.priceSuv;
    case 'truck':
      return service.priceTruck;
  }
}

export interface CalculatedLineItem extends OrderItemInput {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  lineTotal: number;
}

export interface CalculatedOrderTotals {
  items: CalculatedLineItem[];
  rawCatalogTotal: number;
  discountAmount: number;
  subtotalTaxable: number;
  cgstAmount: number;
  sgstAmount: number;
  totalGst: number;
  preRoundTotal: number;
  roundOffAmount: number;
  grandTotal: number;
}

export function calculateOrderTotals(params: {
  items: OrderItemInput[];
  taxMode: TaxMode;
  gstEnabled?: boolean;
  discountType?: DiscountType;
  discountValue?: number;
  autoRoundOff?: boolean;
}): CalculatedOrderTotals {
  const {
    items,
    taxMode,
    gstEnabled = true,
    discountType = 'flat',
    discountValue = 0,
    autoRoundOff = false,
  } = params;

  const normalizedItems = items.map((item) => ({
    ...item,
    quantity: Math.max(1, Math.floor(item.quantity || 1)),
    unitPrice: Math.max(0, Number(item.unitPrice) || 0),
    gstRate: gstEnabled ? Math.max(0, Number(item.gstRate) || 0) : 0,
  }));

  const rawBases = normalizedItems.map((i) => round2(i.unitPrice * i.quantity));
  const rawCatalogTotal = round2(rawBases.reduce((sum, v) => sum + v, 0));

  let discountAmount = 0;
  if (rawCatalogTotal > 0 && discountValue > 0) {
    if (discountType === 'percent') {
      const clampedPct = Math.min(100, Math.max(0, discountValue));
      discountAmount = round2((rawCatalogTotal * clampedPct) / 100);
    } else {
      discountAmount = round2(Math.min(rawCatalogTotal, Math.max(0, discountValue)));
    }
  }

  let allocatedDiscount = 0;
  const calculatedItems: CalculatedLineItem[] = normalizedItems.map((item, idx) => {
    const rawBase = rawBases[idx];
    let itemDiscount = 0;

    if (discountAmount > 0 && rawCatalogTotal > 0) {
      if (idx === normalizedItems.length - 1) {
        itemDiscount = round2(discountAmount - allocatedDiscount);
      } else {
        itemDiscount = round2((rawBase / rawCatalogTotal) * discountAmount);
        allocatedDiscount = round2(allocatedDiscount + itemDiscount);
      }
    }

    const netBase = Math.max(0, round2(rawBase - itemDiscount));
    const halfRate = item.gstRate / 2;

    if (taxMode === 'exclusive') {
      const taxableAmount = netBase;
      const cgstAmount = round2((taxableAmount * halfRate) / 100);
      const sgstAmount = round2((taxableAmount * halfRate) / 100);
      const lineTotal = round2(taxableAmount + cgstAmount + sgstAmount);
      return {
        ...item,
        taxableAmount,
        cgstAmount,
        sgstAmount,
        lineTotal,
      };
    }

    // Inclusive GST: netBase includes GST; extract taxable value while keeping CGST === SGST
    const divisor = 1 + item.gstRate / 100;
    const estTaxable = divisor > 0 ? netBase / divisor : netBase;
    const estGst = Math.max(0, netBase - estTaxable);
    const cgstAmount = round2(estGst / 2);
    const sgstAmount = cgstAmount;
    const taxableAmount = round2(netBase - cgstAmount - sgstAmount);
    const lineTotal = round2(taxableAmount + cgstAmount + sgstAmount);

    return {
      ...item,
      taxableAmount,
      cgstAmount,
      sgstAmount,
      lineTotal,
    };
  });

  const subtotalTaxable = round2(
    calculatedItems.reduce((sum, item) => sum + item.taxableAmount, 0)
  );
  const cgstAmount = round2(
    calculatedItems.reduce((sum, item) => sum + item.cgstAmount, 0)
  );
  const sgstAmount = round2(
    calculatedItems.reduce((sum, item) => sum + item.sgstAmount, 0)
  );
  const totalGst = round2(cgstAmount + sgstAmount);
  const preRoundTotal = round2(subtotalTaxable + totalGst);

  const grandTotal = autoRoundOff ? Math.round(preRoundTotal) : preRoundTotal;
  const roundOffAmount = round2(grandTotal - preRoundTotal);

  return {
    items: calculatedItems,
    rawCatalogTotal,
    discountAmount,
    subtotalTaxable,
    cgstAmount,
    sgstAmount,
    totalGst,
    preRoundTotal,
    roundOffAmount,
    grandTotal,
  };
}
