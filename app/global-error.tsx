'use client';

import ErrorPage from '@/app/error';

import './globals.css';

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ErrorPage retry={retry} />
      </body>
    </html>
  );
}
