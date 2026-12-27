import { DetailCategory, ImportantDetail } from '@/src/types/api';

function detectCategory(text: string): DetailCategory {
  const lower = text.toLowerCase();

  if (
    /\b(room|rm|ward|cabin|hall|counter|gate|platform|floor|suite)\b/.test(lower) ||
    /(कमरा|कक्ष|वार्ड|काउंटर|गेट|प्लेटफ़ॉर्म|प्लेटफॉर्म|मंजिल)/.test(text)
  ) {
    return 'room';
  }

  if (
    /\b(price|fee|cost|total|amount|rs\.?|inr|rupees|mrp|fare|charge|paid|due)\b/.test(lower) ||
    /(₹|कुल|कीमत|मूल्य|शुल्क|फीस|रुपये|किराया|बिल)/.test(text)
  ) {
    return 'price';
  }

  if (
    /\b(date|dob|exp|expiry|expires|valid|due date|deadline|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/.test(
      lower
    ) ||
    /\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(text) ||
    /(तारीख|दिनांक|अंतिम तिथि|वैधता|समाप्ति)/.test(text)
  ) {
    return 'date';
  }

  if (
    /\b(time|am|pm|hours?|hrs?|timing|open|close|schedule)\b/.test(lower) ||
    /\b\d{1,2}:\d{2}\b/.test(text) ||
    /(समय|बजे)/.test(text)
  ) {
    return 'time';
  }

  if (
    /\b(phone|tel|call|mobile|helpline|contact)\b/.test(lower) ||
    /(फ़ोन|फोन|संपर्क|हेल्पलाइन|कॉल|\+91|\b\d{10}\b)/.test(text)
  ) {
    return 'phone';
  }

  if (
    /\b(location|address|street|road|block|sector|near|clinic|hospital|station|depot|building|city)\b/.test(
      lower
    ) ||
    /(पता|स्थान|सड़क|रोड|सेक्टर|क्लिनिक|अस्पताल|स्टेशन|भवन|शहर)/.test(text)
  ) {
    return 'location';
  }

  if (
    /\b(take|drink|apply|avoid|bring|carry|show|submit|visit|instruction|dosage|dose|warning|note|before|after)\b/.test(
      lower
    ) ||
    /(निर्देश|लें|लाएं|दिखाएं|जमा करें|चेतावनी|सावधानी|पहले|बाद)/.test(text)
  ) {
    return 'instruction';
  }

  return 'general';
}

function splitLabelAndValue(raw: string): { label: string; value: string } {
  const colonIndex = raw.indexOf(':');
  if (colonIndex > 0 && colonIndex < 36) {
    const label = raw.slice(0, colonIndex).trim();
    const value = raw.slice(colonIndex + 1).trim();
    if (label && value) {
      return { label, value };
    }
  }
  return { label: '', value: raw.trim() };
}

/**
 * Normalizes backend `important_details` items (which may be strings or objects)
 * into strongly-typed, categorized UI entries.
 */
export function normalizeImportantDetails(rawItems: unknown): ImportantDetail[] {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  return rawItems
    .map((item, index): ImportantDetail | null => {
      if (typeof item === 'string') {
        const cleaned = item.trim();
        if (!cleaned) return null;
        const { label, value } = splitLabelAndValue(cleaned);
        return {
          id: `detail-${index}`,
          label,
          value,
          category: detectCategory(cleaned),
          raw: cleaned,
        };
      }

      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        const label =
          typeof record.label === 'string'
            ? record.label.trim()
            : typeof record.type === 'string'
              ? record.type.trim()
              : typeof record.key === 'string'
                ? record.key.trim()
                : '';
        const value =
          typeof record.value === 'string'
            ? record.value.trim()
            : typeof record.text === 'string'
              ? record.text.trim()
              : typeof record.content === 'string'
                ? record.content.trim()
                : typeof record.value === 'number'
                  ? String(record.value)
                  : '';

        const combined = label && value ? `${label}: ${value}` : value || label;
        if (!combined) return null;

        const explicitCategory =
          typeof record.category === 'string' ? record.category.toLowerCase() : '';
        const validCategories: DetailCategory[] = [
          'date',
          'time',
          'room',
          'price',
          'location',
          'instruction',
          'phone',
          'general',
        ];
        const category = validCategories.includes(explicitCategory as DetailCategory)
          ? (explicitCategory as DetailCategory)
          : detectCategory(combined);

        return {
          id: `detail-${index}`,
          label,
          value: value || label,
          category,
          raw: combined,
        };
      }

      return null;
    })
    .filter((entry): entry is ImportantDetail => entry !== null);
}

export function formatRelativeTime(isoDate: string, language: 'en' | 'hi'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (language === 'hi') {
    if (diffMin < 1) return 'अभी';
    if (diffMin < 60) return `${diffMin} मिनट पहले`;
    if (diffHr < 24) return `${diffHr} घंटे पहले`;
    if (diffDay === 1) return 'कल';
    if (diffDay < 7) return `${diffDay} दिन पहले`;
    return date.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
  }

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
