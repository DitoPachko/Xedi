import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import CreatorCard from '../components/CreatorCard';
import { SectionHead } from '../components/Reveal';

export default function Creators() {
  const { t, L, lang } = useI18n();
  const { creators: CREATORS } = useCatalog();
  // Max photographers first, then by name.
  const sorted = [...CREATORS].sort((a, b) => (a.plan === 'max' ? 0 : 1) - (b.plan === 'max' ? 0 : 1) || L(a.name).localeCompare(L(b.name), lang));

  return (
    <section id="creators" className="relative py-24 md:py-36">
      <SectionHead index="05" title={t('creators.title')} sub={t('creators.sub')} />
      <motion.ul
        className="container-x grid grid-cols-1 gap-4 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ staggerChildren: 0.06 }}
      >
        {sorted.map(c => {
          return (
            <motion.li
              key={c.slug}
              variants={{ hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
              <CreatorCard creator={c} />
            </motion.li>
          );
        })}
      </motion.ul>
    </section>
  );
}
