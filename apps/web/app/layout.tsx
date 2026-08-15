import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reality Compiler — Build it. Break it. Prove it.',
  description:
    'Compile a natural-language requirement into a testable system design, then stress it with controlled failure scenarios.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
