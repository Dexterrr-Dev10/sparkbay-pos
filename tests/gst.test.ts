import { describe, expect, it } from 'vitest';
import {
  calculateOrderTotals,
  getServicePriceForVehicle,
} from '../src/shared/gst';

describe('Vehicle Tier Pricing & GST Calculations', () => {
  it('resolves exact price for each vehicle type', () => {
    const svc = {
      priceHatchback: 399,
      priceSedan: 499,
      priceSuv: 649,
      priceTruck: 799,
    };
    expect(getServicePriceForVehicle(svc, 'hatchback')).toBe(399);
    expect(getServicePriceForVehicle(svc, 'sedan')).toBe(499);
    expect(getServicePriceForVehicle(svc, 'suv')).toBe(649);
    expect(getServicePriceForVehicle(svc, 'truck')).toBe(799);
  });

  it('computes exclusive GST with balanced CGST and SGST', () => {
    const res = calculateOrderTotals({
      taxMode: 'exclusive',
      items: [
        {
          serviceId: 1,
          serviceName: 'Snow Foam Wash',
          category: 'Exterior Wash',
          quantity: 1,
          unitPrice: 499,
          gstRate: 18,
        },
      ],
    });

    expect(res.subtotalTaxable).toBe(499);
    expect(res.cgstAmount).toBe(44.91);
    expect(res.sgstAmount).toBe(44.91);
    expect(res.totalGst).toBe(89.82);
    expect(res.grandTotal).toBe(588.82);
  });

  it('extracts inclusive GST cleanly with CGST === SGST and no drift', () => {
    const res = calculateOrderTotals({
      taxMode: 'inclusive',
      items: [
        {
          serviceId: 2,
          serviceName: 'Complete Wash',
          category: 'Combo Packages',
          quantity: 1,
          unitPrice: 749,
          gstRate: 18,
        },
      ],
    });

    expect(res.cgstAmount).toBe(res.sgstAmount);
    expect(
      Math.round((res.subtotalTaxable + res.cgstAmount + res.sgstAmount) * 100) / 100
    ).toBe(749);
    expect(res.grandTotal).toBe(749);
  });

  it('applies percentage discount and auto round-off accurately', () => {
    const res = calculateOrderTotals({
      taxMode: 'exclusive',
      discountType: 'percent',
      discountValue: 10,
      autoRoundOff: true,
      items: [
        {
          serviceId: 1,
          serviceName: 'Foam Wash',
          category: 'Exterior Wash',
          quantity: 1,
          unitPrice: 500,
          gstRate: 18,
        },
      ],
    });

    // 500 - 10% = 450 taxable; 18% GST = 81 (40.50 CGST + 40.50 SGST) -> 531
    expect(res.discountAmount).toBe(50);
    expect(res.subtotalTaxable).toBe(450);
    expect(res.cgstAmount).toBe(40.5);
    expect(res.sgstAmount).toBe(40.5);
    expect(res.grandTotal).toBe(531);
    expect(res.roundOffAmount).toBe(0);
  });

  it('removes GST cleanly when gstEnabled is false in both modes', () => {
    const exclusiveOff = calculateOrderTotals({
      taxMode: 'exclusive',
      gstEnabled: false,
      items: [
        {
          serviceId: 1,
          serviceName: 'Snow Foam Wash',
          category: 'Exterior Wash',
          quantity: 1,
          unitPrice: 649,
          gstRate: 18,
        },
      ],
    });
    expect(exclusiveOff.subtotalTaxable).toBe(649);
    expect(exclusiveOff.cgstAmount).toBe(0);
    expect(exclusiveOff.sgstAmount).toBe(0);
    expect(exclusiveOff.totalGst).toBe(0);
    expect(exclusiveOff.grandTotal).toBe(649);

    const inclusiveOff = calculateOrderTotals({
      taxMode: 'inclusive',
      gstEnabled: false,
      discountType: 'flat',
      discountValue: 49,
      items: [
        {
          serviceId: 1,
          serviceName: 'Snow Foam Wash',
          category: 'Exterior Wash',
          quantity: 1,
          unitPrice: 649,
          gstRate: 18,
        },
      ],
    });
    expect(inclusiveOff.subtotalTaxable).toBe(600);
    expect(inclusiveOff.totalGst).toBe(0);
    expect(inclusiveOff.grandTotal).toBe(600);
  });
});
