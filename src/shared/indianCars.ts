import type { VehicleType } from './types';

export interface CarModelEntry {
  name: string;
  vehicleType: VehicleType;
}

export interface CarBrandEntry {
  make: string;
  popular?: boolean;
  models: CarModelEntry[];
}

export interface FlattenedCarOption {
  make: string;
  model: string;
  fullName: string;
  vehicleType: VehicleType;
}

export const INDIAN_CAR_BRANDS: CarBrandEntry[] = [
  {
    make: 'Maruti Suzuki',
    popular: true,
    models: [
      { name: 'Alto 800', vehicleType: 'hatchback' },
      { name: 'Alto K10', vehicleType: 'hatchback' },
      { name: 'S-Presso', vehicleType: 'hatchback' },
      { name: 'WagonR', vehicleType: 'hatchback' },
      { name: 'Celerio', vehicleType: 'hatchback' },
      { name: 'Swift', vehicleType: 'hatchback' },
      { name: 'Ignis', vehicleType: 'hatchback' },
      { name: 'Baleno', vehicleType: 'hatchback' },
      { name: 'Ritz', vehicleType: 'hatchback' },
      { name: 'Dzire', vehicleType: 'sedan' },
      { name: 'Ciaz', vehicleType: 'sedan' },
      { name: 'SX4', vehicleType: 'sedan' },
      { name: 'Fronx', vehicleType: 'suv' },
      { name: 'Brezza', vehicleType: 'suv' },
      { name: 'Grand Vitara', vehicleType: 'suv' },
      { name: 'Victoris', vehicleType: 'suv' },
      { name: 'e-Vitara', vehicleType: 'suv' },
      { name: 'Jimny', vehicleType: 'suv' },
      { name: 'Ertiga', vehicleType: 'suv' },
      { name: 'XL6', vehicleType: 'suv' },
      { name: 'Invicto', vehicleType: 'suv' },
      { name: 'Eeco', vehicleType: 'suv' },
      { name: 'S-Cross', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Hyundai',
    popular: true,
    models: [
      { name: 'Santro', vehicleType: 'hatchback' },
      { name: 'Eon', vehicleType: 'hatchback' },
      { name: 'Grand i10', vehicleType: 'hatchback' },
      { name: 'Grand i10 Nios', vehicleType: 'hatchback' },
      { name: 'i20', vehicleType: 'hatchback' },
      { name: 'i20 N Line', vehicleType: 'hatchback' },
      { name: 'Aura', vehicleType: 'sedan' },
      { name: 'Xcent', vehicleType: 'sedan' },
      { name: 'Verna', vehicleType: 'sedan' },
      { name: 'Elantra', vehicleType: 'sedan' },
      { name: 'Exter', vehicleType: 'suv' },
      { name: 'Venue', vehicleType: 'suv' },
      { name: 'Venue N Line', vehicleType: 'suv' },
      { name: 'Creta', vehicleType: 'suv' },
      { name: 'Creta N Line', vehicleType: 'suv' },
      { name: 'Creta Electric', vehicleType: 'suv' },
      { name: 'Alcazar', vehicleType: 'suv' },
      { name: 'Tucson', vehicleType: 'suv' },
      { name: 'Kona Electric', vehicleType: 'suv' },
      { name: 'Ioniq 5', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Tata Motors',
    popular: true,
    models: [
      { name: 'Nano', vehicleType: 'hatchback' },
      { name: 'Indica', vehicleType: 'hatchback' },
      { name: 'Tiago', vehicleType: 'hatchback' },
      { name: 'Tiago EV', vehicleType: 'hatchback' },
      { name: 'Tiago NRG', vehicleType: 'hatchback' },
      { name: 'Altroz', vehicleType: 'hatchback' },
      { name: 'Altroz Racer', vehicleType: 'hatchback' },
      { name: 'Tigor', vehicleType: 'sedan' },
      { name: 'Tigor EV', vehicleType: 'sedan' },
      { name: 'Zest', vehicleType: 'sedan' },
      { name: 'Indigo', vehicleType: 'sedan' },
      { name: 'Punch', vehicleType: 'suv' },
      { name: 'Punch EV', vehicleType: 'suv' },
      { name: 'Nexon', vehicleType: 'suv' },
      { name: 'Nexon EV', vehicleType: 'suv' },
      { name: 'Curvv', vehicleType: 'suv' },
      { name: 'Curvv EV', vehicleType: 'suv' },
      { name: 'Harrier', vehicleType: 'suv' },
      { name: 'Harrier EV', vehicleType: 'suv' },
      { name: 'Safari', vehicleType: 'suv' },
      { name: 'Sierra', vehicleType: 'suv' },
      { name: 'Hexa', vehicleType: 'suv' },
      { name: 'Sumo', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Mahindra',
    popular: true,
    models: [
      { name: 'KUV100 NXT', vehicleType: 'hatchback' },
      { name: 'Verito', vehicleType: 'sedan' },
      { name: 'XUV 3XO', vehicleType: 'suv' },
      { name: 'XUV300', vehicleType: 'suv' },
      { name: 'XUV400 EV', vehicleType: 'suv' },
      { name: 'BE 6', vehicleType: 'suv' },
      { name: 'XEV 9e', vehicleType: 'suv' },
      { name: 'XEV 9S', vehicleType: 'suv' },
      { name: 'Thar', vehicleType: 'suv' },
      { name: 'Thar Roxx', vehicleType: 'suv' },
      { name: 'Bolero', vehicleType: 'suv' },
      { name: 'Bolero Neo', vehicleType: 'suv' },
      { name: 'Bolero Neo Plus', vehicleType: 'suv' },
      { name: 'Scorpio Classic', vehicleType: 'suv' },
      { name: 'Scorpio-N', vehicleType: 'suv' },
      { name: 'XUV500', vehicleType: 'suv' },
      { name: 'XUV700', vehicleType: 'suv' },
      { name: 'Marazzo', vehicleType: 'suv' },
      { name: 'Alturas G4', vehicleType: 'truck' },
      { name: 'Bolero Pik-Up', vehicleType: 'truck' },
      { name: 'Bolero Camper', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Toyota',
    popular: true,
    models: [
      { name: 'Glanza', vehicleType: 'hatchback' },
      { name: 'Etios Liva', vehicleType: 'hatchback' },
      { name: 'Etios', vehicleType: 'sedan' },
      { name: 'Yaris', vehicleType: 'sedan' },
      { name: 'Corolla Altis', vehicleType: 'sedan' },
      { name: 'Camry', vehicleType: 'truck' },
      { name: 'Urban Cruiser Taisor', vehicleType: 'suv' },
      { name: 'Urban Cruiser Hyryder', vehicleType: 'suv' },
      { name: 'Rumion', vehicleType: 'suv' },
      { name: 'Innova', vehicleType: 'suv' },
      { name: 'Innova Crysta', vehicleType: 'suv' },
      { name: 'Innova Hycross', vehicleType: 'suv' },
      { name: 'Fortuner', vehicleType: 'truck' },
      { name: 'Fortuner Legender', vehicleType: 'truck' },
      { name: 'Hilux', vehicleType: 'truck' },
      { name: 'Vellfire', vehicleType: 'truck' },
      { name: 'Land Cruiser LC300', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Kia',
    popular: true,
    models: [
      { name: 'Sonet', vehicleType: 'suv' },
      { name: 'Syros', vehicleType: 'suv' },
      { name: 'Seltos', vehicleType: 'suv' },
      { name: 'Carens', vehicleType: 'suv' },
      { name: 'Carens Clavis', vehicleType: 'suv' },
      { name: 'EV6', vehicleType: 'truck' },
      { name: 'Carnival', vehicleType: 'truck' },
      { name: 'EV9', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Honda',
    popular: true,
    models: [
      { name: 'Brio', vehicleType: 'hatchback' },
      { name: 'Jazz', vehicleType: 'hatchback' },
      { name: 'Amaze', vehicleType: 'sedan' },
      { name: 'City', vehicleType: 'sedan' },
      { name: 'City e:HEV', vehicleType: 'sedan' },
      { name: 'Civic', vehicleType: 'sedan' },
      { name: 'Accord', vehicleType: 'truck' },
      { name: 'WR-V', vehicleType: 'suv' },
      { name: 'Elevate', vehicleType: 'suv' },
      { name: 'BR-V', vehicleType: 'suv' },
      { name: 'CR-V', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Skoda',
    popular: true,
    models: [
      { name: 'Fabia', vehicleType: 'hatchback' },
      { name: 'Rapid', vehicleType: 'sedan' },
      { name: 'Slavia', vehicleType: 'sedan' },
      { name: 'Octavia', vehicleType: 'sedan' },
      { name: 'Superb', vehicleType: 'truck' },
      { name: 'Kylaq', vehicleType: 'suv' },
      { name: 'Kushaq', vehicleType: 'suv' },
      { name: 'Kodiaq', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Volkswagen',
    popular: true,
    models: [
      { name: 'Polo', vehicleType: 'hatchback' },
      { name: 'Golf GTI', vehicleType: 'hatchback' },
      { name: 'Ameo', vehicleType: 'sedan' },
      { name: 'Vento', vehicleType: 'sedan' },
      { name: 'Virtus', vehicleType: 'sedan' },
      { name: 'Jetta', vehicleType: 'sedan' },
      { name: 'Passat', vehicleType: 'truck' },
      { name: 'Taigun', vehicleType: 'suv' },
      { name: 'Tiguan', vehicleType: 'truck' },
      { name: 'Tiguan R-Line', vehicleType: 'truck' },
    ],
  },
  {
    make: 'MG Motor',
    popular: true,
    models: [
      { name: 'Comet EV', vehicleType: 'hatchback' },
      { name: 'Windsor EV', vehicleType: 'suv' },
      { name: 'Astor', vehicleType: 'suv' },
      { name: 'ZS EV', vehicleType: 'suv' },
      { name: 'Hector', vehicleType: 'suv' },
      { name: 'Hector Plus', vehicleType: 'suv' },
      { name: 'Gloster', vehicleType: 'truck' },
      { name: 'Majestor', vehicleType: 'truck' },
      { name: 'Cyberster', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Renault',
    models: [
      { name: 'Kwid', vehicleType: 'hatchback' },
      { name: 'Pulse', vehicleType: 'hatchback' },
      { name: 'Scala', vehicleType: 'sedan' },
      { name: 'Triber', vehicleType: 'suv' },
      { name: 'Kiger', vehicleType: 'suv' },
      { name: 'Duster', vehicleType: 'suv' },
      { name: 'Lodgy', vehicleType: 'suv' },
      { name: 'Captur', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Nissan',
    models: [
      { name: 'Micra', vehicleType: 'hatchback' },
      { name: 'Sunny', vehicleType: 'sedan' },
      { name: 'Magnite', vehicleType: 'suv' },
      { name: 'Kicks', vehicleType: 'suv' },
      { name: 'Terrano', vehicleType: 'suv' },
      { name: 'X-Trail', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Citroen',
    models: [
      { name: 'C3', vehicleType: 'hatchback' },
      { name: 'eC3', vehicleType: 'hatchback' },
      { name: 'Basalt', vehicleType: 'suv' },
      { name: 'Aircross', vehicleType: 'suv' },
      { name: 'C5 Aircross', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Jeep',
    models: [
      { name: 'Compass', vehicleType: 'suv' },
      { name: 'Meridian', vehicleType: 'suv' },
      { name: 'Wrangler', vehicleType: 'truck' },
      { name: 'Grand Cherokee', vehicleType: 'truck' },
    ],
  },
  {
    make: 'BYD',
    models: [
      { name: 'Seal', vehicleType: 'sedan' },
      { name: 'Atto 3', vehicleType: 'suv' },
      { name: 'eMAX 7', vehicleType: 'suv' },
      { name: 'e6', vehicleType: 'suv' },
      { name: 'Sealion 7', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Force Motors',
    models: [
      { name: 'Gurkha 3-Door', vehicleType: 'suv' },
      { name: 'Gurkha 5-Door', vehicleType: 'suv' },
      { name: 'Trax Cruiser', vehicleType: 'truck' },
      { name: 'Urbania', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Isuzu',
    models: [
      { name: 'D-Max V-Cross', vehicleType: 'truck' },
      { name: 'D-Max Hi-Lander', vehicleType: 'truck' },
      { name: 'D-Max S-CAB', vehicleType: 'truck' },
      { name: 'mu-X', vehicleType: 'truck' },
    ],
  },
  {
    make: 'VinFast',
    models: [
      { name: 'VF 6', vehicleType: 'suv' },
      { name: 'VF 7', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Tesla',
    models: [
      { name: 'Model 3', vehicleType: 'truck' },
      { name: 'Model Y', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Mercedes-Benz',
    models: [
      { name: 'A-Class Limousine', vehicleType: 'truck' },
      { name: 'C-Class', vehicleType: 'truck' },
      { name: 'E-Class', vehicleType: 'truck' },
      { name: 'S-Class', vehicleType: 'truck' },
      { name: 'Maybach S-Class', vehicleType: 'truck' },
      { name: 'GLA', vehicleType: 'truck' },
      { name: 'GLB', vehicleType: 'truck' },
      { name: 'GLC', vehicleType: 'truck' },
      { name: 'GLE', vehicleType: 'truck' },
      { name: 'GLS', vehicleType: 'truck' },
      { name: 'Maybach GLS', vehicleType: 'truck' },
      { name: 'G-Class (G-Wagon)', vehicleType: 'truck' },
      { name: 'EQA', vehicleType: 'truck' },
      { name: 'EQB', vehicleType: 'truck' },
      { name: 'EQE SUV', vehicleType: 'truck' },
      { name: 'EQS', vehicleType: 'truck' },
      { name: 'AMG GT', vehicleType: 'truck' },
    ],
  },
  {
    make: 'BMW',
    models: [
      { name: '2 Series Gran Coupe', vehicleType: 'truck' },
      { name: '3 Series', vehicleType: 'truck' },
      { name: '3 Series Gran Limousine', vehicleType: 'truck' },
      { name: '5 Series', vehicleType: 'truck' },
      { name: '7 Series', vehicleType: 'truck' },
      { name: 'M340i', vehicleType: 'truck' },
      { name: 'M4', vehicleType: 'truck' },
      { name: 'M5', vehicleType: 'truck' },
      { name: 'X1', vehicleType: 'truck' },
      { name: 'X3', vehicleType: 'truck' },
      { name: 'X5', vehicleType: 'truck' },
      { name: 'X7', vehicleType: 'truck' },
      { name: 'XM', vehicleType: 'truck' },
      { name: 'iX1', vehicleType: 'truck' },
      { name: 'i4', vehicleType: 'truck' },
      { name: 'i5', vehicleType: 'truck' },
      { name: 'i7', vehicleType: 'truck' },
      { name: 'iX', vehicleType: 'truck' },
      { name: 'Z4', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Audi',
    models: [
      { name: 'A4', vehicleType: 'truck' },
      { name: 'A6', vehicleType: 'truck' },
      { name: 'A8 L', vehicleType: 'truck' },
      { name: 'S5 Sportback', vehicleType: 'truck' },
      { name: 'Q3', vehicleType: 'truck' },
      { name: 'Q3 Sportback', vehicleType: 'truck' },
      { name: 'Q5', vehicleType: 'truck' },
      { name: 'Q7', vehicleType: 'truck' },
      { name: 'Q8', vehicleType: 'truck' },
      { name: 'RS Q8', vehicleType: 'truck' },
      { name: 'Q8 e-tron', vehicleType: 'truck' },
      { name: 'e-tron GT', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Volvo',
    models: [
      { name: 'EX30', vehicleType: 'truck' },
      { name: 'XC40 Recharge / EX40', vehicleType: 'truck' },
      { name: 'C40 Recharge / EC40', vehicleType: 'truck' },
      { name: 'XC60', vehicleType: 'truck' },
      { name: 'XC90', vehicleType: 'truck' },
      { name: 'S90', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Lexus',
    models: [
      { name: 'ES 300h', vehicleType: 'truck' },
      { name: 'NX 350h', vehicleType: 'truck' },
      { name: 'RX 350h / 500h', vehicleType: 'truck' },
      { name: 'LM 350h', vehicleType: 'truck' },
      { name: 'LX 500d', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Land Rover',
    models: [
      { name: 'Range Rover Evoque', vehicleType: 'truck' },
      { name: 'Range Rover Velar', vehicleType: 'truck' },
      { name: 'Range Rover Sport', vehicleType: 'truck' },
      { name: 'Range Rover', vehicleType: 'truck' },
      { name: 'Discovery Sport', vehicleType: 'truck' },
      { name: 'Discovery', vehicleType: 'truck' },
      { name: 'Defender 90', vehicleType: 'truck' },
      { name: 'Defender 110', vehicleType: 'truck' },
      { name: 'Defender 130', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Jaguar',
    models: [
      { name: 'XE', vehicleType: 'truck' },
      { name: 'XF', vehicleType: 'truck' },
      { name: 'F-Pace', vehicleType: 'truck' },
      { name: 'I-Pace', vehicleType: 'truck' },
      { name: 'F-Type', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Porsche',
    models: [
      { name: 'Macan', vehicleType: 'truck' },
      { name: 'Macan Electric', vehicleType: 'truck' },
      { name: 'Cayenne', vehicleType: 'truck' },
      { name: 'Cayenne Coupe', vehicleType: 'truck' },
      { name: 'Panamera', vehicleType: 'truck' },
      { name: 'Taycan', vehicleType: 'truck' },
      { name: '911', vehicleType: 'truck' },
      { name: '718 Boxster / Cayman', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Mini',
    models: [
      { name: 'Cooper 3-Door', vehicleType: 'truck' },
      { name: 'Cooper 5-Door', vehicleType: 'truck' },
      { name: 'Cooper SE Electric', vehicleType: 'truck' },
      { name: 'Countryman', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Rolls-Royce',
    models: [
      { name: 'Ghost', vehicleType: 'truck' },
      { name: 'Phantom', vehicleType: 'truck' },
      { name: 'Cullinan', vehicleType: 'truck' },
      { name: 'Spectre', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Bentley',
    models: [
      { name: 'Flying Spur', vehicleType: 'truck' },
      { name: 'Continental GT', vehicleType: 'truck' },
      { name: 'Bentayga', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Lamborghini',
    models: [
      { name: 'Urus', vehicleType: 'truck' },
      { name: 'Huracan', vehicleType: 'truck' },
      { name: 'Revuelto', vehicleType: 'truck' },
      { name: 'Temerario', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Ferrari',
    models: [
      { name: 'Roma', vehicleType: 'truck' },
      { name: '296 GTB', vehicleType: 'truck' },
      { name: 'Purosangue', vehicleType: 'truck' },
      { name: 'SF90', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Maserati',
    models: [
      { name: 'Grecale', vehicleType: 'truck' },
      { name: 'Levante', vehicleType: 'truck' },
      { name: 'Ghibli', vehicleType: 'truck' },
      { name: 'Quattroporte', vehicleType: 'truck' },
      { name: 'GranTurismo', vehicleType: 'truck' },
      { name: 'MC20', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Aston Martin',
    models: [
      { name: 'Vantage', vehicleType: 'truck' },
      { name: 'DB12', vehicleType: 'truck' },
      { name: 'DBX707', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Ford (On-Road India)',
    models: [
      { name: 'Figo', vehicleType: 'hatchback' },
      { name: 'Freestyle', vehicleType: 'hatchback' },
      { name: 'Aspire', vehicleType: 'sedan' },
      { name: 'Fiesta', vehicleType: 'sedan' },
      { name: 'Ikon', vehicleType: 'sedan' },
      { name: 'EcoSport', vehicleType: 'suv' },
      { name: 'Endeavour', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Chevrolet (On-Road India)',
    models: [
      { name: 'Spark', vehicleType: 'hatchback' },
      { name: 'Beat', vehicleType: 'hatchback' },
      { name: 'Sail U-VA', vehicleType: 'hatchback' },
      { name: 'Sail', vehicleType: 'sedan' },
      { name: 'Cruze', vehicleType: 'sedan' },
      { name: 'Enjoy', vehicleType: 'suv' },
      { name: 'Tavera', vehicleType: 'suv' },
      { name: 'Captiva', vehicleType: 'suv' },
      { name: 'Trailblazer', vehicleType: 'truck' },
    ],
  },
  {
    make: 'Fiat (On-Road India)',
    models: [
      { name: 'Palio', vehicleType: 'hatchback' },
      { name: 'Punto', vehicleType: 'hatchback' },
      { name: 'Avventura', vehicleType: 'hatchback' },
      { name: 'Linea', vehicleType: 'sedan' },
    ],
  },
  {
    make: 'Datsun (On-Road India)',
    models: [
      { name: 'redi-GO', vehicleType: 'hatchback' },
      { name: 'GO', vehicleType: 'hatchback' },
      { name: 'GO+', vehicleType: 'suv' },
    ],
  },
  {
    make: 'Mitsubishi (On-Road India)',
    models: [
      { name: 'Lancer', vehicleType: 'sedan' },
      { name: 'Cedia', vehicleType: 'sedan' },
      { name: 'Outlander', vehicleType: 'suv' },
      { name: 'Pajero Sport', vehicleType: 'truck' },
      { name: 'Montero', vehicleType: 'truck' },
    ],
  },
];

export const ALL_INDIAN_CAR_OPTIONS: FlattenedCarOption[] = INDIAN_CAR_BRANDS.flatMap(
  (brand) =>
    brand.models.map((m) => {
      const cleanMake = brand.make.replace(/\s*\(On-Road India\)$/, '');
      return {
        make: brand.make,
        model: m.name,
        fullName: `${cleanMake} ${m.name}`,
        vehicleType: m.vehicleType,
      };
    })
);

export function searchIndianCars(query: string, makeFilter?: string): FlattenedCarOption[] {
  const q = query.trim().toLowerCase();
  const base = makeFilter
    ? ALL_INDIAN_CAR_OPTIONS.filter((c) => c.make === makeFilter)
    : ALL_INDIAN_CAR_OPTIONS;

  if (!q) {
    return base.slice(0, 40);
  }

  return base
    .filter(
      (c) =>
        c.model.toLowerCase().includes(q) ||
        c.make.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q)
    )
    .slice(0, 30);
}
