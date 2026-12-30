import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import LiquidEther from '../components/LiquidEther';

const STATS = [
  { value: '8', label: 'Signature weaves' },
  { value: '120+', label: 'Artisan families' },
  { value: '32', label: 'Countries shipped' },
  { value: '100%', label: 'Natural fibre' },
];

export default function Hero() {
  return (
    <section id="top" className="relative min-h-[100svh] w-full overflow-hidden bg-[#05060c]">
      <div className="absolute inset-0" aria-hidden="true">
        <LiquidEther
          colors={['#1D0B3F', '#4C1D95', '#7B2CBF', '#D4AF37']}
          intensity={1.15}
          mouseForce={18}
          cursorSize={130}
          persistence={0.7}
          viscosity={0.08}
          resolution={0.6}
          bounceEdges={false}
          clickBurst
          autoDemo
          autoSpeed={0.45}
          autoIntensity={1.05}
          autoResumeDelay={1200}
          intro
          lightMode={false}
          backgroundColor="#05060c"
          maxDevicePixelRatio={1.75}
        />
      </div>

      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,_rgba(5,6,12,0.9)_0%,_rgba(5,6,12,0.66)_36%,_rgba(5,6,12,0.18)_68%,_rgba(5,6,12,0.32)_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_25%,_rgba(5,6,12,0.6)_85%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-[#070910]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-7xl flex-col justify-center px-6 pb-24 pt-32 lg:px-10">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-black/30 px-4 py-1.5 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
            <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/80">
              Textiles &amp; Silks · Salem · Tamil Nadu
            </span>
          </p>

          <h1 className="mt-7 font-display text-5xl font-semibold leading-[0.98] tracking-tight text-white sm:text-6xl lg:text-[5.6rem]">
            Cloth that carries
            <br />
            a <span className="gold-text">memory.</span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-relaxed text-white/65 lg:text-lg">
            Heritage weaves from Kanchipuram, Chanderi, Bhagalpur and Srinagar — sourced at the
            loom, dyed with earth, and finished by hand. Cut by the metre at our Salem shop,
            shipped across India and worldwide.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href="#collections" className="btn-gold">
              Explore the collection
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href="#invoice" className="btn-ghost">
              Build an invoice
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.26em] text-white/35">
            Move your cursor to stir the dye · Click to make a splash
          </p>
        </div>

        <dl className="mt-14 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 backdrop-blur-md sm:grid-cols-4">
          {STATS.map(stat => (
            <div key={stat.label} className="flex flex-col bg-[#070910]/70 px-5 py-4">
              <dt className="order-2 mt-1 block font-mono text-[9px] uppercase tracking-[0.22em] text-white/45">
                {stat.label}
              </dt>
              <dd className="order-1 font-display text-2xl font-semibold text-[#F7E7B4]">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 lg:flex">
        <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/35">Scroll</span>
        <span className="relative h-10 w-px overflow-hidden bg-white/15">
          <span className="animate-scroll-cue absolute left-0 top-0 h-1/2 w-px bg-[#D4AF37]" />
        </span>
        <ArrowDown className="h-3.5 w-3.5 text-[#D4AF37]/80" aria-hidden="true" />
      </div>
    </section>
  );
}
