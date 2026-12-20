import { useMemo } from 'react';
import { useI18n } from './i18n';
import { money } from './util';

/** The data a share card needs, for a photographer or one of their stories. */
export function useShareCard(creator, story = null) {
  const { t, L, lang } = useI18n();
  return useMemo(() => {
    if (!creator) return null;
    const role = t(`role.${creator.role}`);
    const city = t(`city.${creator.city}`);
    if (story) {
      const w = story.cover ?? story.works[0];
      return {
        storyId: story.id,
        image: w?.src ?? w?.thumb,
        tone: w?.tone,
        kicker: `${t('share.storyKicker')} · ${t('stories.frames', { n: story.works.length })}`,
        title: L(story.title),
        line: `${L(creator.name)} · ${role}`,
        description: L(story.text).slice(0, 180),
      };
    }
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
  }, [creator, story, t, L, lang]);
}
