import { useCallback, useMemo, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { FileText, Minus, Plus, Trash2 } from 'lucide-react';
import type { BasketItem, CustomerDetails, InvoiceData } from '../types';
import { FABRICS } from '../data/fabrics';
import { COMPANY, EMPTY_CUSTOMER, INDIAN_STATES } from '../data/site';
import {
  MAX_METERS_PER_LINE,
  buildInvoice,
  buildInvoiceLines,
  clampMeters,
  computeTotals,
  createInvoiceNo,
  formatINR,
  formatINRCompact,
  formatInvoiceDate,
} from '../lib/invoice';
import InvoicePreview from '../components/InvoicePreview';

interface InvoiceBuilderProps {
  basket: BasketItem[];
  onAdd: (fabricId: string, meters: number) => void;
  onSetMeters: (fabricId: string, meters: number) => void;
  onRemove: (fabricId: string) => void;
  onClear: () => void;
  onToast: (message: string) => void;
}

type FormErrors = Partial<Record<keyof CustomerDetails | 'basket', string>>;

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  error?: string;
  wrapperClassName?: string;
}

function TextField({ id, label, error, wrapperClassName = '', className = '', ...rest }: TextFieldProps) {
  return (
    <div className={wrapperClassName}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`field-input ${error ? 'field-input-error' : ''} ${className}`}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const normalisePhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
};

export default function InvoiceBuilder({
  basket,
  onAdd,
  onSetMeters,
  onRemove,
  onClear,
  onToast,
}: InvoiceBuilderProps) {
  const [form, setForm] = useState<CustomerDetails>(EMPTY_CUSTOMER);
  const [errors, setErrors] = useState<FormErrors>({});
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);

  const lines = useMemo(() => buildInvoiceLines(basket), [basket]);
  const grossAmount = useMemo(() => Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100, [lines]);
  const totalMeters = useMemo(() => lines.reduce((sum, line) => sum + line.meters, 0), [lines]);
  const totals = useMemo(() => computeTotals(grossAmount, form.state), [grossAmount, form.state]);

  const [issuedOn] = useState(() => new Date());
  const invoiceNoPreview = createInvoiceNo(issuedOn);
  const dateLabel = formatInvoiceDate(issuedOn);

  const handleQuickAdd = (fabricId: string, meters: number) => {
    onAdd(fabricId, meters);
    setErrors(previous => (previous.basket ? { ...previous, basket: undefined } : previous));
  };

  const updateField = (field: keyof CustomerDetails, value: string) => {
    setForm(previous => ({ ...previous, [field]: value }));
    setErrors(previous => (previous[field] ? { ...previous, [field]: undefined } : previous));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (basket.length === 0) next.basket = 'Add at least one fabric to the ledger before generating an invoice.';
    if (form.name.trim().length < 2) next.name = 'Enter the customer or contact name.';
    if (!/^[6-9]\d{9}$/.test(normalisePhone(form.phone))) next.phone = 'Enter a valid 10-digit Indian mobile number.';
    const email = form.email.trim();
    if (email && !EMAIL_PATTERN.test(email)) next.email = 'Enter a valid email address.';
    const gstin = form.gstin.trim().toUpperCase();
    if (gstin && !GSTIN_PATTERN.test(gstin)) next.gstin = 'GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5.';
    if (form.address.trim().length < 6) next.address = 'Enter the billing street address.';
    if (form.city.trim().length < 2) next.city = 'Enter the city or town.';
    if (!form.state) next.state = 'Select the place of supply.';
    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) next.pincode = 'Enter a valid 6-digit PIN code.';
    return next;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    const keys = Object.keys(nextErrors);
    if (keys.length > 0) {
      onToast('Check the highlighted fields before generating the invoice');
      const firstKey = keys.find(key => key !== 'basket');
      if (firstKey) document.getElementById(`field-${firstKey}`)?.focus();
      return;
    }
    const customer: CustomerDetails = {
      name: form.name.trim(),
      business: form.business.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      phone: normalisePhone(form.phone),
      email: form.email.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state,
      pincode: form.pincode.trim(),
      bales: form.bales.trim(),
      transport: form.transport.trim(),
      place: form.place.trim(),
      lrNo: form.lrNo.trim(),
      lrDate: form.lrDate.trim(),
      lrThrough: form.lrThrough.trim(),
      weight: form.weight.trim(),
      freight: form.freight.trim(),
      mode: form.mode,
    };
    setInvoice(buildInvoice(basket, customer, new Date()));
    onToast('Tax invoice generated — ready to print');
  };

  const closePreview = useCallback(() => setInvoice(null), []);

  const gstLabel = form.state
    ? totals.interState
      ? 'IGST @ 5%'
      : 'CGST 2.5% + SGST 2.5%'
    : 'GST @ 5%';

  return (
    <section id="invoice" className="relative scroll-mt-24 overflow-hidden border-y border-white/5 bg-[#080a12] py-24 lg:py-32">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#7B2CBF]/10 blur-[150px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="eyebrow">Sales ledger</p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
            Build the bill, <span className="gold-text">line by line.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-white/55">
            Pick the fabrics, set the metres and add the buyer details. Cash discount, GST split
            and round-off are calculated for you, and the printed bill matches the Obuli Tex tax
            invoice book — ready to print or save as PDF.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
          <div className="space-y-10">
            {/* Step 1 — quick add */}
            <div>
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[#D4AF37]/40 font-mono text-[11px] text-[#F0C75E]">
                  01
                </span>
                <h3 className="font-display text-xl text-white">Choose from the loom</h3>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {FABRICS.map(fabric => (
                  <button
                    key={fabric.id}
                    type="button"
                    onClick={() => handleQuickAdd(fabric.id, fabric.moq)}
                    aria-label={`Add ${fabric.name} to ledger, ${fabric.moq} metre minimum`}
                    className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left transition-all duration-300 hover:border-[#D4AF37]/45 hover:bg-white/[0.04]"
                  >
                    <span className={`swatch swatch-${fabric.pattern} h-11 w-11 shrink-0 rounded-lg border border-white/10`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white/90">{fabric.name}</span>
                      <span className="mt-0.5 block font-mono text-[10px] text-white/40">
                        {formatINRCompact(fabric.pricePerMeter)}/m · min {fabric.moq} m
                      </span>
                    </span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/55 transition-colors group-hover:border-[#D4AF37]/60 group-hover:text-[#F0C75E]">
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2 — ledger lines */}
            <div>
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[#D4AF37]/40 font-mono text-[11px] text-[#F0C75E]">
                  02
                </span>
                <h3 className="font-display text-xl text-white">Your ledger</h3>
                {totalMeters > 0 && (
                  <span className="rounded-full border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-white/55">
                    {totalMeters} m
                  </span>
                )}
              </div>

              {lines.length === 0 ? (
                <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.015] px-6 py-10 text-center">
                  <p className="font-display text-lg text-white/75">The ledger is empty.</p>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-white/45">
                    Add a fabric from the list above or from the{' '}
                    <a href="#collections" className="text-[#F0C75E] underline decoration-[#D4AF37]/40 underline-offset-4 hover:text-[#F7E7B4]">
                      collection
                    </a>
                    .
                  </p>
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {lines.map(line => (
                    <li
                      key={line.fabricId}
                      className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4"
                    >
                      <span
                        className={`swatch swatch-${FABRICS.find(fabric => fabric.id === line.fabricId)?.pattern ?? 'linen'} h-14 w-14 shrink-0 rounded-lg border border-white/10`}
                        aria-hidden="true"
                      />
                      <div className="min-w-[140px] flex-1">
                        <p className="text-sm font-medium text-white/90">{line.name}</p>
                        <p className="mt-1 font-mono text-[10px] text-white/40">
                          {formatINR(line.rate)}/m · HSN {line.hsn}
                        </p>
                        <p className="mt-1 font-mono text-xs text-[#E8C97A]">{formatINR(line.amount)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSetMeters(line.fabricId, clampMeters(line.meters - 1))}
                          disabled={line.meters <= 1}
                          aria-label={`Decrease metres for ${line.name}`}
                          className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-white/75 transition-colors hover:border-[#D4AF37]/60 hover:text-[#F7E7B4] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-12 text-center font-mono text-sm text-white" aria-live="polite">
                          {line.meters} m
                        </span>
                        <button
                          type="button"
                          onClick={() => onSetMeters(line.fabricId, clampMeters(line.meters + 1))}
                          disabled={line.meters >= MAX_METERS_PER_LINE}
                          aria-label={`Increase metres for ${line.name}`}
                          className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-white/75 transition-colors hover:border-[#D4AF37]/60 hover:text-[#F7E7B4] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(line.fabricId)}
                          aria-label={`Remove ${line.name} from ledger`}
                          className="ml-1 grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/45 transition-colors hover:border-red-400/50 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Step 3 — billing details */}
            <form id="invoice-form" onSubmit={handleSubmit} noValidate>
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[#D4AF37]/40 font-mono text-[11px] text-[#F0C75E]">
                  03
                </span>
                <h3 className="font-display text-xl text-white">Billing &amp; delivery</h3>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <TextField
                  id="field-name"
                  label="Full name *"
                  placeholder="Ananya Sood"
                  autoComplete="name"
                  value={form.name}
                  error={errors.name}
                  onChange={event => updateField('name', event.target.value)}
                />
                <TextField
                  id="field-business"
                  label="Business / label"
                  placeholder="Sood Concept Store (optional)"
                  autoComplete="organization"
                  value={form.business}
                  error={errors.business}
                  onChange={event => updateField('business', event.target.value)}
                />
                <TextField
                  id="field-phone"
                  label="Phone *"
                  placeholder="98765 43210"
                  inputMode="tel"
                  autoComplete="tel"
                  value={form.phone}
                  error={errors.phone}
                  onChange={event => updateField('phone', event.target.value)}
                />
                <TextField
                  id="field-email"
                  label="Email"
                  type="email"
                  placeholder="you@studio.in"
                  autoComplete="email"
                  value={form.email}
                  error={errors.email}
                  onChange={event => updateField('email', event.target.value)}
                />
                <TextField
                  id="field-gstin"
                  label="GSTIN"
                  placeholder="27ABCDE1234F1Z5"
                  autoComplete="off"
                  maxLength={15}
                  value={form.gstin}
                  error={errors.gstin}
                  className="font-mono uppercase"
                  wrapperClassName="sm:col-span-2"
                  onChange={event => updateField('gstin', event.target.value.toUpperCase())}
                />
                <TextField
                  id="field-address"
                  label="Billing address *"
                  placeholder="Flat / street / landmark"
                  autoComplete="street-address"
                  value={form.address}
                  error={errors.address}
                  wrapperClassName="sm:col-span-2"
                  onChange={event => updateField('address', event.target.value)}
                />
                <TextField
                  id="field-city"
                  label="City *"
                  placeholder="Mumbai"
                  autoComplete="address-level2"
                  value={form.city}
                  error={errors.city}
                  onChange={event => updateField('city', event.target.value)}
                />
                <div>
                  <label htmlFor="field-state" className="field-label">
                    State / place of supply *
                  </label>
                  <select
                    id="field-state"
                    value={form.state}
                    aria-invalid={errors.state ? true : undefined}
                    aria-describedby={errors.state ? 'field-state-error' : undefined}
                    onChange={event => updateField('state', event.target.value)}
                    className={`field-input ${errors.state ? 'field-input-error' : ''} ${form.state ? '' : 'text-white/40'}`}
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map(state => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                  {errors.state && (
                    <p id="field-state-error" className="mt-1.5 text-xs text-red-300">
                      {errors.state}
                    </p>
                  )}
                </div>
                <TextField
                  id="field-pincode"
                  label="PIN code *"
                  placeholder="400001"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={form.pincode}
                  error={errors.pincode}
                  onChange={event => updateField('pincode', event.target.value.replace(/\D/g, ''))}
                />
              </div>

              <details className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.22em] text-white/50 transition-colors hover:text-white/80">
                  Transport &amp; L/R details (optional)
                </summary>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <TextField
                    id="field-bales"
                    label="No. of bales"
                    placeholder="1"
                    inputMode="numeric"
                    value={form.bales}
                    onChange={event => updateField('bales', event.target.value)}
                  />
                  <TextField
                    id="field-transport"
                    label="Transport"
                    placeholder="VRL"
                    value={form.transport}
                    onChange={event => updateField('transport', event.target.value)}
                  />
                  <TextField
                    id="field-place"
                    label="Booking place"
                    placeholder="Salem"
                    value={form.place}
                    onChange={event => updateField('place', event.target.value)}
                  />
                  <TextField
                    id="field-lr-no"
                    label="L/R No."
                    value={form.lrNo}
                    onChange={event => updateField('lrNo', event.target.value)}
                  />
                  <TextField
                    id="field-lr-date"
                    label="L/R date"
                    placeholder="DD/MM/YYYY"
                    value={form.lrDate}
                    onChange={event => updateField('lrDate', event.target.value)}
                  />
                  <TextField
                    id="field-lr-through"
                    label="L/R through"
                    value={form.lrThrough}
                    onChange={event => updateField('lrThrough', event.target.value)}
                  />
                  <TextField
                    id="field-weight"
                    label="Weight"
                    placeholder="e.g. 24 kg"
                    value={form.weight}
                    onChange={event => updateField('weight', event.target.value)}
                  />
                  <TextField
                    id="field-freight"
                    label="Freight"
                    placeholder="As per lorry receipt"
                    value={form.freight}
                    onChange={event => updateField('freight', event.target.value)}
                  />
                  <div>
                    <label htmlFor="field-mode" className="field-label">
                      Mode
                    </label>
                    <select
                      id="field-mode"
                      value={form.mode}
                      onChange={event => updateField('mode', event.target.value)}
                      className="field-input"
                    >
                      <option value="To Pay">To Pay</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>
              </details>
            </form>
          </div>

          {/* Sticky summary */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="panel overflow-hidden">
              <div className="border-b border-white/10 bg-gradient-to-r from-[#D4AF37]/[0.12] to-transparent px-6 py-5">
                <p className="eyebrow">Bill summary</p>
                <div className="mt-3 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-lg text-white">Ledger</p>
                    <p className="mt-1 font-mono text-[10px] text-white/45">
                      {invoiceNoPreview} · {dateLabel}
                    </p>
                  </div>
                  <p className="text-right font-display text-3xl text-[#F7E7B4]">
                    {formatINR(totals.netTotal)}
                  </p>
                </div>
              </div>

              <div className="space-y-4 px-6 py-6">
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">Gross ({totalMeters} m)</dt>
                    <dd className="font-mono text-white/85">{formatINR(totals.gross)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">Cash discount @ 2%</dt>
                    <dd className="font-mono text-white/85">
                      {totals.gross === 0 ? '—' : `− ${formatINR(totals.cashDiscount)}`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">Sub total</dt>
                    <dd className="font-mono text-white/85">{formatINR(totals.subTotal)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">{gstLabel}</dt>
                    <dd className="font-mono text-white/85">
                      {form.state && totals.gross > 0 ? formatINR(totals.taxTotal) : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">Round off</dt>
                    <dd className="font-mono text-white/85">
                      {totals.gross === 0 ? '—' : formatINR(totals.roundOff)}
                    </dd>
                  </div>
                  <div className="mt-1 flex justify-between gap-4 border-t border-white/10 pt-3 text-base">
                    <dt className="font-medium text-white">Net total</dt>
                    <dd className="font-mono font-semibold text-[#F7E7B4]">{formatINR(totals.netTotal)}</dd>
                  </div>
                </dl>

                <p className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-white/45">
                  {form.state
                    ? totals.interState
                      ? `Inter-state supply: IGST @ 5% applies (place of supply ${form.state}; supplier ${COMPANY.supplierState}). 2% cash discount is applied before tax and the net is rounded to the nearest rupee.`
                      : `Intra-state supply: CGST 2.5% + SGST 2.5% applies (${COMPANY.supplierState}). 2% cash discount is applied before tax and the net is rounded to the nearest rupee.`
                    : `Supplier state is ${COMPANY.supplierState} (${COMPANY.supplierStateCode}). Select a place of supply to split CGST/SGST or IGST.`}
                </p>

                {errors.basket && (
                  <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-200">
                    {errors.basket}
                  </p>
                )}

                <button type="submit" form="invoice-form" className="btn-gold w-full">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Preview tax invoice
                </button>

                {basket.length > 0 && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="w-full text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/35 transition-colors hover:text-white/70"
                  >
                    Clear ledger
                  </button>
                )}
              </div>
            </div>

            <p className="mt-4 px-2 font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-white/30">
              GST @ 5% on fabrics · Cash discount 2% · HSN 5007 / 5208 / 5212 / 5309 / 5111 ·
              Printable A4 tax invoice
            </p>
          </aside>
        </div>
      </div>

      {invoice && <InvoicePreview invoice={invoice} onClose={closePreview} />}
    </section>
  );
}
