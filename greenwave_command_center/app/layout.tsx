import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Green Wave Command Center',
  description: 'AI + Quantum-assisted Traffic Operations Dashboard'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
