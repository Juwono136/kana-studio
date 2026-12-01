import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kana Studio — Latihan Hiragana & Katakana Bahasa Jepang',
  description:
    'Aplikasi belajar dan latihan huruf Hiragana & Katakana bahasa Jepang lengkap untuk pemula, responsif dan tersimpan di cookie sesi.',
  openGraph: {
    title: 'Kana Studio — Latihan Hiragana & Katakana Bahasa Jepang',
    description:
      'Aplikasi belajar dan latihan huruf Hiragana & Katakana bahasa Jepang lengkap untuk pemula, responsif dan tersimpan di cookie sesi.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kana Studio — Latihan Hiragana & Katakana Bahasa Jepang',
    description:
      'Aplikasi belajar dan latihan huruf Hiragana & Katakana bahasa Jepang lengkap untuk pemula, responsif dan tersimpan di cookie sesi.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#FAF9F6] text-[#18181B] font-sans antialiased selection:bg-[#D9381E]/15 selection:text-[#B92B14]"
      >
        {children}
      </body>
    </html>
  );
}
