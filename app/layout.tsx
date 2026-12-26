import type { Metadata } from 'next';

import { ErrorToaster } from '@/components/features/error-toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';

import './globals.css';

export const metadata: Metadata = { title: 'VaultX', description: 'Personal finance manager' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster position="bottom-right" />
          <ErrorToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
