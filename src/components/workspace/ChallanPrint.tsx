import { useEffect, useRef } from 'react';
import { Printer, X } from 'lucide-react';
import type { DeliveryChallan, Party } from '../../lib/erp';
import { formatQty, isoToDisplay, unitShort } from '../../lib/erp';
import { COMPANY } from '../../data/site';
import { useModalBehavior } from '../../hooks/useModalBehavior';

export type ChallanPrintMode = 'challan' | 'packing';

interface ChallanPrintProps {
  challan: DeliveryChallan;
  party: Party | undefined;
  initialMode: ChallanPrintMode;
  onClose: () => void;
  onModeChange: (mode: ChallanPrintMode) => void;
}

const MIN_ROWS = 7;

export default function ChallanPrint({ challan, party, initialMode, onClose, onModeChange }: ChallanPrintProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalBehavior(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const title = initialMode === 'challan' ? 'DELIVERY CHALLAN' : 'PACKING SLIP';
  const totalQty = challan.lines.reduce((sum, line) => sum + line.qty, 0);
  const filler = Math.max(0, MIN_ROWS - challan.lines.length);
  const deliveryAddress = party
    ? [party.address, [party.city, party.pincode].filter(Boolean).join(' - '), party.state].filter(Boolean).join(', ')
    : '';

  return (
    <div
      className="print-overlay fixed inset-0 z-[100] overflow-y-auto bg-black/85 p-4 backdrop-blur-md sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} preview`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-4xl">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
            {(['challan', 'packing'] as const).map(mode => (
              <button
                key={mode}
                type="button"
                onClick={() => onModeChange(mode)}
                className={`rounded-full px-4 py-1.5 text-xs transition-colors ${
                  initialMode === mode ? 'bg-[#D4AF37] text-[#141002]' : 'text-white/60 hover:text-white'
                }`}
              >
                {mode === 'challan' ? 'Delivery Challan' : 'Packing Slip'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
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
            <header className="grid grid-cols-[1fr_1.9fr_1fr] items-start gap-2 border-b border-black px-4 py-3">
              <div className="font-bold leading-relaxed">
                <p>GSTIN: {COMPANY.gstin}</p>
                <p>{COMPANY.udyam}</p>
              </div>
              <div className="text-center">
                <p className="text-[13px] font-bold tracking-[0.08em] underline underline-offset-2">{title}</p>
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
                <p>{initialMode === 'challan' ? 'Original for Consignee' : 'With Goods'}</p>
                {COMPANY.phones.map(phone => (
                  <p key={phone}>Cell: {phone.replace(/^\+91\s?/, '').replace(/\s/g, '')}</p>
                ))}
              </div>
            </header>

            <section className="grid grid-cols-[1.55fr_1fr] border-b border-black">
              <div className="border-r border-black px-4 py-3">
                <p>
                  <span className="mr-2">To,</span>
                  <span className="font-bold">M/s. {party?.name ?? 'Unknown party'}</span>
                </p>
                <div className="mt-0.5 pl-7 leading-relaxed">
                  {party?.contact && <p>Kind attn: {party.contact}</p>}
                  {party?.address && <p>{party.address}</p>}
                  {party && (
                    <p>
                      {party.city}
                      {party.pincode ? ` - ${party.pincode}` : ''}
                    </p>
                  )}
                  <p className="uppercase">{party?.state ?? 'Tamil Nadu'}</p>
                  {party?.gstin && <p className="mt-2">GSTIN: {party.gstin}</p>}
                </div>
              </div>
              <dl className="px-4 py-3 leading-relaxed">
                <div className="flex gap-2">
                  <dt className="w-[112px] shrink-0">{initialMode === 'challan' ? 'D.C. No.' : 'Slip No.'}</dt>
                  <dd>:</dd>
                  <dd className="font-bold">{challan.dcNo}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-[112px] shrink-0">Date</dt>
                  <dd>:</dd>
                  <dd className="font-bold">{isoToDisplay(challan.date)}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-[112px] shrink-0">No of bales</dt>
                  <dd>:</dd>
                  <dd className="font-bold">{challan.bales || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="grid grid-cols-3 gap-x-4 border-b border-black px-4 py-2 leading-relaxed">
              <div>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">Vehicle</span><span>:</span><span className="font-semibold">{challan.vehicle || '\u00A0'}</span></p>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">L/R No.</span><span>:</span><span className="font-semibold">{challan.lrNo || '\u00A0'}</span></p>
              </div>
              <div>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">L/R Date</span><span>:</span><span className="font-semibold">{challan.lrDate || '\u00A0'}</span></p>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">Through</span><span>:</span><span className="font-semibold">{challan.through || '\u00A0'}</span></p>
              </div>
              <div>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">Place</span><span>:</span><span className="font-semibold">{challan.place || '\u00A0'}</span></p>
                <p className="flex gap-2"><span className="w-[76px] shrink-0">Delivery</span><span>:</span><span className="truncate font-semibold">{party?.city || 'Salem'}</span></p>
              </div>
            </section>

            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-12" />
                <col />
                <col className="w-[86px]" />
                <col className="w-[90px]" />
                <col className="w-[70px]" />
              </colgroup>
              <thead>
                <tr className="border-b border-black text-center font-bold">
                  <th scope="col" className="border-r border-black px-1 py-1.5">S.No.</th>
                  <th scope="col" className="border-r border-black px-2 py-1.5">Description of Goods</th>
                  <th scope="col" className="border-r border-black px-1 py-1.5">HSN Code</th>
                  <th scope="col" className="border-r border-black px-2 py-1.5">Quantity</th>
                  <th scope="col" className="px-1 py-1.5">Unit</th>
                </tr>
              </thead>
              <tbody>
                {challan.lines.map((line, index) => (
                  <tr key={`${line.itemId}-${index}`}>
                    <td className="border-r border-black px-1 pt-1.5 text-center font-semibold">{index + 1}</td>
                    <td className="border-r border-black px-2 pt-1.5 font-bold uppercase">{line.name}</td>
                    <td className="border-r border-black px-1.5 pt-1.5 text-center">{line.hsn}</td>
                    <td className="border-r border-black px-2 pt-1.5 text-right font-semibold">{formatQty(line.qty)}</td>
                    <td className="px-1 pt-1.5 text-center uppercase">{unitShort(line.unit)}</td>
                  </tr>
                ))}
                {Array.from({ length: filler }).map((_, index) => (
                  <tr key={`filler-${index}`} aria-hidden="true">
                    <td className="h-7 border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td className="border-r border-black" />
                    <td />
                  </tr>
                ))}
                <tr className="border-t border-black font-bold">
                  <td colSpan={3} className="border-r border-black px-2 py-1.5 text-right">Total Quantity</td>
                  <td className="border-r border-black px-2 py-1.5 text-right">{formatQty(totalQty)}</td>
                  <td className="px-1 py-1.5 text-center">—</td>
                </tr>
              </tbody>
            </table>

            <section className="border-t border-black px-3 py-2">
              <p><span className="font-bold">Deliver To: </span>{deliveryAddress || '—'}</p>
              {challan.notes && <p className="mt-1"><span className="font-bold">Remarks: </span>{challan.notes}</p>}
            </section>

            <section className="grid grid-cols-2 border-t border-black">
              <div className="border-r border-black px-3 py-2.5">
                <p className="font-bold underline underline-offset-2">Declaration</p>
                <p className="mt-1 leading-snug">
                  {initialMode === 'challan'
                    ? 'The goods described above are delivered for onward supply and remain subject to the terms of sale.'
                    : 'This slip lists the contents packed in the bales above. Please verify quantities on receipt.'}
                </p>
              </div>
              <div className="flex flex-col px-3 py-2.5 text-right">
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
