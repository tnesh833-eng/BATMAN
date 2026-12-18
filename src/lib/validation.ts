export function sanitizeHttpUrl(input: string | undefined | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidHttpUrl(input: string): boolean {
  return sanitizeHttpUrl(input) !== '';
}

export function sanitizeLocalOrHttpUrl(input: string | undefined | null): string {
  if (!input) return '';
  const trimmed = String(input).trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

export function sanitizeLinkedInProfileUrl(input: string | undefined | null): string {
  const safe = sanitizeHttpUrl(input);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
      if (parsed.pathname.length > 1) {
        return `https://www.linkedin.com${parsed.pathname.replace(/\/+$/, '')}`;
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizeEmailForDuplicateCheck(email: string | undefined | null): string {
  const raw = String(email ?? '').trim().toLowerCase();
  if (!raw || !raw.includes('@')) return '';
  const [localPart, domain] = raw.split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const plusIdx = localPart.indexOf('+');
    const cleanLocal = (plusIdx >= 0 ? localPart.slice(0, plusIdx) : localPart).replace(/\./g, '');
    return `${cleanLocal}@gmail.com`;
  }
  return `${localPart}@${domain}`;
}

export function normalizePhoneForDuplicateCheck(phone: string | undefined | null): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length < 7) return '';
  return digits.slice(-10);
}

export function normalizeLinkedInUrlForDuplicateCheck(url: string | undefined | null): string {
  const safe = sanitizeLinkedInProfileUrl(url);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    return parsed.pathname.toLowerCase().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function extractYouTubeId(url: string): string | null {
  const safe = sanitizeHttpUrl(url);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(url: string): string | null {
  const id = extractYouTubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d+]/g, '');
  return digits.length >= 7 && digits.length <= 16;
}
