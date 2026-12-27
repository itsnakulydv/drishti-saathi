import {
  AppLanguage,
  AskApiResponse,
  ScanContextPayload,
  ScanResult,
} from '@/src/types/api';
import { createId, normalizeImportantDetails } from '@/src/utils/details';
import { getTranslations } from '@/src/i18n';

const DEMO_ANALYZE_EN = {
  description:
    'Sample clinic appointment slip printed in dark ink on white paper, showing appointment date, room number, timing, and consultation fee.',
  extracted_text:
    'Asha Community Clinic\nPatient Token: 14\nDate: 15 Jan 2027\nTime: 10:30 AM\nRoom: 204 (2nd Floor)\nConsultation Fee: Rs. 300\nNote: Carry previous prescriptions.\nHelpline: 011-5555-0192',
  important_details: [
    'Date: 15 Jan 2027',
    'Time: 10:30 AM',
    'Room: 204 (2nd Floor)',
    'Fee: Rs. 300',
    'Instruction: Carry previous prescriptions',
    'Phone: 011-5555-0192',
  ],
  action_summary:
    'Go to Room 204 on the 2nd floor of Asha Community Clinic on 15 Jan 2027 at 10:30 AM. Carry Rs. 300 and your previous prescriptions.',
  spoken_response:
    'This is a clinic appointment slip for Asha Community Clinic. Token number 14. Your visit is on 15 January 2027 at 10:30 AM in Room 204 on the second floor. The consultation fee is 300 rupees. Please carry your previous prescriptions.',
  uncertainty: [
    'Sample notice: Handwritten notes at the bottom edge of a real slip may be unclear — always verify critical medical details.',
  ],
};

const DEMO_ANALYZE_HI = {
  description:
    'सफ़ेद कागज़ पर गहरी स्याही में छपी एक नमूना क्लिनिक अपॉइंटमेंट पर्ची, जिस पर तारीख, कमरा नंबर, समय और फ़ीस लिखी है।',
  extracted_text:
    'आशा कम्युनिटी क्लिनिक\nमरीज़ टोकन: 14\nतारीख: 15 जनवरी 2027\nसमय: सुबह 10:30 बजे\nकमरा: 204 (दूसरी मंजिल)\nपरामर्श शुल्क: ₹300\nनिर्देश: पुराने पर्चे साथ लाएं।\nहेल्पलाइन: 011-5555-0192',
  important_details: [
    'तारीख: 15 जनवरी 2027',
    'समय: सुबह 10:30 बजे',
    'कमरा: 204 (दूसरी मंजिल)',
    'शुल्क: ₹300',
    'निर्देश: पुराने पर्चे साथ लाएं',
    'फ़ोन नंबर: 011-5555-0192',
  ],
  action_summary:
    '15 जनवरी 2027 को सुबह 10:30 बजे आशा कम्युनिटी क्लिनिक के कमरा 204 (दूसरी मंजिल) में जाएं। ₹300 और पुराने पर्चे साथ रखें।',
  spoken_response:
    'यह आशा कम्युनिटी क्लिनिक की एक अपॉइंटमेंट पर्ची है। टोकन नंबर 14। आपकी मुलाकात 15 जनवरी 2027 को सुबह 10:30 बजे कमरा 204, दूसरी मंजिल में है। शुल्क 300 रुपये है। कृपया पुराने पर्चे साथ लाएं।',
  uncertainty: [
    'नमूना सूचना: असली पर्ची के निचले हिस्से में हाथ से लिखे नोट अस्पष्ट हो सकते हैं — जरूरी चिकित्सा जानकारी हमेशा सत्यापित करें।',
  ],
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generates a clearly-labelled DEVELOPMENT/DEMO mode scan result.
 * Never call this silently as if it were live AI output.
 */
export async function getDemoAnalyzeResult(
  imageUri: string,
  language: AppLanguage
): Promise<ScanResult> {
  await delay(650);
  const sample = language === 'hi' ? DEMO_ANALYZE_HI : DEMO_ANALYZE_EN;
  const t = getTranslations(language);

  return {
    id: createId('demo-scan'),
    imageUri,
    createdAt: new Date().toISOString(),
    language,
    description: sample.description,
    extractedText: sample.extracted_text,
    importantDetails: normalizeImportantDetails(sample.important_details),
    rawImportantDetails: sample.important_details,
    actionSummary: sample.action_summary,
    spokenResponse: `${t.demo.spokenPrefix}${sample.spoken_response}`,
    uncertainty: sample.uncertainty,
    isDemo: true,
    conversation: [],
  };
}

/**
 * Generates a clearly-labelled DEVELOPMENT/DEMO mode follow-up response.
 */
export async function getDemoAskResult(
  question: string,
  language: AppLanguage,
  context: ScanContextPayload
): Promise<AskApiResponse> {
  await delay(500);
  const q = question.toLowerCase();
  const t = getTranslations(language);

  let answer: string;
  let uncertainty: string[] = [];

  if (language === 'hi') {
    if (/(कीमत|शुल्क|फीस|पैसे|रुपये|price|fee|cost|₹)/.test(q)) {
      answer = 'इस नमूना पर्ची के अनुसार परामर्श शुल्क ₹300 है।';
    } else if (/(कमरा|कक्ष|room|मंजिल|floor|कहाँ|कहां|where)/.test(q)) {
      answer = 'इस नमूना पर्ची के अनुसार आपको कमरा 204 (दूसरी मंजिल) में जाना है।';
    } else if (/(तारीख|दिनांक|समय|कब|date|time|when)/.test(q)) {
      answer = 'नमूना अपॉइंटमेंट 15 जनवरी 2027 को सुबह 10:30 बजे है।';
    } else if (/(पूरा|टेक्स्ट|पढ़|read|text|all)/.test(q)) {
      answer = context.extracted_text || 'इस नमूना स्कैन में कोई टेक्स्ट उपलब्ध नहीं है।';
    } else if (/(अस्पष्ट|डाउट|पक्का|unclear|unsure|blur)/.test(q)) {
      answer =
        context.uncertainty[0] ||
        'यह एक डेमो नमूना है। वास्तविक फ़ोटो में धुंधले हिस्सों को हमेशा सत्यापित करें।';
      uncertainty = context.uncertainty;
    } else {
      answer = `डेमो मोड उत्तर: इस नमूना सारांश के अनुसार — ${context.action_summary}`;
      uncertainty = [
        'यह एक डेवलपमेंट डेमो जवाब है, वास्तविक AI उत्तर के लिए बैकएंड कनेक्ट करें।',
      ];
    }
  } else {
    if (/(price|fee|cost|pay|amount|rupee|rs)/.test(q)) {
      answer = 'According to this sample slip, the consultation fee is Rs. 300.';
    } else if (/(room|floor|where|counter|office)/.test(q)) {
      answer = 'According to this sample slip, you need to go to Room 204 on the 2nd floor.';
    } else if (/(date|time|when|schedule)/.test(q)) {
      answer = 'The sample appointment is on 15 Jan 2027 at 10:30 AM.';
    } else if (/(read|text|everything|all)/.test(q)) {
      answer = context.extracted_text || 'No extracted text is available in this sample scan.';
    } else if (/(unclear|blur|unsure|uncertain|missing)/.test(q)) {
      answer =
        context.uncertainty[0] ||
        'This is a demo sample. Always double-check blurry text on real documents.';
      uncertainty = context.uncertainty;
    } else {
      answer = `Demo mode answer: Based on the current sample summary — ${context.action_summary}`;
      uncertainty = [
        'This is a development demo response. Connect the backend server for live AI answers.',
      ];
    }
  }

  return {
    success: true,
    answer,
    spoken_response: `${t.demo.spokenPrefix}${answer}`,
    uncertainty,
  };
}
