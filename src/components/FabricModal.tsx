import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { Fabric } from '../types';
import { MAX_METERS_PER_LINE, clampMeters, formatINR } from '../lib/invoice';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface FabricModalProps {
  fabric: Fabric;
  onClose: () => void;
  onAdd: (fabricId: string, meters: number) => void;
}

export default function FabricModal({ fabric, onClose, onAdd }: FabricModalProps) {
  const [meters, setMeters] = useState(fabric.moq);
  const closeRef = useRef<HTMLButtonElement>(null);

  useModalBehavior(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const specs: Array<{ label: string; value: string }> = [
    { label: 'Origin', value: fabric.origin },
    { label: 'Composition', value: fabric.composition },
    { label: 'Weave', value: fabric.weave },
    { label: 'Weight', value: `${fabric.gsm} gsm` },
    { label: 'Width', value: `${fabric.widthCm} cm` },
    { label: 'Minimum order', value: `${fabric.moq} m` },
    { label: 'HSN code', value: fabric.hsn },
    { label: 'Category', value: fabric.category },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center overflow-y-auto bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fabric-modal-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-t-3xl border border-white/10 bg-[#0b0e18] shadow-panel sm:rounded-3xl md:grid-cols-[0.85fr_1.15fr]">
        <div className="relative min-h-[220px] overflow-hidden md:min-h-full">
          {fabric.image ? (
            <img
              src={fabric.image}
              alt={`${fabric.name} saree drape`}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className={`swatch swatch-${fabric.pattern} absolute inset-0 block`} aria-hidden="true" />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-[#0b0e18]/90 via-transparent to-black/20" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-white/80">
              {fabric.origin}
            </p>
            <p className="mt-1 font-display text-lg text-[#F7E7B4]">{fabric.badge}</p>
          </div>
        </div>

        <div className="relative max-h-[80vh] overflow-y-auto p-7 sm:p-8">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close fabric details"
            className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full border border-white/10 text-white/65 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F7E7B4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <p className="eyebrow pr-12">{fabric.category} · {fabric.hsn}</p>
          <h2 id="fabric-modal-title" className="mt-3 pr-12 font-display text-3xl font-semibold leading-tight text-white">
            {fabric.name}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/65">{fabric.description}</p>

          <dl className="mt-7 grid grid-cols-2 gap-x-5 gap-y-4 border-y border-white/10 py-6">
            {specs.map(spec => (
              <div key={spec.label}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">
                  {spec.label}
                </dt>
                <dd className="mt-1 text-sm text-white/85">{spec.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">Care</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {fabric.care.map(note => (
                <li key={note} className="flex items-start gap-2 text-xs leading-relaxed text-white/65">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-7 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">Metres</p>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMeters(value => clampMeters(value - 1))}
                  disabled={meters <= 1}
                  aria-label="Decrease metres"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/75 transition-colors hover:border-[#D4AF37]/60 hover:text-[#F7E7B4] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_METERS_PER_LINE}
                  value={meters}
                  onChange={event => setMeters(clampMeters(Number(event.target.value)))}
                  aria-label="Metres to add"
                  className="w-16 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-center font-mono text-sm text-white focus:border-[#D4AF37]/70 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setMeters(value => clampMeters(value + 1))}
                  disabled={meters >= MAX_METERS_PER_LINE}
                  aria-label="Increase metres"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/75 transition-colors hover:border-[#D4AF37]/60 hover:text-[#F7E7B4] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs text-white/45">m</span>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">
                {formatINR(fabric.pricePerMeter)} / m
              </p>
              <p className="mt-1 font-display text-2xl text-[#F7E7B4]">{formatINR(meters * fabric.pricePerMeter)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAdd(fabric.id, meters)}
            className="btn-gold mt-5 w-full"
          >
            Add {meters} m to ledger
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
