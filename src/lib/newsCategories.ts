// No server imports here: the admin editor (a client component) uses this list too.

/** Sections of the real estate news page. Slugs are stored on each article, so never rename one. */
export const NEWS_CATEGORIES = [
  { slug: 'forum-data', label: 'From our forum data', desc: 'Stories built from reviews and discussions on IndiaPropertyTalk' },
  { slug: 'market', label: 'Market news', desc: 'Launches, prices and demand in Indian cities' },
  { slug: 'policy', label: 'RERA & policy', desc: 'RERA orders, stamp duty, taxes and rules that affect buyers' },
  { slug: 'home-loans', label: 'Home loans', desc: 'Interest rates, bank offers and eligibility changes' },
  { slug: 'analysis', label: 'Analysis', desc: 'Explainers and opinion from our editors' },
] as const

export type NewsCategory = (typeof NEWS_CATEGORIES)[number]['slug']

export function getNewsCategory(slug: string) {
  return NEWS_CATEGORIES.find((c) => c.slug === slug) ?? NEWS_CATEGORIES[1]
}

/** Reactions readers can leave on an article. Keys are stored, so never rename one. */
export const NEWS_REACTIONS = [
  { key: 'useful', emoji: '👍', label: 'Useful' },
  { key: 'insightful', emoji: '💡', label: 'Insightful' },
  { key: 'surprising', emoji: '😮', label: 'Surprising' },
  { key: 'worrying', emoji: '😟', label: 'Worrying' },
] as const

export type NewsReactionKey = (typeof NEWS_REACTIONS)[number]['key']
