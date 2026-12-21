import { useMemo } from 'react';
import { useI18n } from './i18n';
import { money } from './util';
import { roleLabel } from './role';

/** The data a share card needs for a photographer. */
export function useShareCard(creator) {
  const { t, L, lang } = useI18n();
  return useMemo(() => {
    if (!creator) return null;
    const role = roleLabel(t, creator);
    const city = t(`city.${creator.city}`);
    const w = creator.cover ?? creator.works[0];
    return {
      slug: creator.slug,
      image: w?.src ?? w?.thumb,
      tone: w?.tone,
      kicker: role,
      title: L(creator.name),
      line: city,
      price: creator.rate ? t('spot.rate', { n: money(creator.rate, lang) }) : undefined,
      priceLabel: t('profile.from'),
      description: L(creator.bio).slice(0, 180),
    };
  }, [creator, t, L, lang]);
}
