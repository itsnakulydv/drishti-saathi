import { normalizeImportantDetails } from '@/src/utils/details';

describe('important details normalization', () => {
  test('categorizes English and Hindi string entries accurately', () => {
    const details = normalizeImportantDetails([
      'Date: 15 Jan 2027',
      'Room: 204',
      'Fee: Rs. 300',
      'Time: 10:30 AM',
      'Helpline: 011-5555-0192',
      'Location: Sector 12 Clinic',
      'निर्देश: खाने के बाद लें',
    ]);

    expect(details.map((d) => d.category)).toEqual([
      'date',
      'room',
      'price',
      'time',
      'phone',
      'location',
      'instruction',
    ]);
  });

  test('supports structured object items and ignores blanks', () => {
    const details = normalizeImportantDetails([
      { label: 'Amount', value: '₹450', category: 'price' },
      { label: 'Counter', value: '3' },
      '',
      null,
    ]);

    expect(details).toHaveLength(2);
    expect(details[0]).toMatchObject({ label: 'Amount', value: '₹450', category: 'price' });
    expect(details[1]).toMatchObject({ label: 'Counter', value: '3', category: 'room' });
  });
});
