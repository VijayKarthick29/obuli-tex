import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Printer, X } from 'lucide-react';
import type { InvoiceData } from '../types';
import { COMPANY } from '../data/site';
import { stateCodeFor } from '../lib/invoice';
import { useModalBehavior } from '../hooks/useModalBehavior';

export interface InvoiceRecordNav {
  position: number;
  total: number;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
}

interface InvoicePreviewProps {
  invoice: InvoiceData;
  onClose: () => void;
  recordNav?: InvoiceRecordNav;
}

const MIN_LINE_ROWS = 6;

const money = (value: number): string =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const cellDigits = (phone: string): string => phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

function TransportField({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex gap-2 whitespace-nowrap">
      <span className="w-[70px] shrink-0">{label}</span>
      <span className="shrink-0">:</span>
      <span className="truncate font-semibold">{value || '\u00A0'}</span>
    </p>
  );
}

export default function InvoicePreview({ invoice, onClose, recordNav }: InvoicePreviewProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { customer, totals, lines, gstRate } = invoice;
  const taxPercent = Math.round(gstRate * 100);

  useModalBehavior(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!recordNav) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') recordNav.onPrev();
      if (event.key === 'ArrowRight') recordNav.onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recordNav]);

  const stateCode = stateCodeFor(customer.state, customer.gstin);
  const buyerTitle = customer.business.trim() ? `M/s. ${customer.business.trim()}` : `M/s. ${customer.name}`;
  const showContactLine =
    Boolean(customer.business.trim()) &&
    customer.business.trim().toLowerCase() !== customer.name.trim().toLowerCase();
  const totalPes = lines.reduce((sum, line) => sum + (line.pes ?? 1), 0);
  const totalMeters = lines.reduce((sum, line) => sum + (line.meters ?? 0), 0);
  const fillerRows = Math.max(0, MIN_LINE_ROWS - lines.length);
  // The bill book prints "Rupees: Thirty Five Thousand ... Only".
  const rupeeWords = invoice.amountInWords.replace(/ Rupees? Only$/, ' Only');
  const deliveryAddress = [customer.address, `${customer.city} - ${customer.pincode}`, customer.state]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      className="print-overlay fixed inset-0 z-[100] overflow-y-auto bg-black/85 p-4 backdrop-blur-md sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-preview-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-4xl">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="invoice-preview-title" className="font-display text-xl text-white">
            Tax invoice preview
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {recordNav && recordNav.total > 1 && (
              <div className="flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.03] p-1">
                <button
                  type="button"
                  onClick={recordNav.onFirst}
                  disabled={recordNav.position <= 0}
                  className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  aria-label="First bill"
                  title="First bill"
                >
                  <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={recordNav.onPrev}
                  disabled={recordNav.position <= 0}
                  className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  aria-label="Previous bill"
                  title="Previous bill (←)"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[54px] text-center font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
                  {recordNav.position + 1} / {recordNav.total}
                </span>
                <button
                  type="button"
                  onClick={recordNav.onNext}
                  disabled={recordNav.position >= recordNav.total - 1}
                  className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  aria-label="Next bill"
                  title="Next bill (→)"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={recordNav.onLast}
                  disabled={recordNav.position >= recordNav.total - 1}
                  className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  aria-label="Last bill"
                  title="Last bill"
                >
                  <ChevronsRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs text-white/80 transition-colors hover:border-white/35 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Close
            </button>
            <button type="button" onClick={() => window.print()} className="btn-gold px-5 py-2.5 text-xs">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="print-bill-scroll overflow-x-auto pb-2">
          <article className="print-bill-container bill-serif min-w-[720px] border-[1.5px] border-black bg-white text-[11px] leading-snug text-black shadow-2xl">
            {/* Masthead */}
            <header className="grid grid-cols-[1fr_1.9fr_1fr] items-start gap-2 border-b border-black px-4 py-3">
              <div className="font-bold leading-relaxed">
                <p>GSTIN: {COMPANY.gstin}</p>
                <p>{COMPANY.udyam}</p>
              </div>
              <div className="text-center">
                <p className="text-[13px] font-bold tracking-[0.08em] underline underline-offset-2">
                  TAX INVOICE
                </p>
                <p className="mt-1 text-[32px] font-extrabold leading-none tracking-[0.04em]">
                  {COMPANY.name.toUpperCase()}
                </p>
                <p className="mt-2 font-bold uppercase leading-snug">
                  {COMPANY.addressLines[0]}
                  <br />
                  Karungalpatty
                  <br />
                  Salem-636006. Tamil Nadu
                </p>
              </div>
              <div className="text-right font-bold leading-relaxed">
                <p>Original for Recipient</p>
                {COMPANY.phones.map(phone => (
                  <p key={phone}>Cell: {cellDigits(phone)}</p>
                ))}
              </div>
            </header>

            {/* Buyer and invoice meta */}
            <section className="grid grid-cols-[1.55fr_1fr] border-b border-black">
              <div className="border-r border-black px-4 py-3">
                <p>
                  <span className="mr-2">To,</span>
                  <span className="font-bold">{buyerTitle}</span>
                </p>
                <div className="mt-0.5 pl-7 leading-relaxed">
                  {showContactLine && <p>Kind attn: {customer.name}</p>}
                  <p>{customer.address}</p>
                  <p>
                    {customer.city} - {customer.pincode}
                  </p>
                  <p className="uppercase">{customer.state}</p>
                  <p className="mt-2">GSTIN: {customer.gstin || 'Unregistered'}</p>
                  <p>State Code : {stateCode || '—'}</p>
                </div>
              </div>
              <dl className="px-4 py-3 leading-relaxed">
                <div className="flex gap-2">
                  <dt className="w-[92px] shrink-0">INVOICE No.</dt>
                  <dd className="shrink-0">:</dd>
                  <dd className="font-bold">{invoice.invoiceNo}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-[92px] shrink-0">INVOICE DATE</dt>
                  <dd className="shrink-0">:</dd>
                  <dd className="font-bold">{invoice.issuedAt}</dd>
                </div>
                <div className="mt-2 flex gap-2">
                  <dt className="w-[92px] shrink-0">Order No</dt>
                  <dd className="shrink-0">:</dd>
                  <dd />
                </div>
                <div className="flex gap-2">
                  <dt className="w-[92px] shrink-0">Order Date</dt>
                  <dd className="shrink-0">:</dd>
                  <dd className="font-bold">{invoice.orderDate ?? ''}</dd>
                </div>
              </dl>
            </section>

            {/* Transport details */}
            <section className="grid grid-cols-3 gap-x-4 border-b border-black px-4 py-2 leading-relaxed">
              <div>
                <TransportField label="No of bale" value={customer.bales} />
                <TransportField label="Transport" value={customer.transport} />
                <TransportField label="Place" value={customer.place} />
              </div>
              <div>
                <TransportField label="L/R No." value={customer.lrNo} />
                <TransportField label="L/R Date" value={customer.lrDate} />
                <TransportField label="L/R Through" value={customer.lrThrough} />
              </div>
              <div>
                <TransportField label="Weight" value={customer.weight} />
                <TransportField label="Freight" value={customer.freight} />
                <TransportField label="Mode" value={customer.mode} />
              </div>
            </section>

            {/* Line items */}
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-11" />
                <col />
                <col className="w-[66px]" />
                <col className="w-11" />
                <col className="w-16" />
                <col className="w-[50px]" />
                <col className="w-[78px]" />
                <col className="w-[96px]" />
              </colgroup>
              <thead>
                <tr className="border-b border-black text-center font-bold">
                  <th scope="col" className="border-r border-black px-1 py-1.5">S.No.</th>
                  <th scope="col" className="border-r border-black px-2 py-1.5">Description of Goods</th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">
                    HSN
                    <br />
                    CODE
                  </th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">Pes</th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">Meters</th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">
                    GST
                    <br />
                    Tax
                  </th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">Rate</th>
                  <th scope="col" className="px-1.5 py-1.5">Amount</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => {
                  const pesValue = line.pes ?? 1;
                  const pesDisplay =
                    line.unit === 'Kg'
                      ? `${pesValue} Kg`
                      : line.unit === 'Pes'
                        ? String(pesValue)
                        : line.unit === 'Meters'
                          ? '1'
                          : String(pesValue);
                  const metersDisplay = line.unit && line.unit !== 'Meters' ? '' : line.meters;
                  return (
                    <tr key={`${line.fabricId}-${index}`}>
                      <td className="border-r border-black px-1 pt-1.5 text-center font-semibold">{index + 1}</td>
                      <td className="border-r border-black px-2 pt-1.5 font-bold uppercase">{line.name}</td>
                      <td className="border-r border-black px-1.5 pt-1.5 text-center">{line.hsn}</td>
                      <td className="border-r border-black px-1 pt-1.5 text-center">{pesDisplay}</td>
                      <td className="border-r border-black px-1.5 pt-1.5 text-right">{metersDisplay}</td>
                      <td className="border-r border-black px-1 pt-1.5 text-center">{taxPercent}</td>
                      <td className="border-r border-black px-1.5 pt-1.5 text-right">{money(line.rate)}</td>
                      <td className="px-1.5 pt-1.5 text-right font-bold">{money(line.amount)}</td>
                    </tr>
                  );
                })}
                {Array.from({ length: fillerRows }).map((_, index) => (
                  <tr key={`filler-${index}`} aria-hidden="true">
                    <td className="h-7 border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td />
                  </tr>
                ))}
                {/* Delivery To */}
                <tr className="border-t border-black align-top">
                  <td colSpan={3} className="border-r border-black px-2 py-2">
                    <p className="font-bold">Delivery To</p>
                    <p className="mt-1 pl-4 leading-snug">{deliveryAddress}</p>
                  </td>
                  {Array.from({ length: 5 }).map((_, index) => (
                    <td
                      key={`delivery-${index}`}
                      className={`h-16 ${index < 4 ? 'border-r border-black' : ''}`}
                    />
                  ))}
                </tr>
                {/* Gross total */}
                <tr className="border-t border-black font-bold">
                  <td className="border-r border-black px-2 py-1.5 text-center">
                    Gross Total
                  </td>
                  <td className="border-r border-black px-1 py-1.5 text-center">{totalPes}</td>
                  <td className="border-r border-black px-1.5 py-1.5 text-right">
                    {totalMeters > 0 ? money(totalMeters) : ''}
                  </td>
                  <td className="border-r border-black px-1 py-1.5" />
                  <td className="border-r border-black px-1.5 py-1.5" />
                  <td className="px-1.5 py-1.5 text-right">{money(totals.gross)}</td>
                </tr>
              </tbody>
            </table>

            {/* Amount in words */}
            <p className="border-t border-black px-3 py-1.5">
              <span className="font-bold">Rupees: </span>
              {rupeeWords}
            </p>

            {/* Terms and totals */}
            <section className="grid grid-cols-[1.45fr_1fr] border-t border-black">
              <div className="border-r border-black px-3 py-2.5">
                <p className="font-bold underline underline-offset-2">Terms &amp; Conditions :</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 leading-snug">
                  <li>Interest will be charged @18% on bill, if payment not received within 15 days.</li>
                  <li>We are not responsible for any loss or damage in transit.</li>
                  <li>Goods once sold cannot be taken back under any circumstances.</li>
                  <li>All dispute subject to {COMPANY.jurisdiction.toUpperCase()} Jurisdiction.</li>
                </ol>
              </div>
              <div className="flex flex-col px-3 py-2.5">
                <dl className="space-y-1">
                  <div className="flex justify-between gap-4">
                    <dt>CASH DISCOUNT 2%</dt>
                    <dd className="tabular-nums">{money(totals.cashDiscount)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>SUB TOTAL</dt>
                    <dd className="tabular-nums">{money(totals.subTotal)}</dd>
                  </div>
                  {totals.interState ? (
                    <div className="flex justify-between gap-4">
                      <dt>Add : IGST {taxPercent}%</dt>
                      <dd className="tabular-nums">{money(totals.igst)}</dd>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between gap-4">
                        <dt>Add : CGST {taxPercent / 2}%</dt>
                        <dd className="tabular-nums">{money(totals.cgst)}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt>Add : SGST {taxPercent / 2}%</dt>
                        <dd className="tabular-nums">{money(totals.sgst)}</dd>
                      </div>
                    </>
                  )}
                </dl>
                <dl className="mt-auto space-y-1 pt-8">
                  <div className="flex justify-between gap-4">
                    <dt>Round Off</dt>
                    <dd className="tabular-nums">{totals.roundOff === 0 ? '0.00' : money(totals.roundOff)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t border-black pt-1 text-[13px] font-bold">
                    <dt>NET TOTAL</dt>
                    <dd className="tabular-nums">{money(totals.netTotal)}</dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Bank and signature */}
            <section className="grid grid-cols-[1.45fr_1fr] border-t border-black">
              <div className="border-r border-black px-3 py-2.5 font-bold uppercase leading-relaxed">
                <p>{COMPANY.bankLine}</p>
                <p>
                  IFSC NO: {COMPANY.ifsc} A/C NO. {COMPANY.account}
                </p>
              </div>
              <div className="px-3 py-2.5 text-right">
                <p className="font-bold">For {COMPANY.name.toUpperCase()}</p>
                <div className="h-12" aria-hidden="true" />
                <p className="font-bold">Authorised Signature</p>
              </div>
            </section>
          </article>
        </div>
      </div>
    </div>
  );
}
