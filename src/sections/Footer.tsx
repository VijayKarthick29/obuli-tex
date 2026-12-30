import { useState, type FormEvent } from 'react';
import { ArrowUp, Check, Clock, MapPin, Phone, Send } from 'lucide-react';
import { COMPANY } from '../data/site';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'done'>('idle');

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setStatus('error');
      return;
    }
    setStatus('done');
    setEmail('');
  };

  return (
    <footer id="atelier" className="relative scroll-mt-24 overflow-hidden pt-24">
      <div
        className="pointer-events-none absolute -bottom-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[#7B2CBF]/10 blur-[150px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <div className="grid gap-12 border-b border-white/10 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <div>
            <p className="eyebrow">Visit the shop</p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
              Come feel <span className="gold-text">the loom.</span>
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/55">
              The shop in Karungalpatty, Salem holds over four hundred bolts, swatch cards and
              loom samples. Walk in for a hand-feel of cloth — or call us and we will send
              swatches to your studio.
            </p>

            <ul className="mt-9 space-y-5 text-sm">
              <li className="flex items-start gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#D4AF37]/30 text-[#D4AF37]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Atelier</p>
                  <address className="mt-1 not-italic leading-relaxed text-white/80">
                    {COMPANY.addressLines.map(line => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </address>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#D4AF37]/30 text-[#D4AF37]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Hours</p>
                  <p className="mt-1 leading-relaxed text-white/80">
                    Monday – Saturday · 10:00 – 19:00 IST
                    <br />
                    Sunday by appointment
                  </p>
                </div>
              </li>
              <li className="flex flex-wrap items-start gap-x-8 gap-y-3">
                {COMPANY.phones.map(phone => (
                  <a
                    key={phone}
                    href={`tel:${phone.replace(/\s/g, '')}`}
                    className="flex items-center gap-3 text-white/75 transition-colors hover:text-[#F0C75E]"
                  >
                    <Phone className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                    {phone}
                  </a>
                ))}
              </li>
            </ul>
          </div>

          <div className="panel p-7 sm:p-9">
            <p className="eyebrow">The Loom Letter</p>
            <h3 className="mt-3 font-display text-2xl text-white">New bolts, first look.</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/55">
              One letter a month: fresh batches, dye lots, and the stories behind the looms. No
              noise, unsubscribe whenever.
            </p>

            {status === 'done' ? (
              <div className="mt-7 flex items-start gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/[0.07] p-4 text-sm text-[#F7E7B4]" role="status">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                You are on the list. The next letter leaves with the full moon.
              </div>
            ) : (
              <form onSubmit={handleSubscribe} noValidate className="mt-7">
                <label htmlFor="newsletter-email" className="field-label">
                  Email address
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="newsletter-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@studio.in"
                    value={email}
                    onChange={event => {
                      setEmail(event.target.value);
                      if (status === 'error') setStatus('idle');
                    }}
                    aria-invalid={status === 'error' ? true : undefined}
                    aria-describedby={status === 'error' ? 'newsletter-error' : undefined}
                    className={`field-input flex-1 ${status === 'error' ? 'field-input-error' : ''}`}
                  />
                  <button type="submit" className="btn-gold shrink-0 px-5 py-2.5 text-xs">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Subscribe
                  </button>
                </div>
                {status === 'error' && (
                  <p id="newsletter-error" className="mt-2 text-xs text-red-300">
                    Enter a valid email address to subscribe.
                  </p>
                )}
              </form>
            )}

            <div className="mt-8 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
              {[
                { label: 'Dispatch', value: '3–5 working days' },
                { label: 'Swatch cards', value: 'Complimentary' },
                { label: 'Shipping', value: 'Worldwide' },
              ].map(item => (
                <div key={item.label}>
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/35">{item.label}</p>
                  <p className="mt-1 text-sm text-white/75">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-xs text-white/40">
            <span>© {CURRENT_YEAR} Obuli Tex</span>
            <span className="font-mono uppercase tracking-[0.16em]">GSTIN {COMPANY.gstin}</span>
            <span className="font-mono uppercase tracking-[0.16em]">{COMPANY.udyam}</span>
            <span className="font-mono uppercase tracking-[0.16em]">Karungalpatty · Salem</span>
          </div>
          <a href="#top" className="btn-ghost w-fit px-4 py-2 text-xs">
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            Back to top
          </a>
        </div>

        <p
          className="pointer-events-none -mb-[2vw] select-none text-center font-display text-[17vw] font-bold leading-none tracking-[0.08em] text-white/[0.035]"
          aria-hidden="true"
        >
          OBULI TEX
        </p>
      </div>
    </footer>
  );
}
