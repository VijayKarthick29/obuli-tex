import { MARQUEE_ITEMS } from '../data/site';

function MarqueeRow() {
  return (
    <div className="flex shrink-0 items-center" aria-hidden="true">
      {MARQUEE_ITEMS.map(item => (
        <span key={item} className="flex items-center">
          <span className="whitespace-nowrap px-6 font-display text-sm uppercase tracking-[0.32em] text-white/55">
            {item}
          </span>
          <span className="text-[10px] text-[#D4AF37]">✦</span>
        </span>
      ))}
    </div>
  );
}

export default function Marquee() {
  return (
    <div className="relative border-y border-white/5 bg-[#080a12] py-5">
      <div className="marquee-mask flex overflow-hidden">
        <div className="animate-marquee flex w-max hover:[animation-play-state:paused]">
          <MarqueeRow />
          <MarqueeRow />
        </div>
      </div>
      <span className="sr-only">Our fabrics: {MARQUEE_ITEMS.join(', ')}</span>
    </div>
  );
}
