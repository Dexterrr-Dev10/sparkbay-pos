import { describe, expect, it } from 'vitest';
import {
  ALL_INDIAN_CAR_OPTIONS,
  INDIAN_CAR_BRANDS,
  searchIndianCars,
} from '../src/shared/indianCars';

describe('Indian Car Brands & Models Directory', () => {
  it('includes major Indian and luxury brands running in India', () => {
    const makes = new Set(INDIAN_CAR_BRANDS.map((b) => b.make));
    for (const expected of [
      'Maruti Suzuki',
      'Hyundai',
      'Tata Motors',
      'Mahindra',
      'Toyota',
      'Kia',
      'Honda',
      'Skoda',
      'Volkswagen',
      'MG Motor',
      'Renault',
      'Nissan',
      'Citroen',
      'Jeep',
      'BYD',
      'Mercedes-Benz',
      'BMW',
      'Audi',
      'Land Rover',
      'Porsche',
    ]) {
      expect(makes.has(expected)).toBe(true);
    }
    expect(ALL_INDIAN_CAR_OPTIONS.length).toBeGreaterThan(200);
  });

  it('searches models and resolves accurate vehicle tiers', () => {
    const creta = searchIndianCars('Creta');
    expect(creta.some((c) => c.fullName === 'Hyundai Creta' && c.vehicleType === 'suv')).toBe(true);

    const swift = searchIndianCars('Swift', 'Maruti Suzuki');
    expect(swift.some((c) => c.fullName === 'Maruti Suzuki Swift' && c.vehicleType === 'hatchback')).toBe(true);

    const dzire = searchIndianCars('Dzire');
    expect(dzire.some((c) => c.fullName === 'Maruti Suzuki Dzire' && c.vehicleType === 'sedan')).toBe(true);

    const defender = searchIndianCars('Defender');
    expect(defender.some((c) => c.make === 'Land Rover' && c.vehicleType === 'truck')).toBe(true);
  });
});
