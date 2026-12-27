import { getDemoAnalyzeResult, getDemoAskResult } from '@/src/services/demoService';
import { buildScanContext } from '@/src/services/api';

describe('demoService safety labelling', () => {
  test('English demo analyze result is explicitly flagged as demo', async () => {
    const result = await getDemoAnalyzeResult('file:///sample.jpg', 'en');
    expect(result.isDemo).toBe(true);
    expect(result.language).toBe('en');
    expect(result.spokenResponse.toLowerCase()).toContain('demo mode');
    expect(result.importantDetails.length).toBeGreaterThan(0);
    expect(result.uncertainty.length).toBeGreaterThan(0);
  });

  test('Hindi demo analyze and ask responses are explicitly labelled as demo', async () => {
    const result = await getDemoAnalyzeResult('file:///sample.jpg', 'hi');
    expect(result.isDemo).toBe(true);
    expect(result.spokenResponse).toContain('डेमो मोड');

    const ask = await getDemoAskResult('शुल्क कितना है?', 'hi', buildScanContext(result));
    expect(ask.success).toBe(true);
    expect(ask.spoken_response).toContain('डेमो मोड');
    expect(ask.answer).toContain('₹300');
  });
});
