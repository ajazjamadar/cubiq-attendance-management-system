import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/workspace', '/features', '/about', '/privacy', '/terms'],
      disallow: ['/admin', '/administrator', '/employee', '/supervisor', '/account', '/api/'],
    },
  };
}
