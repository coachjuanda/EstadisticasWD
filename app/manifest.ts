import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wild Dogs Hockey Club',
    short_name: 'Wild Dogs',
    description: 'Estadísticas y gestión deportiva — Wild Dogs Hockey Club (Hockey.One)',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1840f0',
    lang: 'es',
    icons: [
      {
        src: '/icon-rinos-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-rinos-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
