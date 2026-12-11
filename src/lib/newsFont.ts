import { Source_Serif_4 } from 'next/font/google'

/** Serif text face for news article bodies only, so other pages don't download it. */
export const newsSerif = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-news-serif',
  display: 'swap',
  weight: ['400', '600'],
  style: ['normal', 'italic'],
})
