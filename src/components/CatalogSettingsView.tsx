import React, { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  Save,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/gst';
import type {
  BaySaveInput,
  EmployeeRecord,
  EmployeeSaveInput,
  ServiceItem,
  ServiceSaveInput,
  StudioSettings,
  WashBay,
} from '../shared/types';
import { getPosApi } from '../lib/api';
import { EMPTY_SERVICE_INPUT, ServiceEditorModal } from './ServiceEditorModal';

interface CatalogSettingsViewProps {
  mode?: 'catalog' | 'settings';
  services: ServiceItem[];
  bays: WashBay[];
  employees: EmployeeRecord[];
  settings: StudioSettings;
  onRefreshAll: () => Promise<void>;
}

const EMPTY_EMPLOYEE: EmployeeSaveInput = {
  name: '',
  role: 'Wash & Detailing Tech',
  phone: '',
  specialty: '',
  isActive: true,
};

export const CatalogSettingsView: React.FC<CatalogSettingsViewProps> = ({
  mode = 'catalog',
  services,
  bays,
  employees,
  settings,
  onRefreshAll,
}) => {
  const [subTab, setSubTab] = useState<'services' | 'bays' | 'employees' | 'studio'>(
    mode === 'settings' ? 'studio' : 'services'
  );
  const [editingService, setEditingService] = useState<ServiceSaveInput | null>(null);
  const [employeeForm, setEmployeeForm] = useState<EmployeeSaveInput>({ ...EMPTY_EMPLOYEE });
  const [studioForm, setStudioForm] = useState<StudioSettings>(settings);
  const [newBayName, setNewBayName] = useState('');
  const [newBayType, setNewBayType] = useState<'wash' | 'detailing' | 'express'>('wash');
  const [savingMsg, setSavingMsg] = useState<string | null>(null);

  useEffect(() => {
    setStudioForm(settings);
  }, [settings]);

  useEffect(() => {
    if (mode === 'settings') {
      setSubTab('studio');
    } else if (subTab === 'studio') {
      setSubTab('services');
    }
  }, [mode, subTab]);

  const flashSaved = (msg: string) => {
    setSavingMsg(msg);
    setTimeout(() => setSavingMsg(null), 3000);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeForm.name.trim()) return;
    await getPosApi().saveEmployee({
      ...employeeForm,
      name: employeeForm.name.trim(),
      role: employeeForm.role.trim() || 'Detailing Tech',
      phone: employeeForm.phone.trim(),
      specialty: employeeForm.specialty.trim(),
    });
    const wasEdit = Boolean(employeeForm.id);
    setEmployeeForm({ ...EMPTY_EMPLOYEE });
    await onRefreshAll();
    flashSaved(wasEdit ? 'Employee profile updated' : 'Employee added to staff roster');
  };

  const handleToggleEmployee = async (emp: EmployeeRecord) => {
    await getPosApi().saveEmployee({
      id: emp.id,
      name: emp.name,
      role: emp.role,
      phone: emp.phone,
      specialty: emp.specialty,
      isActive: !emp.isActive,
    });
    await onRefreshAll();
    flashSaved(`${emp.name} marked ${emp.isActive ? 'off-duty' : 'active'}`);
  };

  const handleDeleteEmployee = async (emp: EmployeeRecord) => {
    if (!window.confirm(`Remove or deactivate "${emp.name}" from staff?`)) return;
    await getPosApi().deleteEmployee(emp.id);
    if (employeeForm.id === emp.id) {
      setEmployeeForm({ ...EMPTY_EMPLOYEE });
    }
    await onRefreshAll();
    flashSaved('Staff roster updated');
  };

  const handleToggleService = async (svc: ServiceItem) => {
    await getPosApi().saveService({
      ...svc,
      isActive: !svc.isActive,
    });
    await onRefreshAll();
  };

  const handleDeleteService = async (svc: ServiceItem) => {
    if (!window.confirm(`Remove or archive "${svc.name}"?`)) return;
    await getPosApi().deleteService(svc.id);
    await onRefreshAll();
    flashSaved('Service updated');
  };

  const handleAddBay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBayName.trim()) return;
    await getPosApi().saveBay({
      name: newBayName.trim(),
      bayType: newBayType,
      sortOrder: bays.length + 1,
      isActive: true,
    });
    setNewBayName('');
    await onRefreshAll();
    flashSaved('Wash bay added');
  };

  const handleToggleBay = async (bay: WashBay) => {
    const payload: BaySaveInput = {
      id: bay.id,
      name: bay.name,
      bayType: bay.bayType,
      sortOrder: bay.sortOrder,
      isActive: !bay.isActive,
    };
    await getPosApi().saveBay(payload);
    await onRefreshAll();
  };

  const handleSaveStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    const {
      nextInvoiceSeq: _inv,
      nextTicketSeq: _tkt,
      currentShiftId: _sid,
      currentShiftStartedAt: _sat,
      ...editableSettings
    } = studioForm;
    await getPosApi().updateSettings(editableSettings);
    await onRefreshAll();
    flashSaved('Shop name, address & GST settings saved');
  };

  const handleClearDemoOrders = async () => {
    if (
      !window.confirm(
        'Clear all orders, invoices, and customer records and reset invoice counters to 1? Services, bays, and GST settings will be preserved.'
      )
    ) {
      return;
    }
    await getPosApi().clearOrders();
    await onRefreshAll();
    flashSaved('Order history cleared and sequences reset');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-1">
      {mode === 'catalog' && (
        <div className="pos-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('services')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === 'services'
                  ? 'bg-sky-600 text-white shadow'
                  : 'pos-subtle pos-text-sub hover:border-sky-500/40'
              }`}
            >
              Services &amp; Vehicle Pricing ({services.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('bays')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === 'bays'
                  ? 'bg-sky-600 text-white shadow'
                  : 'pos-subtle pos-text-sub hover:border-sky-500/40'
              }`}
            >
              Wash &amp; Detailing Bays ({bays.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('employees')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === 'employees'
                  ? 'bg-sky-600 text-white shadow'
                  : 'pos-subtle pos-text-sub hover:border-sky-500/40'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Employees ({employees.length})
            </button>
          </div>

          {savingMsg && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" /> {savingMsg}
            </span>
          )}
        </div>
      )}

      {subTab === 'services' && (
        <div className="pos-surface rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="pos-text-main text-base font-bold">
                Car Wash &amp; Detailing Service Menu
              </h2>
              <p className="pos-text-muted text-xs">
                Configure per-vehicle-size pricing (Hatchback, Sedan, SUV, Truck) and GST slabs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingService({ ...EMPTY_SERVICE_INPUT })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" /> Add Service
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="pos-subtle pos-text-muted border-x-0 border-t-0 text-[11px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2.5">Service</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Time</th>
                  <th className="px-3 py-2.5">GST</th>
                  <th className="px-3 py-2.5 text-right">Hatchback</th>
                  <th className="px-3 py-2.5 text-right">Sedan</th>
                  <th className="px-3 py-2.5 text-right">SUV / MUV</th>
                  <th className="px-3 py-2.5 text-right">Truck / Lux</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {services.map((svc) => (
                  <tr key={svc.id} className="transition hover:bg-sky-500/[0.04]">
                    <td className="px-3 py-3">
                      <div className="pos-text-main font-bold">{svc.name}</div>
                      <div className="pos-text-muted max-w-xs truncate text-[11px]">
                        {svc.description}
                      </div>
                    </td>
                    <td className="pos-text-sub px-3 py-3 font-medium">{svc.category}</td>
                    <td className="pos-text-muted px-3 py-3">{svc.durationMins}m</td>
                    <td className="px-3 py-3 font-semibold text-sky-600">{svc.gstRate}%</td>
                    <td className="pos-text-main px-3 py-3 text-right font-semibold tabular-nums">
                      {formatINR(svc.priceHatchback)}
                    </td>
                    <td className="pos-text-main px-3 py-3 text-right font-semibold tabular-nums">
                      {formatINR(svc.priceSedan)}
                    </td>
                    <td className="pos-text-main px-3 py-3 text-right font-semibold tabular-nums">
                      {formatINR(svc.priceSuv)}
                    </td>
                    <td className="pos-text-main px-3 py-3 text-right font-semibold tabular-nums">
                      {formatINR(svc.priceTruck)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleService(svc)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          svc.isActive
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-slate-500/15 pos-text-muted'
                        }`}
                      >
                        {svc.isActive ? 'Active' : 'Hidden'}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingService({ ...svc })}
                          className="pos-subtle pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(svc)}
                          className="pos-subtle pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'bays' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="pos-surface rounded-2xl p-5">
            <h2 className="pos-text-main mb-3 text-sm font-bold">Configured Bays</h2>
            <div className="space-y-2.5">
              {bays.map((bay) => (
                <div
                  key={bay.id}
                  className="pos-subtle flex items-center justify-between rounded-xl px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Wrench className="h-4 w-4 text-sky-600" />
                    <div>
                      <div className="pos-text-main text-sm font-bold">{bay.name}</div>
                      <div className="pos-text-muted text-[11px] font-semibold uppercase">
                        Type: {bay.bayType}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleBay(bay)}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      bay.isActive
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : 'bg-slate-500/15 pos-text-muted'
                    }`}
                  >
                    {bay.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAddBay}
            className="pos-surface h-fit space-y-4 rounded-2xl p-5"
          >
            <h2 className="pos-text-main text-sm font-bold">Add Wash / Detailing Bay</h2>
            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Bay Name
              </label>
              <input
                type="text"
                required
                value={newBayName}
                onChange={(e) => setNewBayName(e.target.value)}
                placeholder="e.g. Bay 3 — Underbody Lift"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Bay Type
              </label>
              <select
                value={newBayType}
                onChange={(e) =>
                  setNewBayType(e.target.value as 'wash' | 'detailing' | 'express')
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              >
                <option value="express">Express Wash</option>
                <option value="wash">Standard Wash Bay</option>
                <option value="detailing">Detailing / Ceramic Studio</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" /> Add Bay
            </button>
          </form>
        </div>
      )}

      {subTab === 'employees' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="pos-surface rounded-2xl p-5 lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="pos-text-main flex items-center gap-2 text-base font-bold">
                  <UserCheck className="h-4 w-4 text-sky-600" />
                  Employees &amp; Technicians ({employees.length})
                </h2>
                <p className="pos-text-muted text-xs">
                  Add staff members and track their live bay assignments &amp; completed cars today.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-600">
                  {employees.filter((e) => e.isActive).length} On Duty
                </span>
                <span className="pos-subtle pos-text-muted rounded-full px-2.5 py-1">
                  {employees.filter((e) => !e.isActive).length} Off Duty
                </span>
              </div>
            </div>

            {employees.length === 0 ? (
              <div className="pos-subtle rounded-2xl border-dashed py-12 text-center">
                <Users className="pos-text-muted mx-auto mb-2 h-8 w-8 opacity-60" />
                <p className="pos-text-sub text-xs font-semibold">
                  No employees added yet. Add your wash &amp; detailing technicians on the right.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="pos-subtle pos-text-muted border-x-0 border-t-0 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5">Staff Member</th>
                      <th className="px-3 py-2.5">Role &amp; Contact</th>
                      <th className="px-3 py-2.5 text-center">Active Jobs</th>
                      <th className="px-3 py-2.5 text-center">Done Today</th>
                      <th className="px-3 py-2.5 text-center">Duty Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-card)]">
                    {employees.map((emp) => (
                      <tr key={emp.id} className="transition hover:bg-sky-500/[0.04]">
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-xs font-extrabold text-sky-600">
                              {emp.name[0]?.toUpperCase() || '?'}
                            </span>
                            <div>
                              <div className="pos-text-main font-bold">{emp.name}</div>
                              {emp.specialty && (
                                <div className="pos-text-muted max-w-[200px] truncate text-[11px]">
                                  {emp.specialty}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="pos-text-sub font-semibold">{emp.role}</div>
                          {emp.phone && (
                            <div className="pos-text-muted text-[11px]">{emp.phone}</div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                              emp.activeJobsCount > 0
                                ? 'bg-amber-500/15 text-amber-600'
                                : 'bg-slate-500/10 pos-text-muted'
                            }`}
                          >
                            {emp.activeJobsCount}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-600">
                            {emp.completedTodayCount}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleEmployee(emp)}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              emp.isActive
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : 'bg-slate-500/15 pos-text-muted'
                            }`}
                          >
                            {emp.isActive ? 'On Duty' : 'Off Duty'}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEmployeeForm({
                                  id: emp.id,
                                  name: emp.name,
                                  role: emp.role,
                                  phone: emp.phone,
                                  specialty: emp.specialty,
                                  isActive: emp.isActive,
                                })
                              }
                              className="pos-subtle pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                              title="Edit employee"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEmployee(emp)}
                              className="pos-subtle pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                              title="Remove or archive employee"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveEmployee}
            className="pos-surface h-fit space-y-3.5 rounded-2xl p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="pos-text-main text-sm font-bold">
                {employeeForm.id ? 'Edit Staff Member' : 'Add New Employee'}
              </h2>
              {employeeForm.id && (
                <button
                  type="button"
                  onClick={() => setEmployeeForm({ ...EMPTY_EMPLOYEE })}
                  className="pos-text-muted inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-slate-500/15"
                >
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={employeeForm.name}
                onChange={(e) =>
                  setEmployeeForm({ ...employeeForm, name: e.target.value })
                }
                placeholder="e.g. Suresh Verma"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Role / Designation
              </label>
              <input
                type="text"
                list="employee-role-presets"
                value={employeeForm.role}
                onChange={(e) =>
                  setEmployeeForm({ ...employeeForm, role: e.target.value })
                }
                placeholder="e.g. Senior Detailer"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
              <datalist id="employee-role-presets">
                <option value="Senior Detailer" />
                <option value="Wash & Degrease Tech" />
                <option value="Interior & Steam Tech" />
                <option value="Ceramic & Coating Tech" />
                <option value="Express Wash Tech" />
                <option value="Bay Supervisor" />
              </datalist>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Phone Number
              </label>
              <input
                type="tel"
                value={employeeForm.phone}
                onChange={(e) =>
                  setEmployeeForm({ ...employeeForm, phone: e.target.value })
                }
                placeholder="+91 98..."
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Specialty / Skills
              </label>
              <input
                type="text"
                value={employeeForm.specialty}
                onChange={(e) =>
                  setEmployeeForm({ ...employeeForm, specialty: e.target.value })
                }
                placeholder="e.g. Engine degrease, interior dry clean"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <label className="pos-subtle flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2">
              <input
                type="checkbox"
                checked={employeeForm.isActive}
                onChange={(e) =>
                  setEmployeeForm({ ...employeeForm, isActive: e.target.checked })
                }
                className="h-4 w-4 rounded accent-sky-600"
              />
              <span className="pos-text-main text-xs font-semibold">
                Available for bay &amp; order assignments
              </span>
            </label>

            <button
              type="submit"
              className="pos-pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" />
              {employeeForm.id ? 'Update Employee' : 'Add Employee'}
            </button>
          </form>
        </div>
      )}

      {subTab === 'studio' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <form
            onSubmit={handleSaveStudio}
            className="pos-surface space-y-4 rounded-2xl p-6 lg:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3">
              <div>
                <h2 className="pos-text-main text-base font-bold">
                  Shop Details, Address &amp; GST Settings
                </h2>
                <p className="pos-text-muted text-xs">
                  Changes update the top bar and all printed thermal receipts &amp; GST invoices immediately.
                </p>
              </div>
              {savingMsg && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600">
                  <Check className="h-3.5 w-3.5" /> {savingMsg}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Shop Name
                </label>
                <input
                  type="text"
                  required
                  value={studioForm.businessName}
                  onChange={(e) =>
                    setStudioForm({ ...studioForm, businessName: e.target.value })
                  }
                  placeholder="Enter your car wash / detailing shop name"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm font-medium"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Tagline / Subtitle
                </label>
                <input
                  type="text"
                  value={studioForm.tagline}
                  onChange={(e) =>
                    setStudioForm({ ...studioForm, tagline: e.target.value })
                  }
                  placeholder="e.g. Precision Wash & Ceramic Studio"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  GSTIN
                </label>
                <input
                  type="text"
                  value={studioForm.gstin}
                  onChange={(e) =>
                    setStudioForm({ ...studioForm, gstin: e.target.value.toUpperCase() })
                  }
                  placeholder="15-digit GSTIN (optional)"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Shop Phone
                </label>
                <input
                  type="text"
                  value={studioForm.phone}
                  onChange={(e) =>
                    setStudioForm({ ...studioForm, phone: e.target.value })
                  }
                  placeholder="+91 ..."
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Studio UPI VPA / ID (for live Checkout QR Code)
                </label>
                <input
                  type="text"
                  value={studioForm.upiId}
                  onChange={(e) =>
                    setStudioForm({ ...studioForm, upiId: e.target.value.trim() })
                  }
                  placeholder="e.g. sparkbay@okicici or yourmerchant@upi"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Shop Address
              </label>
              <textarea
                rows={3}
                required
                value={studioForm.address}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, address: e.target.value })
                }
                placeholder="Shop No., Street, Area, City, PIN Code"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="pos-subtle flex items-center justify-between rounded-xl px-4 py-3">
              <div>
                <div className="pos-text-main text-sm font-semibold">
                  Apply GST on Bills (CGST + SGST)
                </div>
                <div className="pos-text-muted text-[11px]">
                  Turn off for non-GST billing by default (you can still add or remove GST per ticket on the Register)
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={studioForm.gstEnabled}
                onClick={() =>
                  setStudioForm({ ...studioForm, gstEnabled: !studioForm.gstEnabled })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                  studioForm.gstEnabled ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    studioForm.gstEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className={!studioForm.gstEnabled ? 'opacity-60' : ''}>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  GST Pricing Mode
                </label>
                <select
                  disabled={!studioForm.gstEnabled}
                  value={studioForm.taxMode}
                  onChange={(e) =>
                    setStudioForm({
                      ...studioForm,
                      taxMode: e.target.value as 'exclusive' | 'inclusive',
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm disabled:cursor-not-allowed"
                >
                  <option value="exclusive">Exclusive GST (Menu Price + CGST/SGST)</option>
                  <option value="inclusive">Inclusive GST (MRP includes CGST/SGST)</option>
                </select>
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Invoice Prefix
                </label>
                <input
                  type="text"
                  value={studioForm.invoicePrefix}
                  onChange={(e) =>
                    setStudioForm({
                      ...studioForm,
                      invoicePrefix: e.target.value.toUpperCase(),
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>

            <div className="pos-subtle flex items-center justify-between rounded-xl px-4 py-3">
              <div>
                <div className="pos-text-main text-sm font-semibold">
                  Auto round-off Grand Total to nearest ₹1
                </div>
                <div className="pos-text-muted text-[11px]">
                  Shows round-off adjustment on GST invoices automatically
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={studioForm.autoRoundOff}
                onClick={() =>
                  setStudioForm({ ...studioForm, autoRoundOff: !studioForm.autoRoundOff })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                  studioForm.autoRoundOff ? 'bg-sky-600' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    studioForm.autoRoundOff ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Receipt Footer Message
              </label>
              <input
                type="text"
                value={studioForm.receiptFooter}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, receiptFooter: e.target.value })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-emerald-500/20 hover:from-emerald-400 hover:to-teal-400"
            >
              <Save className="h-4 w-4" /> Save Settings
            </button>
          </form>

          <div className="space-y-4">
            <div className="pos-surface rounded-2xl p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-600">
                Live 80mm Receipt Preview
              </h3>
              <div className="rounded-xl border border-slate-200 bg-white p-4 font-mono text-[11px] text-slate-900 shadow-sm">
                <div className="border-b border-dashed border-slate-400 pb-2.5 text-center">
                  <div className="text-sm font-bold uppercase tracking-wide">
                    {studioForm.businessName || 'Your Shop Name'}
                  </div>
                  {studioForm.tagline && (
                    <div className="text-[10px] text-slate-600">{studioForm.tagline}</div>
                  )}
                  <div className="mt-1 whitespace-pre-line text-[10px]">
                    {studioForm.address || 'Your Shop Address'}
                  </div>
                  {studioForm.phone && (
                    <div className="text-[10px]">Ph: {studioForm.phone}</div>
                  )}
                  {studioForm.gstEnabled && studioForm.gstin && (
                    <div className="mt-0.5 text-[10px] font-bold">
                      GSTIN: {studioForm.gstin}
                    </div>
                  )}
                </div>

                <div className="space-y-1 border-b border-dashed border-slate-400 py-2 text-[10px]">
                  <div className="flex justify-between">
                    <span>Snow Foam Wash (SUV)</span>
                    <span>₹649.00</span>
                  </div>
                  {studioForm.gstEnabled ? (
                    <div className="flex justify-between text-slate-600">
                      <span>CGST 9% + SGST 9%</span>
                      <span>₹116.82</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-slate-500">
                      <span>GST (No GST Applied)</span>
                      <span>₹0.00</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 text-xs font-bold">
                    <span>GRAND TOTAL</span>
                    <span>{studioForm.gstEnabled ? '₹765.82' : '₹649.00'}</span>
                  </div>
                </div>

                <div className="pt-2 text-center text-[10px] text-slate-600">
                  {studioForm.receiptFooter || 'Thank you for visiting!'}
                </div>
              </div>
            </div>

            <div className="pos-surface h-fit space-y-4 rounded-2xl p-5">
              <h3 className="pos-text-main text-sm font-bold">Database Maintenance</h3>
              <p className="pos-text-muted text-xs leading-relaxed">
                All data is stored locally in SQLite inside your Electron user profile folder.
                Use the button below to clear initial sample jobs before going live.
              </p>
              <button
                type="button"
                onClick={handleClearDemoOrders}
                className="w-full rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-500 hover:bg-rose-500/20"
              >
                Clear Orders &amp; Reset Invoice Counters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Service Edit Modal */}
      <ServiceEditorModal
        initialService={editingService}
        onClose={() => setEditingService(null)}
        onSaved={async () => {
          setEditingService(null);
          await onRefreshAll();
          flashSaved('Service catalog saved');
        }}
      />
    </div>
  );
};
