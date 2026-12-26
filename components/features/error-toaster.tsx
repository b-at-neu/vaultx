'use client';

import { useEffect } from 'react';

import { toast } from 'sonner';

/** Global handler for exceptions thrown outside rendering, such as a server action failing in a form or dialog. */
export function ErrorToaster() {
  useEffect(() => {
    const handleRejection = ({ reason }: PromiseRejectionEvent) => {
      // Server actions that redirect also reject; Next.js handles those itself.
      if (reason?.digest?.startsWith('NEXT_REDIRECT')) return;

      toast.error('Something went wrong. Please try again.');
    };

    window.addEventListener('unhandledrejection', handleRejection);
    return () => window.removeEventListener('unhandledrejection', handleRejection);
  }, []);

  return null;
}
