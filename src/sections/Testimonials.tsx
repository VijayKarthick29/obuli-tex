import { motion } from 'framer-motion';
import { Quote, Star } from 'lucide-react';
import { TESTIMONIALS } from '../data/site';

export default function Testimonials() {
  return (
    <section className="relative scroll-mt-24 py-24 lg:py-28">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="eyebrow">Trade notes</p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
            Words from the <span className="gold-text">trade.</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((item, index) => (
            <motion.figure
              key={item.author}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: index * 0.07, ease: 'easeOut' }}
              className="panel flex flex-col p-7"
            >
              <div className="flex items-center justify-between">
                <Quote className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />
                <span className="flex gap-0.5" aria-label="Rated five out of five">
                  {Array.from({ length: 5 }).map((_, starIndex) => (
                    <Star
                      key={starIndex}
                      className="h-3 w-3 fill-[#D4AF37] text-[#D4AF37]"
                      aria-hidden="true"
                    />
                  ))}
                </span>
              </div>
              <blockquote className="mt-5 flex-1 text-[15px] leading-relaxed text-white/75">
                “{item.quote}”
              </blockquote>
              <figcaption className="mt-7 border-t border-white/10 pt-5">
                <p className="font-display text-base text-white">{item.author}</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                  {item.role} · {item.city}
                </p>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
