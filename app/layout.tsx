import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'وفّر | قارن الأسعار ووفر أكثر',
  description: 'قارن أسعار المنتجات والعروض بين المتاجر.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#0A1A14',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
