import { motion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, Droplets, Globe, Leaf, Scissors } from 'lucide-react';
import { PROCESS_STEPS } from '../data/site';

const CREDENTIALS = [
  { icon: BadgeCheck, label: 'GI-tagged clusters' },
  { icon: Leaf, label: 'Azo-free natural dyes' },
  { icon: Droplets, label: 'Soft-water finishing' },
  { icon: Globe, label: 'Worldwide dispatch' },
];

const CRAFT_SWATCHES = [
  { pattern: 'kanjivaram', label: 'Korvai join', place: 'Kanchipuram' },
  { pattern: 'blockprint', label: 'Teak block', place: 'Sanganer' },
  { pattern: 'pashmina', label: 'Kani twill', place: 'Srinagar' },
];

export default function Craft() {
  return (
    <section id="craft" className="relative scroll-mt-24 overflow-hidden border-y border-white/5 bg-[#080a12] py-24 lg:py-32">
      <div
        className="pointer-events-none absolute -right-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[#7B2CBF]/10 blur-[140px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-40 bottom-0 h-[420px] w-[420px] rounded-full bg-[#D4AF37]/[0.07] blur-[130px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20 lg:px-10">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">The Craft</p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
            Four hands.
            <br />
            A <span className="gold-text">thousand threads.</span>
          </h2>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-white/60">
            Nothing here is extruded or printed in a factory. A single bolt passes through four
            stations — fibre, dye bath, loom and finish — and every station leaves a mark you can
            read in the cloth.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#invoice" className="btn-gold">
              Commission a weave
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href="#collections" className="btn-ghost">
              <Scissors className="h-4 w-4" aria-hidden="true" />
              Browse bolts
            </a>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-3">
            {CRAFT_SWATCHES.map((swatch, index) => (
              <motion.div
                key={swatch.pattern}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: index * 0.08, ease: 'easeOut' }}
                className={`group relative overflow-hidden rounded-xl border border-white/10 ${index === 1 ? 'mt-5' : ''}`}
              >
                <div className={`swatch swatch-${swatch.pattern} aspect-[3/4]`} />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                  <p className="font-display text-xs text-white">{swatch.label}</p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-white/55">
                    {swatch.place}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          <ul className="mt-9 grid gap-3 sm:grid-cols-2">
            {CREDENTIALS.map(item => (
              <li key={item.label} className="flex items-center gap-2.5 text-xs text-white/55">
                <item.icon className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        <ol className="relative">
          <span
            className="absolute bottom-6 left-[27px] top-6 hidden w-px bg-gradient-to-b from-[#D4AF37]/50 via-white/10 to-transparent sm:block"
            aria-hidden="true"
          />
          {PROCESS_STEPS.map((step, index) => (
            <motion.li
              key={step.index}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.55, delay: index * 0.05, ease: 'easeOut' }}
              className="group relative pb-10 last:pb-0"
            >
              <div className="flex gap-6">
                <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full border border-[#D4AF37]/40 bg-[#0b0e18] font-mono text-sm text-[#F0C75E] transition-colors duration-300 group-hover:border-[#D4AF37] group-hover:bg-[#D4AF37] group-hover:text-[#141002]">
                  {step.index}
                </span>
                <div className="pt-1">
                  <h3 className="font-display text-2xl font-semibold text-white">{step.title}</h3>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
                    {step.description}
                  </p>
                </div>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
