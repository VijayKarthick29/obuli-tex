import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Plus, Sparkles } from 'lucide-react';
import type { Fabric } from '../types';
import { FABRICS, FABRIC_CATEGORIES } from '../data/fabrics';
import { formatINRCompact } from '../lib/invoice';
import FabricModal from '../components/FabricModal';

interface CollectionsProps {
  onAdd: (fabricId: string, meters: number) => void;
}

export default function Collections({ onAdd }: CollectionsProps) {
  const [category, setCategory] = useState<(typeof FABRIC_CATEGORIES)[number]>('All');
  const [selected, setSelected] = useState<Fabric | null>(null);

  const visible = useMemo(
    () => (category === 'All' ? FABRICS : FABRICS.filter(fabric => fabric.category === category)),
    [category],
  );

  return (
    <section id="collections" className="relative scroll-mt-24 py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">The Collection</p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
              Eight looms. <span className="gold-text">One standard.</span>
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/55">
              Every fabric below is woven in small batches, priced by the metre, and ready for
              your label, studio or wardrobe. Add to the ledger to build a GST invoice as you go.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter fabrics by fibre">
            {FABRIC_CATEGORIES.map(option => {
              const active = category === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(option)}
                  className={`chip ${
                    active
                      ? 'border-[#D4AF37]/60 bg-[#D4AF37]/10 text-[#F7E7B4]'
                      : 'border-white/10 bg-white/[0.02] text-white/55 hover:border-white/25 hover:text-white/85'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <motion.div
          key={category}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {visible.map(fabric => (
            <article
              key={fabric.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e18] transition-all duration-500 hover:-translate-y-1 hover:border-[#D4AF37]/40 hover:shadow-gold"
            >
              <button
                type="button"
                onClick={() => setSelected(fabric)}
                className="relative block aspect-[4/3] w-full overflow-hidden text-left"
                aria-label={`View details for ${fabric.name}`}
              >
                {fabric.image ? (
                  <img
                    src={fabric.image}
                    alt={`${fabric.name} saree drape`}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <span
                    className={`swatch swatch-${fabric.pattern} absolute inset-0 block transition-transform duration-700 group-hover:scale-105`}
                  />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-[#0b0e18] via-transparent to-black/25" />
                <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/35 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/85 backdrop-blur-md">
                  {fabric.badge}
                </span>
                <span className="absolute bottom-4 left-4 font-mono text-[10px] uppercase tracking-[0.22em] text-white/80">
                  {fabric.origin}
                </span>
              </button>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg leading-snug text-white">
                    <button
                      type="button"
                      onClick={() => setSelected(fabric)}
                      className="text-left transition-colors hover:text-[#F7E7B4]"
                    >
                      {fabric.name}
                    </button>
                  </h3>
                  <span className="whitespace-nowrap font-mono text-xs text-[#E8C97A]">
                    {formatINRCompact(fabric.pricePerMeter)}
                    <span className="text-white/40"> /m</span>
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-white/45">{fabric.composition}</p>
                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-white/60">
                  {fabric.description}
                </p>

                <div className="mt-5 flex items-center gap-2 border-t border-white/5 pt-4">
                  <button
                    type="button"
                    onClick={() => onAdd(fabric.id, fabric.moq)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs font-medium text-white/85 transition-all duration-300 hover:border-[#D4AF37]/50 hover:text-[#F7E7B4]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add {fabric.moq} m to ledger
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(fabric)}
                    aria-label={`Open details for ${fabric.name}`}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-white/60 transition-colors hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </motion.div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-r from-[#D4AF37]/[0.07] via-transparent to-[#7B2CBF]/[0.08] px-6 py-5 sm:flex-row sm:items-center">
          <p className="flex items-center gap-3 text-sm text-white/65">
            <Sparkles className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
            Need a custom colourway or a bolt longer than 100 metres? We dye and weave to order.
          </p>
          <a href="#invoice" className="btn-ghost shrink-0 px-5 py-2.5 text-xs">
            Build your ledger
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {selected && (
        <FabricModal
          fabric={selected}
          onClose={() => setSelected(null)}
          onAdd={(fabricId, meters) => {
            onAdd(fabricId, meters);
            setSelected(null);
          }}
        />
      )}
    </section>
  );
}
