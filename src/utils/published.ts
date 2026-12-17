import type { CollectionEntry } from 'astro:content';

// Article publié = pas un brouillon ET sa date est atteinte (blog-pixelium#4).
// `date` (z.coerce.date) vaut minuit UTC du jour indiqué : le rebuild quotidien de
// 05:00 UTC (.github/workflows/deploy.yml) publie donc l'article le matin du jour J.
// Même règle dans scripts/og/gen-og.mjs, sinon la carte OG révèle le titre avant.
export function isPublished(post: CollectionEntry<'posts'>, now: Date = new Date()): boolean {
  return !post.data.draft && post.data.date.getTime() <= now.getTime();
}
