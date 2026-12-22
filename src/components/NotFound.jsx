import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useRouter } from '../lib/router';
import SpecularButton from './motion/SpecularButton';

const ease = [0.16, 1, 0.3, 1];

/** For an address that leads nowhere: a wrong link, a renamed username, a removed page. */
export default function NotFound({ title }) {
  const { t } = useI18n();
  const { navigate } = useRouter();
  return (
    <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-6 pb-16 pt-32">
      <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}
        className="font-display text-[clamp(5rem,3rem+9vw,11rem)] font-medium leading-[0.85] tracking-[-0.06em] text-ink/15" aria-hidden>
        404
      </motion.p>
      <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08, ease }}
        className="max-w-[22ch] text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium leading-[1.1] tracking-[-0.03em]">
        {title ?? t('nf.title')}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7, delay: 0.16 }} className="max-w-[52ch] text-[15px] leading-relaxed text-muted">
        {t('nf.sub')}
      </motion.p>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7, delay: 0.24 }} className="mt-2 flex flex-wrap gap-2">
        <SpecularButton onClick={() => navigate('')}>{t('profile.home')}</SpecularButton>
        <SpecularButton variant="ghost" onClick={() => navigate('#creators')}>{t('nf.creators')}</SpecularButton>
      </motion.div>
    </div>
  );
}
