import React, { useState } from 'react';
import { Printer, Receipt, FileText, X } from 'lucide-react';
import { formatINR, VEHICLE_TYPES } from '../shared/gst';
import type { OrderRecord, StudioSettings } from '../shared/types';
import { getPosApi } from '../lib/api';

interface ReceiptModalProps {
  order: OrderRecord;
  settings: StudioSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  order,
  settings,
  onClose,
}) => {
  const [format, setFormat] = useState<'thermal' | 'a4'>('thermal');
  const [printing, setPrinting] = useState(false);

  const vehicleLabel =
    VEHICLE_TYPES.find((v) => v.id === order.vehicleType)?.label ?? order.vehicleType;
  const hasGst =
    order.totalGst > 0 || order.items.some((item) => item.gstRate > 0);

  const handlePrint = async () => {
    try {
      setPrinting(true);
      await getPosApi().printReceipt();
    } catch {
      window.print();
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
      <div className="pos-surface anim-modal-in flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl print-only-container">
        {/* Controls header */}
        <div className="no-print flex items-center justify-between border-b border-[var(--border-card)] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="pos-text-main text-sm font-bold">
              {order.invoiceNumber
                ? hasGst
                  ? `Tax Invoice ${order.invoiceNumber}`
                  : `Receipt ${order.invoiceNumber}`
                : `Job Ticket ${order.ticketNumber}`}
            </span>
            <div className="pos-subtle flex rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFormat('thermal')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold ${
                  format === 'thermal'
                    ? 'bg-sky-600 text-white'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                <Receipt className="h-3.5 w-3.5" /> 80mm Thermal
              </button>
              <button
                type="button"
                onClick={() => setFormat('a4')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold ${
                  format === 'a4'
                    ? 'bg-sky-600 text-white'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                <FileText className="h-3.5 w-3.5" /> A4 GST Invoice
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={printing}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-500"
            >
              <Printer className="h-4 w-4" />
              {printing ? 'Printing...' : 'Print'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pos-text-muted rounded-lg p-1.5 hover:bg-slate-500/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper Area */}
        <div className="pos-subtle overflow-y-auto border-0 p-6 print:bg-white print:p-0">
          {format === 'thermal' ? (
            <div className="mx-auto w-[340px] rounded-lg bg-white p-5 font-mono text-xs text-slate-900 shadow-xl print:w-full print:shadow-none">
              <div className="border-b border-dashed border-slate-400 pb-3 text-center">
                <div className="text-sm font-bold uppercase tracking-wide">
                  {settings.businessName}
                </div>
                {settings.tagline && (
                  <div className="text-[11px] text-slate-600">{settings.tagline}</div>
                )}
                <div className="mt-1 whitespace-pre-line text-[11px]">{settings.address}</div>
                <div className="text-[11px]">Ph: {settings.phone}</div>
                {hasGst && settings.gstin && (
                  <div className="mt-0.5 text-[11px] font-semibold">
                    GSTIN: {settings.gstin}
                  </div>
                )}
              </div>

              <div className="space-y-1 border-b border-dashed border-slate-400 py-2.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="font-semibold">
                    {order.invoiceNumber
                      ? hasGst
                        ? 'TAX INVOICE'
                        : 'BILL OF SUPPLY'
                      : 'JOB TICKET'}
                  </span>
                  <span className="font-bold">
                    {order.invoiceNumber ?? order.ticketNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Ticket: {order.ticketNumber}</span>
                  <span>{new Date(order.createdAt).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vehicle: {order.vehiclePlate}</span>
                  <span>
                    {vehicleLabel}
                    {order.vehicleModel ? ` (${order.vehicleModel})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Customer: {order.customerName}</span>
                  {order.customerPhone && <span>{order.customerPhone}</span>}
                </div>
                {(order.bayName || order.technicianName || order.keyTag) && (
                  <div className="flex justify-between">
                    <span>
                      Bay: {order.bayName ?? 'Queue'}
                      {order.keyTag ? ` · Key #${order.keyTag}` : ''}
                    </span>
                    {order.technicianName && <span>Tech: {order.technicianName}</span>}
                  </div>
                )}
                {order.inspectionTags.length > 0 && (
                  <div className="text-[10px] text-slate-600">
                    Check: {order.inspectionTags.join(', ')}
                  </div>
                )}
              </div>

              <div className="border-b border-dashed border-slate-400 py-2">
                <div className="mb-1 flex justify-between font-bold">
                  <span>SERVICE</span>
                  <span>AMOUNT</span>
                </div>
                <div className="space-y-1.5">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      <div className="flex justify-between gap-2">
                        <span className="font-medium">
                          {item.serviceName} × {item.quantity}
                        </span>
                        <span className="tabular-nums">{formatINR(item.lineTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-600">
                        <span>
                          Rate {formatINR(item.unitPrice)}
                          {hasGst
                            ? ` · GST ${item.gstRate}% (${
                                order.taxMode === 'inclusive' ? 'Incl' : 'Excl'
                              })`
                            : ' · No GST'}
                        </span>
                        {hasGst && <span>Taxable {formatINR(item.taxableAmount)}</span>}
                      </div>
                      {item.note && (
                        <div className="text-[10px] italic text-slate-600">
                          Note: {item.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1 border-b border-dashed border-slate-400 py-2.5 text-[11px]">
                <div className="flex justify-between">
                  <span>{hasGst ? 'Taxable Subtotal' : 'Subtotal'}</span>
                  <span className="tabular-nums">{formatINR(order.subtotalTaxable)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatINR(order.discountAmount)}</span>
                  </div>
                )}
                {hasGst ? (
                  <>
                    <div className="flex justify-between">
                      <span>CGST</span>
                      <span className="tabular-nums">{formatINR(order.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SGST</span>
                      <span className="tabular-nums">{formatINR(order.sgstAmount)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-slate-600">
                    <span>GST</span>
                    <span className="tabular-nums">₹0.00 (No GST)</span>
                  </div>
                )}
                {order.roundOffAmount !== 0 && (
                  <div className="flex justify-between">
                    <span>Round Off</span>
                    <span className="tabular-nums">
                      {order.roundOffAmount > 0 ? '+' : ''}
                      {formatINR(order.roundOffAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold">
                  <span>GRAND TOTAL</span>
                  <span className="tabular-nums">{formatINR(order.grandTotal)}</span>
                </div>
              </div>

              <div className="space-y-1 py-2.5 text-[11px]">
                <div className="flex justify-between font-semibold">
                  <span>Payment Status</span>
                  <span className="uppercase">{order.paymentStatus}</span>
                </div>
                {order.payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-slate-700">
                    <span>
                      {p.method.toUpperCase()}
                      {p.reference ? ` (${p.reference})` : ''}
                    </span>
                    <span className="tabular-nums">{formatINR(p.amount)}</span>
                  </div>
                ))}
                {order.paidAmount < order.grandTotal - 0.01 && (
                  <div className="flex justify-between font-bold text-rose-700">
                    <span>Balance Due</span>
                    <span>{formatINR(order.grandTotal - order.paidAmount)}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-slate-400 pt-2.5 text-center text-[10px] text-slate-600">
                {settings.receiptFooter}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-2xl rounded-lg bg-white p-8 text-xs text-slate-900 shadow-xl print:max-w-none print:shadow-none">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h1 className="text-xl font-bold uppercase text-slate-900">
                    {settings.businessName}
                  </h1>
                  <p className="whitespace-pre-line text-slate-600">{settings.address}</p>
                  <p className="text-slate-600">Phone: {settings.phone}</p>
                  {hasGst && settings.gstin && (
                    <p className="mt-1 font-semibold">GSTIN: {settings.gstin}</p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-base font-bold uppercase tracking-wider text-slate-900">
                    {order.invoiceNumber
                      ? hasGst
                        ? 'Tax Invoice'
                        : 'Bill of Supply / Receipt'
                      : 'Job Estimate / Ticket'}
                  </div>
                  <div className="mt-1 font-semibold">
                    No: {order.invoiceNumber ?? order.ticketNumber}
                  </div>
                  <div>Ticket: {order.ticketNumber}</div>
                  <div>Date: {new Date(order.createdAt).toLocaleString('en-IN')}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-slate-300 py-4">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Billed To
                  </div>
                  <div className="mt-0.5 text-sm font-semibold">{order.customerName}</div>
                  {order.customerPhone && <div>Phone: {order.customerPhone}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Vehicle Details
                  </div>
                  <div className="mt-0.5 text-sm font-bold">{order.vehiclePlate}</div>
                  <div>
                    {vehicleLabel}
                    {order.vehicleModel ? ` — ${order.vehicleModel}` : ''}
                  </div>
                  {order.technicianName && <div>Detailer: {order.technicianName}</div>}
                </div>
              </div>

              <table className="mt-4 w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-400 bg-slate-100 text-left text-[11px] font-bold uppercase">
                    <th className="p-2">#</th>
                    <th className="p-2">Service / Description</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">{hasGst ? 'Taxable' : 'Rate'}</th>
                    {hasGst && <th className="p-2 text-right">CGST</th>}
                    {hasGst && <th className="p-2 text-right">SGST</th>}
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={item.id} className="border-b border-slate-200">
                      <td className="p-2">{idx + 1}</td>
                      <td className="p-2">
                        <div className="font-semibold">{item.serviceName}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.category}
                          {hasGst ? ` · GST ${item.gstRate}%` : ' · No GST'}
                          {item.note ? ` · ${item.note}` : ''}
                        </div>
                      </td>
                      <td className="p-2 text-right tabular-nums">{item.quantity}</td>
                      <td className="p-2 text-right tabular-nums">
                        {formatINR(item.taxableAmount)}
                      </td>
                      {hasGst && (
                        <td className="p-2 text-right tabular-nums">
                          {formatINR(item.cgstAmount)}
                        </td>
                      )}
                      {hasGst && (
                        <td className="p-2 text-right tabular-nums">
                          {formatINR(item.sgstAmount)}
                        </td>
                      )}
                      <td className="p-2 text-right font-semibold tabular-nums">
                        {formatINR(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-5 flex justify-between gap-8">
                <div className="flex-1 space-y-1">
                  <div className="text-[11px] font-bold uppercase text-slate-600">
                    Payments Recorded
                  </div>
                  {order.payments.length === 0 ? (
                    <div className="text-amber-700">Payment Pending</div>
                  ) : (
                    order.payments.map((p) => (
                      <div key={p.id}>
                        {p.method.toUpperCase()}: {formatINR(p.amount)}
                        {p.reference ? ` (${p.reference})` : ''}
                      </div>
                    ))
                  )}
                  <div className="pt-4 text-[11px] text-slate-600">
                    {settings.receiptFooter}
                  </div>
                </div>

                <div className="w-64 space-y-1.5 rounded border border-slate-300 bg-slate-50 p-3">
                  <div className="flex justify-between">
                    <span>{hasGst ? 'Taxable Value' : 'Subtotal'}</span>
                    <span className="tabular-nums">{formatINR(order.subtotalTaxable)}</span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="tabular-nums">-{formatINR(order.discountAmount)}</span>
                    </div>
                  )}
                  {hasGst ? (
                    <>
                      <div className="flex justify-between">
                        <span>Total CGST</span>
                        <span className="tabular-nums">{formatINR(order.cgstAmount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total SGST</span>
                        <span className="tabular-nums">{formatINR(order.sgstAmount)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <span>GST</span>
                      <span className="tabular-nums">₹0.00 (No GST)</span>
                    </div>
                  )}
                  {order.roundOffAmount !== 0 && (
                    <div className="flex justify-between">
                      <span>Round Off</span>
                      <span className="tabular-nums">{formatINR(order.roundOffAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-400 pt-1.5 text-sm font-bold">
                    <span>Grand Total</span>
                    <span className="tabular-nums">{formatINR(order.grandTotal)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
