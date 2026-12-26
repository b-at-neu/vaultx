'use client';

import ErrorPage from '@/app/error';

import './globals.css';

export default function GlobalError() {
  return (
    <html lang="en">
      <body className="antialiased">
        <ErrorPage />
      </body>
    </html>
  );
}
