import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kana Studio by Onigiroku — Latihan Hiragana, Katakana & JLPT N5',
  description:
    'Aplikasi belajar dan latihan huruf Hiragana, Katakana, serta JLPT N5 (Kosakata, Kanji & Bunpou) lengkap oleh Onigiroku.',
  icons: {
    icon: [{ url: '/assets/aistudio/onigiri_4cf004bb.png', type: 'image/png' }],
    shortcut: '/assets/aistudio/onigiri_4cf004bb.png',
    apple: '/assets/aistudio/onigiri_4cf004bb.png',
  },
  openGraph: {
    title: 'Kana Studio by Onigiroku — Latihan Hiragana, Katakana & JLPT N5',
    description:
      'Aplikasi belajar dan latihan huruf Hiragana, Katakana, serta JLPT N5 (Kosakata, Kanji & Bunpou) lengkap oleh Onigiroku.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kana Studio by Onigiroku — Latihan Hiragana, Katakana & JLPT N5',
    description:
      'Aplikasi belajar dan latihan huruf Hiragana, Katakana, serta JLPT N5 (Kosakata, Kanji & Bunpou) lengkap oleh Onigiroku.',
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
