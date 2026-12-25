const browsers = [
  { name: 'Edge', pattern: /Edg\// },
  { name: 'Chrome', pattern: /Chrome\// },
  { name: 'Firefox', pattern: /Firefox\// },
  { name: 'Safari', pattern: /Safari\// },
] as const;

const oses = [
  { name: 'Windows', pattern: /Windows/ },
  { name: 'iOS', pattern: /iPhone|iPad|iPod/ },
  { name: 'macOS', pattern: /Mac OS X/ },
  { name: 'Android', pattern: /Android/ },
  { name: 'Linux', pattern: /Linux/ },
] as const;

/**
 * Converts a raw user-agent string into a human-readable device label.
 *
 * @param userAgent - The raw user-agent string, or null/empty when unavailable.
 * @returns A label like "Chrome on macOS", just the browser or OS when only one is known, or "Unknown device".
 */
export function describeUserAgent(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';

  let browser: string | null = null;
  let os: string | null = null;

  for (const { name, pattern } of browsers) {
    if (pattern.test(userAgent)) {
      browser = name;
      break;
    }
  }

  for (const { name, pattern } of oses) {
    if (pattern.test(userAgent)) {
      os = name;
      break;
    }
  }

  if (browser && os) return `${browser} on ${os}`;
  if (browser) return browser;
  if (os) return os;
  return 'Unknown device';
}
