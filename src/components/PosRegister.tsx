import React, { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Check,
  Clock,
  CreditCard,
  Droplets,
  Key,
  Layers,
  Minus,
  Percent,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  UserCheck,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  calculateOrderTotals,
  formatINR,
  getServicePriceForVehicle,
  SERVICE_CATEGORIES,
  VEHICLE_TYPES,
} from '../shared/gst';
import {
  INDIAN_CAR_BRANDS,
  searchIndianCars,
  type FlattenedCarOption,
} from '../shared/indianCars';
import type {
  CreateOrderInput,
  CustomerRecord,
  DiscountType,
  EmployeeRecord,
  JobStatus,
  OrderItemInput,
  OrderItemRecord,
  OrderRecord,
  PaymentInput,
  ServiceItem,
  ServiceSaveInput,
  StudioSettings,
  VehicleType,
  WashBay,
} from '../shared/types';
import { getPosApi } from '../lib/api';
import { CheckoutModal } from './CheckoutModal';
import { EMPTY_SERVICE_INPUT, ServiceEditorModal } from './ServiceEditorModal';

interface CartLine extends OrderItemInput {
  localId: string;
  durationMins?: number;
}

export interface CustomerTicketPrefill {
  customer: CustomerRecord;
  repeatItems?: OrderItemRecord[];
}

const INSPECTION_PRESETS = [
  'Scratches Noted',
  'Dent Noted',
  'Windshield Chip',
  'Valuables Cleared',
  'Mats & Boot OK',
];

interface PosRegisterProps {
  services: ServiceItem[];
  bays: WashBay[];
  employees: EmployeeRecord[];
  activeQueue: OrderRecord[];
  settings: StudioSettings;
  customerPrefill?: CustomerTicketPrefill | null;
  onClearPrefill?: () => void;
  onOrderCreated: (order: OrderRecord, openReceipt: boolean) => void;
  onServiceCatalogUpdated: () => Promise<void>;
}

const CATEGORY_SHORT_LABELS: Record<string, string> = {
  All: 'All',
  'Exterior Wash': 'Exterior',
  'Interior & Deep Clean': 'Interior',
  'Detailing & Coating': 'Detailing',
  'Combo Packages': 'Combos',
  'Add-Ons': 'Add-Ons',
};

const CATEGORY_STYLE: Record<
  string,
  {
    leftAccent: string;
    pill: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'Exterior Wash': {
    leftAccent: 'border-l-sky-500',
    pill: 'bg-sky-500/12 text-sky-600 border-sky-500/25',
    icon: Droplets,
  },
  'Interior & Deep Clean': {
    leftAccent: 'border-l-emerald-500',
    pill: 'bg-emerald-500/12 text-emerald-600 border-emerald-500/25',
    icon: Wind,
  },
  'Detailing & Coating': {
    leftAccent: 'border-l-violet-500',
    pill: 'bg-violet-500/12 text-violet-600 border-violet-500/25',
    icon: ShieldCheck,
  },
  'Combo Packages': {
    leftAccent: 'border-l-amber-500',
    pill: 'bg-amber-500/12 text-amber-600 border-amber-500/25',
    icon: Layers,
  },
  'Add-Ons': {
    leftAccent: 'border-l-rose-500',
    pill: 'bg-rose-500/12 text-rose-600 border-rose-500/25',
    icon: Tag,
  },
};

const VehicleSilhouette: React.FC<{ type: VehicleType; active: boolean }> = ({
  type,
  active,
}) => {
  const stroke = active
    ? 'text-sky-500 scale-110 translate-x-0.5'
    : 'pos-text-muted opacity-70';
  if (type === 'hatchback') {
    return (
      <svg viewBox="0 0 64 26" className={`h-5 w-11 transition-transform duration-200 ${stroke}`} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 18h4l3-6.5c1-2 2.7-3.5 5.2-3.5h13.5c2.2 0 4 1.3 5.2 3.3L43 13l7 1.5c2.5.6 4 2 4 3.5H51" />
        <path d="M18 18h24" />
        <circle cx="15" cy="19" r="3.2" />
        <circle cx="47" cy="19" r="3.2" />
      </svg>
    );
  }
  if (type === 'sedan') {
    return (
      <svg viewBox="0 0 64 26" className={`h-5 w-11 transition-transform duration-200 ${stroke}`} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 18h4l3-5 5-4.8c1-.9 2.3-1.2 3.8-1.2h13c1.8 0 3.4.7 4.7 2l4.5 4 7.5 1.3c2.3.5 3.5 1.8 3.5 3.7h-4" />
        <path d="M19 18h24" />
        <circle cx="15" cy="19" r="3.2" />
        <circle cx="48" cy="19" r="3.2" />
      </svg>
    );
  }
  if (type === 'suv') {
    return (
      <svg viewBox="0 0 64 26" className={`h-5 w-11 transition-transform duration-200 ${stroke}`} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 18h4l1.5-8.5C13 7.3 14.7 6 17 6h22c2.1 0 3.7 1.2 4.5 3.3L46 13l6.5 1.2c2.2.5 3.5 1.8 3.5 3.8h-4" />
        <path d="M19 18h24" />
        <circle cx="15" cy="19" r="3.4" />
        <circle cx="48" cy="19" r="3.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 26" className={`h-5 w-11 transition-transform duration-200 ${stroke}`} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 18h4l1.5-9.5C12 6.5 13.5 5.5 16 5.5h15c1.8 0 3.2 1 4 2.8L37 12h17c1.8 0 3 1.2 3 3v3h-4" />
      <path d="M19 18h24" />
      <circle cx="15" cy="19" r="3.5" />
      <circle cx="48" cy="19" r="3.5" />
    </svg>
  );
};

export const PosRegister: React.FC<PosRegisterProps> = ({
  services,
  bays,
  employees,
  activeQueue,
  settings,
  customerPrefill,
  onClearPrefill,
  onOrderCreated,
  onServiceCatalogUpdated,
}) => {
  const [vehicleType, setVehicleType] = useState<VehicleType>('sedan');
  const [selectedMake, setSelectedMake] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerMatches, setCustomerMatches] = useState<CustomerRecord[]>([]);
  const [showMatches, setShowMatches] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedBayId, setSelectedBayId] = useState<number | null>(null);
  const [initialStatus, setInitialStatus] = useState<JobStatus>('waiting');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [technicianName, setTechnicianName] = useState('');
  const [keyTag, setKeyTag] = useState('');
  const [inspectionTags, setInspectionTags] = useState<string[]>([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('flat');
  const [discountValue, setDiscountValue] = useState<string>('');
  const [applyGst, setApplyGst] = useState<boolean>(settings.gstEnabled);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  useEffect(() => {
    setApplyGst(settings.gstEnabled);
  }, [settings.gstEnabled]);

  useEffect(() => {
    if (!customerPrefill) return;
    const { customer, repeatItems } = customerPrefill;
    setCustomerName(customer.name);
    setCustomerPhone(customer.phone);
    setVehiclePlate(customer.vehiclePlate);
    setVehicleModel(customer.vehicleModel);
    setVehicleType(customer.vehicleType);
    if (repeatItems && repeatItems.length > 0) {
      setCart(
        repeatItems.map((it, i) => {
          const svc = services.find((s) => s.id === it.serviceId);
          return {
            localId: `repeat-${Date.now()}-${i}`,
            serviceId: it.serviceId,
            serviceName: it.serviceName,
            category: it.category,
            quantity: it.quantity,
            unitPrice: svc
              ? getServicePriceForVehicle(svc, customer.vehicleType)
              : it.unitPrice,
            gstRate: svc ? svc.gstRate : it.gstRate,
            durationMins: svc?.durationMins ?? 30,
            note: it.note ?? '',
          };
        })
      );
    }
    setFeedback(
      repeatItems?.length
        ? `Loaded repeat wash for ${customer.name}`
        : `Loaded customer ${customer.name}`
    );
    const t = setTimeout(() => setFeedback(null), 3500);
    onClearPrefill?.();
    return () => clearTimeout(t);
  }, [customerPrefill, onClearPrefill, services]);

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [serviceModalData, setServiceModalData] = useState<ServiceSaveInput | null>(null);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customGst, setCustomGst] = useState('18');

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);
  const activeBays = useMemo(() => bays.filter((b) => b.isActive), [bays]);
  const activeEmployees = useMemo(() => employees.filter((e) => e.isActive), [employees]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set('All', activeServices.length);
    for (const s of activeServices) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return counts;
  }, [activeServices]);

  const occupiedBayMap = useMemo(() => {
    const map = new Map<number, OrderRecord>();
    for (const job of activeQueue) {
      if (job.bayId && (job.status === 'washing' || job.status === 'detailing')) {
        map.set(job.bayId, job);
      }
    }
    return map;
  }, [activeQueue]);

  useEffect(() => {
    const q = vehiclePlate.trim() || customerPhone.trim() || customerName.trim();
    if (q.length < 2) {
      setCustomerMatches([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await getPosApi().searchCustomers(q);
        if (!cancelled) {
          setCustomerMatches(res);
        }
      } catch {
        // Ignore lookup error while typing
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [vehiclePlate, customerPhone, customerName]);

  const filteredServices = useMemo(() => {
    return activeServices.filter((s) => {
      if (selectedCategory !== 'All' && s.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeServices, selectedCategory, searchQuery]);

  const totals = useMemo(
    () =>
      calculateOrderTotals({
        items: cart,
        taxMode: settings.taxMode,
        gstEnabled: applyGst,
        discountType,
        discountValue: Number(discountValue) || 0,
        autoRoundOff: settings.autoRoundOff,
      }),
    [cart, settings.taxMode, settings.autoRoundOff, applyGst, discountType, discountValue]
  );

  const totalEstimatedMins = useMemo(
    () => cart.reduce((sum, item) => sum + (item.durationMins ?? 0) * item.quantity, 0),
    [cart]
  );

  const handleVehicleTypeChange = (nextType: VehicleType) => {
    setVehicleType(nextType);
    setCart((prev) =>
      prev.map((line) => {
        if (!line.serviceId) return line;
        const svc = activeServices.find((s) => s.id === line.serviceId);
        if (!svc) return line;
        return {
          ...line,
          unitPrice: getServicePriceForVehicle(svc, nextType),
        };
      })
    );
  };

  const addServiceToCart = (svc: ServiceItem) => {
    const unitPrice = getServicePriceForVehicle(svc, vehicleType);
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.serviceId === svc.id);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          localId: `svc-${svc.id}-${Date.now()}`,
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice,
          gstRate: svc.gstRate,
          durationMins: svc.durationMins,
          note: '',
        },
      ];
    });
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(customPrice);
    if (!customName.trim() || Number.isNaN(price) || price < 0) return;
    setCart((prev) => [
      ...prev,
      {
        localId: `custom-${Date.now()}`,
        serviceId: null,
        serviceName: customName.trim(),
        category: 'Add-Ons',
        quantity: 1,
        unitPrice: price,
        gstRate: Number(customGst) || 0,
        durationMins: 15,
        note: '',
      },
    ]);
    setCustomName('');
    setCustomPrice('');
    setShowCustomModal(false);
  };

  const filteredCarOptions = useMemo(
    () => searchIndianCars(vehicleModel, selectedMake || undefined),
    [vehicleModel, selectedMake]
  );

  const applyCarOption = (car: FlattenedCarOption) => {
    setSelectedMake(car.make);
    setVehicleModel(car.fullName);
    handleVehicleTypeChange(car.vehicleType);
    setShowModelDropdown(false);
  };

  const applyCustomerMatch = (cust: CustomerRecord) => {
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone);
    setVehiclePlate(cust.vehiclePlate);
    setVehicleModel(cust.vehicleModel);
    handleVehicleTypeChange(cust.vehicleType);
    setShowMatches(false);
  };

  const resetTicket = () => {
    setCart([]);
    setSelectedMake('');
    setVehiclePlate('');
    setVehicleModel('');
    setCustomerName('');
    setCustomerPhone('');
    setSelectedBayId(null);
    setInitialStatus('waiting');
    setSelectedEmployeeId(null);
    setTechnicianName('');
    setKeyTag('');
    setInspectionTags([]);
    setOrderNotes('');
    setDiscountValue('');
    setApplyGst(settings.gstEnabled);
    setEditingNoteId(null);
  };

  const toggleInspectionTag = (tag: string) => {
    setInspectionTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleEmployeeSelect = (empIdStr: string) => {
    const empId = empIdStr ? Number(empIdStr) : null;
    setSelectedEmployeeId(empId);
    const emp = employees.find((m) => m.id === empId);
    setTechnicianName(emp ? emp.name : '');
  };

  const handleNewServiceSaved = async (saved: ServiceItem, addToTicket: boolean) => {
    setServiceModalData(null);
    await onServiceCatalogUpdated();
    if (addToTicket) {
      addServiceToCart(saved);
    }
    setFeedback(`Service "${saved.name}" saved to catalog`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const buildOrderPayload = (
    overrideStatus?: JobStatus,
    payments?: PaymentInput[]
  ): CreateOrderInput => ({
    customerName: customerName.trim() || 'Walk-in Customer',
    customerPhone: customerPhone.trim(),
    vehicleType,
    vehiclePlate: vehiclePlate.trim().toUpperCase() || 'WALK-IN',
    vehicleModel: vehicleModel.trim(),
    bayId: selectedBayId,
    employeeId: selectedEmployeeId,
    technicianName: technicianName.trim(),
    status: overrideStatus ?? initialStatus,
    gstEnabled: applyGst,
    taxMode: settings.taxMode,
    discountType,
    discountValue: Number(discountValue) || 0,
    keyTag: keyTag.trim().toUpperCase(),
    inspectionTags,
    notes: orderNotes.trim(),
    items: cart.map(({ localId: _l, durationMins: _d, ...rest }) => rest),
    payments,
  });

  const handleSendToQueue = async () => {
    if (cart.length === 0) return;
    try {
      setSubmitting(true);
      const nextStatus: JobStatus =
        selectedBayId && initialStatus === 'waiting'
          ? activeBays.find((b) => b.id === selectedBayId)?.bayType === 'detailing'
            ? 'detailing'
            : 'washing'
          : initialStatus;
      const created = await getPosApi().createOrder(buildOrderPayload(nextStatus));
      resetTicket();
      setFeedback(`Ticket ${created.ticketNumber} sent to Bay Queue`);
      setTimeout(() => setFeedback(null), 3500);
      onOrderCreated(created, false);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCheckout = async (
    payments: PaymentInput[],
    markCompleted: boolean
  ) => {
    const nextStatus: JobStatus = markCompleted
      ? 'completed'
      : selectedBayId
      ? activeBays.find((b) => b.id === selectedBayId)?.bayType === 'detailing'
        ? 'detailing'
        : 'washing'
      : initialStatus;

    const created = await getPosApi().createOrder(
      buildOrderPayload(nextStatus, payments)
    );
    setCheckoutOpen(false);
    resetTicket();
    onOrderCreated(created, true);
  };

  const handleBaySelect = (bayIdStr: string) => {
    const bayId = bayIdStr ? Number(bayIdStr) : null;
    setSelectedBayId(bayId);
    if (bayId) {
      const bay = activeBays.find((b) => b.id === bayId);
      setInitialStatus(bay?.bayType === 'detailing' ? 'detailing' : 'washing');
    } else {
      setInitialStatus('waiting');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 lg:flex-row">
      {/* Left Catalog Workspace */}
      <div className="flex min-h-0 flex-1 flex-col gap-3.5">
        {/* Vehicle Intake Card */}
        <div className="pos-surface relative z-20 rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600">
                <Car className="h-3.5 w-3.5" />
              </span>
              <span className="pos-text-main text-xs font-bold uppercase tracking-wider">
                Vehicle Size &amp; Customer Intake
              </span>
              {vehicleModel && (
                <span className="anim-pop rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-600">
                  {vehicleModel}
                </span>
              )}
            </div>
            {feedback && (
              <span className="anim-toast-in inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 backdrop-blur-md">
                <Check className="h-3.5 w-3.5" /> {feedback}
              </span>
            )}
          </div>

          {/* 4 Vehicle Tier Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {VEHICLE_TYPES.map((vt) => {
              const active = vehicleType === vt.id;
              return (
                <button
                  key={vt.id}
                  type="button"
                  onClick={() => handleVehicleTypeChange(vt.id)}
                  className={`pos-pressable pos-glass-hover flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left ${
                    active
                      ? 'border-sky-400/80 bg-sky-500/14 shadow-md shadow-sky-500/15 ring-1 ring-sky-400/35'
                      : 'pos-subtle hover:border-sky-500/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        active ? 'text-sky-600' : 'pos-text-main'
                      }`}
                    >
                      {vt.label}
                    </span>
                    <VehicleSilhouette type={vt.id} active={active} />
                  </div>
                  <span className="pos-text-muted mt-1 text-[11px]">{vt.examples}</span>
                </button>
              );
            })}
          </div>

          {/* Vehicle & Customer Details Row */}
          <div className="relative mt-3.5 grid grid-cols-2 gap-2.5 md:grid-cols-5">
            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Registration No.
              </label>
              <div className="pos-input flex overflow-hidden rounded-xl">
                <span className="flex items-center bg-blue-700 px-1.5 text-[9px] font-extrabold tracking-tight text-white">
                  IND
                </span>
                <input
                  type="text"
                  value={vehiclePlate}
                  onFocus={() => {
                    setShowModelDropdown(false);
                    setShowMatches(true);
                  }}
                  onBlur={() => setTimeout(() => setShowMatches(false), 180)}
                  onChange={(e) => {
                    setVehiclePlate(e.target.value.toUpperCase());
                    setShowMatches(true);
                  }}
                  placeholder="MH-12-AB-1234"
                  className="studio-plate pos-text-main w-full bg-transparent px-2 py-2 text-xs font-bold uppercase placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Car Brand
              </label>
              <select
                value={selectedMake}
                onChange={(e) => {
                  const make = e.target.value;
                  setSelectedMake(make);
                  setVehicleModel('');
                  setShowMatches(false);
                  setShowModelDropdown(true);
                }}
                className="pos-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
              >
                <option value="">All Brands ({INDIAN_CAR_BRANDS.length})</option>
                {INDIAN_CAR_BRANDS.map((b) => (
                  <option key={b.make} value={b.make}>
                    {b.make} ({b.models.length})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Car Model
              </label>
              <input
                type="text"
                value={vehicleModel}
                onFocus={() => {
                  setShowMatches(false);
                  setShowModelDropdown(true);
                }}
                onBlur={() => setTimeout(() => setShowModelDropdown(false), 180)}
                onChange={(e) => {
                  setVehicleModel(e.target.value);
                  setShowModelDropdown(true);
                }}
                placeholder={
                  selectedMake
                    ? `${selectedMake.replace(/\s*\(On-Road India\)$/, '')} model...`
                    : 'Search Car Model (Creta...)'
                }
                className="pos-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
              />

              {showModelDropdown && filteredCarOptions.length > 0 && (
                <div className="pos-surface anim-dropdown-in absolute left-0 right-0 top-[60px] z-40 max-h-64 min-w-[260px] overflow-y-auto rounded-xl p-1.5 shadow-2xl">
                  <div className="pos-text-muted flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                    <span>Indian Car Models</span>
                    <span>Auto-sets Tier</span>
                  </div>
                  {filteredCarOptions.map((car) => {
                    const tierLabel =
                      VEHICLE_TYPES.find((v) => v.id === car.vehicleType)?.shortLabel ??
                      car.vehicleType;
                    return (
                      <button
                        key={`${car.make}-${car.model}`}
                        type="button"
                        onMouseDown={() => applyCarOption(car)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-sky-500/10"
                      >
                        <span className="pos-text-main font-semibold">{car.fullName}</span>
                        <span className="ml-2 shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-600">
                          {tierLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Customer Name
              </label>
              <input
                type="text"
                value={customerName}
                onFocus={() => {
                  setShowModelDropdown(false);
                  setShowMatches(true);
                }}
                onBlur={() => setTimeout(() => setShowMatches(false), 180)}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Name"
                className="pos-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>

            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Mobile No.
              </label>
              <input
                type="tel"
                value={customerPhone}
                onFocus={() => {
                  setShowModelDropdown(false);
                  setShowMatches(true);
                }}
                onBlur={() => setTimeout(() => setShowMatches(false), 180)}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone Number"
                className="pos-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>

            {showMatches && customerMatches.length > 0 && (
              <div className="pos-surface anim-dropdown-in absolute left-0 right-0 top-[62px] z-30 max-h-56 overflow-y-auto rounded-xl p-1.5 shadow-2xl">
                <div className="pos-text-muted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                  Returning Vehicles &amp; Customers
                </div>
                {customerMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={() => applyCustomerMatch(m)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-sky-500/10"
                  >
                    <div className="flex items-center gap-2.5">
                      <UserCheck className="h-4 w-4 text-sky-500" />
                      <div>
                        <span className="pos-text-main font-bold">
                          {m.vehiclePlate || 'No Plate'}
                        </span>
                        <span className="pos-text-muted mx-2">·</span>
                        <span className="pos-text-sub">{m.name}</span>
                        {m.vehicleModel && (
                          <span className="pos-text-muted ml-2 text-xs">
                            ({m.vehicleModel})
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="pos-text-muted text-xs">
                      {m.phone} · {m.visitCount} visits
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Key Tag & Pre-Wash Vehicle Check */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-card)] pt-2.5">
            <div className="pos-input flex w-32 items-center gap-1.5 rounded-xl px-2.5 py-1.5">
              <Key className="pos-text-muted h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                value={keyTag}
                onChange={(e) => setKeyTag(e.target.value.toUpperCase())}
                placeholder="Key Tag #"
                maxLength={12}
                className="pos-text-main w-full bg-transparent text-[11px] font-bold uppercase placeholder:font-medium placeholder:normal-case placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {INSPECTION_PRESETS.map((tag) => {
                const active = inspectionTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInspectionTag(tag)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                      active
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-700'
                        : 'pos-subtle pos-text-muted hover:border-sky-500/40 hover:text-sky-600'
                    }`}
                  >
                    {active ? `✓ ${tag}` : `+ ${tag}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Tabs + Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...SERVICE_CATEGORIES].map((cat) => {
              const count = categoryCounts.get(cat) ?? 0;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                      : 'pos-surface pos-text-sub hover:border-sky-500/40'
                  }`}
                >
                  <span>{CATEGORY_SHORT_LABELS[cat] ?? cat}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-500/15 pos-text-muted'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pos-text-muted pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search services..."
                className="pos-input w-40 rounded-xl py-1.5 pl-8 pr-2.5 text-xs xl:w-48"
              />
            </div>
            <button
              type="button"
              onClick={() => setServiceModalData({ ...EMPTY_SERVICE_INPUT })}
              className="pos-pressable inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-xs font-bold text-sky-600 transition hover:bg-sky-600 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" /> New Service
            </button>
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="pos-surface pos-text-main inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition hover:border-sky-500/50 hover:text-sky-600"
            >
              <Plus className="h-3.5 w-3.5" /> Custom
            </button>
          </div>
        </div>

        {/* Service Cards Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredServices.map((svc, idx) => {
              const price = getServicePriceForVehicle(svc, vehicleType);
              const inCartQty = cart
                .filter((c) => c.serviceId === svc.id)
                .reduce((s, c) => s + c.quantity, 0);
              const catTheme = CATEGORY_STYLE[svc.category] ?? CATEGORY_STYLE['Add-Ons'];
              const CatIcon = catTheme.icon;

              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => addServiceToCart(svc)}
                  style={{ '--stagger': `${Math.min(idx, 14) * 20}ms` } as React.CSSProperties}
                  className={`pos-surface pos-glass-hover pos-pressable anim-card-stagger group relative flex flex-col justify-between rounded-2xl border-l-4 ${
                    catTheme.leftAccent
                  } p-4 text-left ${
                    inCartQty > 0
                      ? 'ring-2 ring-sky-400/55 bg-sky-500/[0.08] shadow-lg shadow-sky-500/15'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${catTheme.pill}`}
                      >
                        <CatIcon className="h-3 w-3" />
                        {svc.category}
                      </span>
                      <span className="pos-text-muted inline-flex items-center gap-1 text-[11px] font-medium">
                        <Clock className="h-3 w-3" />
                        {applyGst
                          ? `${svc.durationMins}m · ${svc.gstRate}% GST`
                          : `${svc.durationMins}m · No GST`}
                      </span>
                    </div>

                    <h3 className="pos-text-main mt-2.5 text-sm font-bold transition group-hover:text-sky-600">
                      {svc.name}
                    </h3>
                    <p className="pos-text-muted mt-1 line-clamp-2 text-xs leading-relaxed">
                      {svc.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-card)] pt-3">
                    <div>
                      <div className="pos-text-main text-lg font-extrabold tabular-nums">
                        {formatINR(price)}
                      </div>
                      <div className="pos-text-muted text-[10px]">
                        H ₹{svc.priceHatchback} · S ₹{svc.priceSedan} · SUV ₹{svc.priceSuv}
                      </div>
                    </div>

                    {inCartQty > 0 ? (
                      <span
                        key={inCartQty}
                        className="anim-pop inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1 text-xs font-extrabold text-white shadow-md shadow-sky-600/25"
                      >
                        ×{inCartQty}
                      </span>
                    ) : (
                      <span className="pos-subtle pos-text-sub rounded-xl px-2.5 py-1.5 text-xs font-bold transition group-hover:bg-sky-600 group-hover:text-white">
                        + Add
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Order Ticket Panel */}
      <div className="pos-surface flex w-full shrink-0 flex-col overflow-hidden rounded-2xl lg:w-[405px] xl:w-[430px]">
        {/* Frosted Smoked-Glass Ticket Header */}
        <div className="pos-glass-dock flex items-center justify-between px-4 py-3.5 text-white">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-bold">Current Job Ticket</h2>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="inline-flex overflow-hidden rounded-md border border-slate-600 bg-white text-slate-950">
                <span className="bg-blue-700 px-1 py-0.5 text-[8px] font-extrabold text-white">
                  IND
                </span>
                <span className="studio-plate px-1.5 py-0.5 text-[11px] font-extrabold">
                  {vehiclePlate || 'WALK-IN'}
                </span>
              </span>
              <span>{VEHICLE_TYPES.find((v) => v.id === vehicleType)?.label}</span>
              {totalEstimatedMins > 0 && (
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  ~{totalEstimatedMins}m
                </span>
              )}
              {!applyGst && (
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                  No GST
                </span>
              )}
            </div>
          </div>

          {cart.length > 0 && (
            <button
              type="button"
              onClick={resetTicket}
              className="rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
            >
              Clear
            </button>
          )}
        </div>

        {/* Bay & Employee Assignment */}
        <div className="pos-subtle space-y-2.5 border-x-0 border-t-0 px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Assign Bay / Queue
              </label>
              <select
                value={selectedBayId ?? ''}
                onChange={(e) => handleBaySelect(e.target.value)}
                className="pos-input w-full rounded-xl px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="">Waiting Queue (No Bay)</option>
                {activeBays.map((b) => {
                  const occ = occupiedBayMap.get(b.id);
                  return (
                    <option key={b.id} value={b.id}>
                      {b.name} {occ ? `(Busy: ${occ.vehiclePlate})` : '(Free)'}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="pos-text-muted mb-1 block text-[10px] font-bold uppercase tracking-wider">
                Assign Employee
              </label>
              <select
                value={selectedEmployeeId ?? ''}
                onChange={(e) => handleEmployeeSelect(e.target.value)}
                className="pos-input w-full rounded-xl px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="">Unassigned Staff</option>
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                    {emp.activeJobsCount > 0 ? ` · ${emp.activeJobsCount} busy` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeEmployees.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Wrench className="pos-text-muted h-3 w-3 shrink-0" />
              {activeEmployees.map((emp) => {
                const isSelected = selectedEmployeeId === emp.id;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() =>
                      handleEmployeeSelect(isSelected ? '' : String(emp.id))
                    }
                    title={`${emp.role}${emp.specialty ? ` · ${emp.specialty}` : ''}`}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-slate-500/12 pos-text-sub hover:bg-sky-500/15 hover:text-sky-600'
                    }`}
                  >
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/15 text-[9px] font-bold">
                      {emp.name[0]?.toUpperCase() || '?'}
                    </span>
                    {emp.name}
                    {emp.activeJobsCount > 0 && (
                      <span
                        className={`rounded-full px-1 text-[9px] font-bold ${
                          isSelected
                            ? 'bg-white/25 text-white'
                            : 'bg-amber-500/20 text-amber-600'
                        }`}
                      >
                        {emp.activeJobsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="min-h-[160px] flex-1 space-y-2 overflow-y-auto p-3.5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="pos-subtle rounded-2xl border-dashed p-5">
                <Car className="pos-text-muted mx-auto mb-2 h-8 w-8 opacity-60" />
                <p className="pos-text-main text-sm font-bold">Ticket is empty</p>
                <p className="pos-text-muted mt-1 text-xs">
                  Tap any wash or detailing service on the left to build this job.
                </p>
              </div>
            </div>
          ) : (
            cart.map((item, idx) => {
              const calcLine = totals.items[idx];
              return (
                <div
                  key={item.localId}
                  className="pos-subtle anim-cart-item rounded-xl p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="pos-text-main truncate text-sm font-bold">
                        {item.serviceName}
                      </div>
                      <div className="pos-text-muted text-[11px]">
                        {formatINR(item.unitPrice)} × {item.quantity} ·{' '}
                        {applyGst ? `GST ${item.gstRate}%` : 'No GST'}
                      </div>
                    </div>
                    <div className="pos-text-main text-right text-sm font-extrabold tabular-nums">
                      {formatINR(calcLine?.lineTotal ?? item.unitPrice * item.quantity)}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="pos-surface flex items-center gap-1 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((c) =>
                                c.localId === item.localId
                                  ? { ...c, quantity: c.quantity - 1 }
                                  : c
                              )
                              .filter((c) => c.quantity > 0)
                          )
                        }
                        className="pos-text-sub rounded-md p-1 hover:bg-slate-500/15"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="pos-text-main w-6 text-center text-xs font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.localId === item.localId
                                ? { ...c, quantity: c.quantity + 1 }
                                : c
                            )
                          )
                        }
                        className="pos-text-sub rounded-md p-1 hover:bg-slate-500/15"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteId(
                            editingNoteId === item.localId ? null : item.localId
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          item.note
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'pos-text-muted hover:bg-slate-500/10'
                        }`}
                      >
                        <StickyNote className="h-3 w-3" />
                        {item.note ? 'Edit Note' : 'Note'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((c) => c.localId !== item.localId))
                        }
                        className="pos-text-muted rounded-lg p-1 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingNoteId === item.localId && (
                    <input
                      type="text"
                      value={item.note ?? ''}
                      onChange={(e) =>
                        setCart((prev) =>
                          prev.map((c) =>
                            c.localId === item.localId ? { ...c, note: e.target.value } : c
                          )
                        )
                      }
                      placeholder="e.g. Tree sap on hood, careful near sensor"
                      className="pos-input mt-2 w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Discount, Notes & Checkout Totals */}
        <div className="pos-subtle space-y-3 border-x-0 border-b-0 p-4">
          <div className="flex items-center gap-2">
            <div className="pos-input flex rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDiscountType('flat')}
                className={`rounded-md px-2 py-1 font-bold ${
                  discountType === 'flat' ? 'bg-sky-600 text-white' : 'pos-text-muted'
                }`}
              >
                ₹
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('percent')}
                className={`rounded-md px-2 py-1 font-bold ${
                  discountType === 'percent' ? 'bg-sky-600 text-white' : 'pos-text-muted'
                }`}
              >
                <Percent className="h-3 w-3" />
              </button>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={discountType === 'percent' ? 'Discount %' : 'Discount ₹'}
              className="pos-input w-28 rounded-lg px-2.5 py-1.5 text-xs font-medium"
            />
            <div className="flex flex-1 justify-end gap-1">
              {[5, 10].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setDiscountType('percent');
                    setDiscountValue(String(pct));
                  }}
                  className="pos-surface pos-text-sub rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:border-sky-500/50"
                >
                  {pct}%
                </button>
              ))}
              {discountValue && (
                <button
                  type="button"
                  onClick={() => setDiscountValue('')}
                  className="pos-text-muted rounded-lg px-1.5 py-1 text-[11px] font-semibold hover:text-rose-500"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            placeholder="Job card instructions (e.g. Keys in locker 3, call before pickup)"
            className="pos-input w-full rounded-xl px-3 py-1.5 text-xs"
          />

          <div className="space-y-1 text-xs">
            <div className="pos-text-muted flex justify-between">
              <span>
                {applyGst
                  ? `Taxable Subtotal (${
                      settings.taxMode === 'inclusive' ? 'Incl. GST' : 'Excl. GST'
                    })`
                  : 'Subtotal (No GST)'}
              </span>
              <span className="pos-text-main font-semibold tabular-nums">
                {formatINR(totals.subtotalTaxable)}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between font-medium text-emerald-600">
                <span>Discount Applied</span>
                <span className="tabular-nums">-{formatINR(totals.discountAmount)}</span>
              </div>
            )}
            <div className="pos-text-muted flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span>{applyGst ? 'CGST + SGST' : 'GST (Removed)'}</span>
                <button
                  type="button"
                  onClick={() => setApplyGst((prev) => !prev)}
                  className={`pos-pressable rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                    applyGst
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20'
                      : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-600 hover:bg-emerald-500/22'
                  }`}
                >
                  {applyGst ? 'Remove GST' : '+ Add GST'}
                </button>
              </div>
              <span className="pos-text-main font-semibold tabular-nums">
                {applyGst
                  ? `${formatINR(totals.cgstAmount)} + ${formatINR(totals.sgstAmount)}`
                  : formatINR(0)}
              </span>
            </div>
            {totals.roundOffAmount !== 0 && (
              <div className="pos-text-muted flex justify-between">
                <span>Round Off</span>
                <span className="tabular-nums">
                  {totals.roundOffAmount > 0 ? '+' : ''}
                  {formatINR(totals.roundOffAmount)}
                </span>
              </div>
            )}
            <div className="pos-glass-dock mt-2 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-white">
              <span className="text-sm font-bold">Grand Total</span>
              <span
                key={totals.grandTotal}
                className="anim-pop text-2xl font-extrabold tabular-nums text-sky-300"
              >
                {formatINR(totals.grandTotal)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={handleSendToQueue}
              className="pos-pressable inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-3 text-xs font-bold text-amber-600 backdrop-blur-md hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span>Send to Bay</span>
            </button>
            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={() => setCheckoutOpen(true)}
              className="pos-btn-shine pos-pressable inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CreditCard className="h-4 w-4" />
              <span>Checkout &amp; Pay</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add New Permanent Catalog Service Modal */}
      <ServiceEditorModal
        initialService={serviceModalData}
        allowAddToTicket={true}
        onClose={() => setServiceModalData(null)}
        onSaved={handleNewServiceSaved}
      />

      {/* Custom Line Item Modal */}
      {showCustomModal && (
        <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
          <form
            onSubmit={handleAddCustomItem}
            className="pos-surface anim-modal-in w-full max-w-md space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <h3 className="pos-text-main text-base font-bold">
              Add Custom Service / Product
            </h3>
            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Item Name
              </label>
              <input
                type="text"
                required
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Tar & Adhesive Removal"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Price (₹)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  placeholder="250"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  GST Rate (%)
                </label>
                <select
                  value={customGst}
                  onChange={(e) => setCustomGst(e.target.value)}
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                >
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="pos-subtle pos-text-sub rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                Add to Ticket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <CheckoutModal
          title="Collect Payment"
          subtitle={`${vehiclePlate || 'WALK-IN'} · ${customerName || 'Walk-in Customer'}`}
          totalDue={totals.grandTotal}
          allowMarkCompleted={true}
          defaultMarkCompleted={!selectedBayId}
          upiId={settings.upiId}
          businessName={settings.businessName}
          onCancel={() => setCheckoutOpen(false)}
          onConfirm={handleConfirmCheckout}
        />
      )}
    </div>
  );
};
