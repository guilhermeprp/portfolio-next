import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/config/site'
import { IS_INDEXABLE } from '@/shared/seo/indexing'

export default function robots(): MetadataRoute.Robots {
  return IS_INDEXABLE
    ? { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` }
    : { rules: { userAgent: '*', disallow: '/' } }
}
