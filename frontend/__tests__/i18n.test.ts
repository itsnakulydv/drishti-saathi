import { en } from '@/src/i18n/en';
import { hi } from '@/src/i18n/hi';
import { interpolate } from '@/src/i18n';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.keys(obj).flatMap((key) => {
    const full = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return collectKeys(value as Record<string, unknown>, full);
    }
    return [full];
  });
}

describe('i18n parity', () => {
  test('English and Hindi dictionaries contain identical keys', () => {
    const enKeys = collectKeys(en as unknown as Record<string, unknown>).sort();
    const hiKeys = collectKeys(hi as unknown as Record<string, unknown>).sort();
    expect(hiKeys).toEqual(enKeys);
  });

  test('English and Hindi quickQuestions arrays have matching length', () => {
    expect(hi.ask.quickQuestions.length).toBe(en.ask.quickQuestions.length);
  });

  test('interpolate replaces template variables cleanly', () => {
    expect(interpolate('Saved {count} items', { count: 4 })).toBe('Saved 4 items');
    expect(interpolate('Keep {missing}', {})).toBe('Keep {missing}');
  });
});
