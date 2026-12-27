import { getTranslations } from '@/src/i18n';
import {
  AppLanguage,
  AskApiResponse,
  ScanContextPayload,
  ScanResult,
} from '@/src/types/api';
import { createId, normalizeImportantDetails } from '@/src/utils/details';

export type DemoSceneId = 'classroom' | 'hindi_notice' | 'study_desk' | 'medicine_label';

export interface DemoAnalyzeTemplate {
  description: string;
  extracted_text: string;
  important_details: string[];
  action_summary: string;
  spoken_response: string;
  uncertainty: string[];
}

export const DEMO_SCENE_IDS: readonly DemoSceneId[] = [
  'classroom',
  'hindi_notice',
  'study_desk',
  'medicine_label',
];

const DEMO_SCENES_BY_LANG: Record<AppLanguage, Record<DemoSceneId, DemoAnalyzeTemplate>> = {
  en: {
    hindi_notice: {
      description:
        'Printed Hindi Devanagari hospital notice for the Cardiology department, showing Room 204, morning hours, and registration fee.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'Department: Cardiology (हृदय रोग विभाग)',
        'Room: 204 (2nd Floor)',
        'Time: 10:00 AM - 1:00 PM',
        'Fee: Rs. 200',
      ],
      action_summary:
        'Go to Room 204 (Cardiology) on the 2nd floor between 10:00 AM and 1:00 PM. Registration fee is Rs. 200.',
      spoken_response:
        'This printed Hindi notice is for the Cardiology department in Room 204 on the second floor. Visiting hours are 10:00 AM to 1:00 PM, and the registration fee is 200 rupees.',
      uncertainty: [],
    },
    classroom: {
      description:
        'Classroom · Room 204 notice slip printed in dark ink on white paper, showing session date, room number, timing, and registration fee.',
      extracted_text:
        'Asha Community Center\nClassroom · Room 204 (2nd Floor)\nDate: 15 Jan 2027\nTime: 10:30 AM\nFee: Rs. 300\nNote: Bring your notebook and ID card.\nHelpline: 011-5555-0192',
      important_details: [
        'Date: 15 Jan 2027',
        'Time: 10:30 AM',
        'Room: 204 (2nd Floor)',
        'Fee: Rs. 300',
        'Instruction: Bring your notebook and ID card',
        'Phone: 011-5555-0192',
      ],
      action_summary:
        'Go to Classroom · Room 204 on the 2nd floor on 15 Jan 2027 at 10:30 AM. Bring Rs. 300, your notebook, and your ID card.',
      spoken_response:
        'This is a Classroom notice for Room 204 on the second floor. The session is on 15 January 2027 at 10:30 AM. The fee is 300 rupees. Please bring your notebook and ID card.',
      uncertainty: [
        'Sample notice: Handwritten notes near the bottom margin may be unclear — verify room changes at the front desk.',
      ],
    },
    study_desk: {
      description:
        'Study Desk assignment sheet on cream paper with printed chapter headings, due date, and highlighted study formulas.',
      extracted_text:
        'Physics Assignment — Study Desk\nChapter 4: Optics & Lenses\nDue Date: 22 Jan 2027\nSubmit at: Lab Desk B\nProblems: Q1 to Q8 (Page 64)\nNote: Show all unit conversions.',
      important_details: [
        'Date: 22 Jan 2027',
        'Location: Lab Desk B',
        'Instruction: Complete Q1 to Q8 on Page 64 and show unit conversions',
      ],
      action_summary:
        'Complete Physics Chapter 4 problems Q1 to Q8 from page 64, showing all unit conversions, and submit at Lab Desk B by 22 Jan 2027.',
      spoken_response:
        'This is a Study Desk Physics assignment for Chapter 4, Optics and Lenses. Complete questions 1 through 8 on page 64, show all unit conversions, and submit at Lab Desk B by 22 January 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description:
        'Curved Medicine Label on an amber bottle showing dosage instructions, warning text, and a partially smudged expiry stamp.',
      extracted_text:
        'ReliefCare Paracetamol 500 mg\nDosage: 1 tablet every 8 hours after food\nMax: 3 tablets in 24 hours\nExpiry: 0?/2028 (smudged)\nWarning: Do not exceed stated dose.',
      important_details: [
        'Instruction: Take 1 tablet every 8 hours after food',
        'Instruction: Maximum 3 tablets in 24 hours',
        'Date: Expiry 0?/2028 (partially smudged)',
      ],
      action_summary:
        'Take 1 tablet every 8 hours after food, up to 3 tablets in 24 hours. Low-confidence expiry date detected — verify the bottle stamp before taking.',
      spoken_response:
        'Safety warning: part of the expiry date on this medicine label is smudged. The readable label says ReliefCare Paracetamol 500 milligrams, 1 tablet every 8 hours after food, maximum 3 tablets in 24 hours. Please verify the expiry date with a pharmacist or sighted helper.',
      uncertainty: [
        'LOW-CONFIDENCE SAFETY WARNING: The expiry month digit is smudged ("0?/2028") due to bottle curvature. Always verify medicine dosage and expiry before use.',
      ],
    },
  },
  zh: {
    hindi_notice: {
      description: '印地语天城文印刷体医院通知，显示心脏科 204 室、上午就诊时间和挂号费。',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        '科室：心脏科 (Cardiology)',
        '房间：204 室（二楼）',
        '时间：上午 10:00 - 下午 1:00',
        '费用：200 卢比',
      ],
      action_summary: '请于上午 10:00 至下午 1:00 前往二楼 204 室心脏科，挂号费 200 卢比。',
      spoken_response: '这是一张印地语心脏科通知单，地点在二楼 204 室，就诊时间为上午 10 点至下午 1 点，挂号费 200 卢比。',
      uncertainty: [],
    },
    classroom: {
      description: '教室 · 204 室通知单，白纸黑字印刷，显示日期、房间号、时间和费用。',
      extracted_text:
        '希望社区中心\n教室 · 204 室（二楼）\n日期：2027年1月15日\n时间：上午 10:30\n费用：300 卢比\n提示：请携带笔记本和身份证件。\n咨询电话：011-5555-0192',
      important_details: [
        '日期：2027年1月15日',
        '时间：上午 10:30',
        '房间：204 室（二楼）',
        '费用：300 卢比',
        '说明：请携带笔记本和身份证件',
        '电话：011-5555-0192',
      ],
      action_summary: '请于 2027 年 1 月 15 日上午 10:30 前往二楼 204 室，携带 300 卢比、笔记本和证件。',
      spoken_response: '这是一张教室 204 室的通知单，时间为 2027 年 1 月 15 日上午 10 点 30 分，地点在二楼 204 室，费用 300 卢比，请携带笔记本和证件。',
      uncertainty: ['示例提示：页脚手写备注可能不够清晰，请在前台核实教室变更。'],
    },
    study_desk: {
      description: '书桌学习区物理作业单，包含章节标题、提交截止日期和页码要求。',
      extracted_text:
        '物理作业 — 书桌学习区\n第4章：光学与透镜\n截止日期：2027年1月22日\n提交地点：实验台 B\n题目：第64页 第1至第8题\n要求：写出所有单位换算步骤。',
      important_details: [
        '日期：2027年1月22日',
        '地点：实验台 B',
        '说明：完成第64页第1至8题并写出单位换算',
      ],
      action_summary: '完成第 64 页第 1 至 8 题并写出单位换算，于 2027 年 1 月 22 日前交至实验台 B。',
      spoken_response: '这是第 4 章光学与透镜的物理作业单。请完成第 64 页第 1 到第 8 题并写出单位换算，于 1 月 22 日前交到实验台 B。',
      uncertainty: [],
    },
    medicine_label: {
      description: '棕色药瓶上的弯曲药品标签，显示服用剂量以及一处模糊的有效期印章。',
      extracted_text:
        '安舒对乙酰氨基酚 500 毫克\n用法：饭后每 8 小时 1 片\n每日上限：24 小时内不超过 3 片\n有效期：0?/2028（局部模糊）\n警示：切勿超量服用。',
      important_details: [
        '说明：饭后每 8 小时服用 1 片',
        '说明：24 小时内最多 3 片',
        '日期：有效期 0?/2028（局部模糊）',
      ],
      action_summary: '饭后每 8 小时服 1 片，24 小时不超过 3 片。检测到低置信度有效期，请核实瓶身印章后再服用。',
      spoken_response: '安全提示：此药品标签的有效期月份模糊不清。可读部分为对乙酰氨基酚 500 毫克，饭后每 8 小时 1 片，24 小时最多 3 片。服用前请务必向药师或他人核实有效期。',
      uncertainty: [
        '低置信度安全警告：受瓶身弧度影响，有效期月份数字模糊（0?/2028）。用药前请务必核实剂量和有效期。',
      ],
    },
  },
  hi: {
    hindi_notice: {
      description: 'देवनागरी हिंदी में छपी अस्पताल सूचना, जिसमें हृदय रोग विभाग, कमरा 204, समय और पंजीकरण शुल्क लिखा है।',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'विभाग: हृदय रोग विभाग (Cardiology)',
        'कमरा: 204 (दूसरी मंजिल)',
        'समय: सुबह 10:00 - दोपहर 1:00',
        'शुल्क: ₹200',
      ],
      action_summary: 'दूसरी मंजिल पर कमरा 204 (हृदय रोग विभाग) में सुबह 10:00 से दोपहर 1:00 बजे के बीच जाएं। पंजीकरण शुल्क ₹200 है।',
      spoken_response: 'यह हृदय रोग विभाग की हिंदी सूचना है। दूसरी मंजिल पर कमरा 204 में सुबह 10 बजे से दोपहर 1 बजे तक जाएं। पंजीकरण शुल्क 200 रुपये है।',
      uncertainty: [],
    },
    classroom: {
      description: 'सफ़ेद कागज़ पर छपी कक्षा · कमरा 204 की सूचना पर्ची, जिसमें तारीख, कमरा, समय और शुल्क लिखा है।',
      extracted_text:
        'आशा कम्युनिटी सेंटर\nकक्षा · कमरा 204 (दूसरी मंजिल)\nतारीख: 15 जनवरी 2027\nसमय: सुबह 10:30 बजे\nशुल्क: ₹300\nनिर्देश: नोटबुक और पहचान पत्र साथ लाएं।\nहेल्पलाइन: 011-5555-0192',
      important_details: [
        'तारीख: 15 जनवरी 2027',
        'समय: सुबह 10:30 बजे',
        'कमरा: 204 (दूसरी मंजिल)',
        'शुल्क: ₹300',
        'निर्देश: नोटबुक और पहचान पत्र साथ लाएं',
        'फ़ोन: 011-5555-0192',
      ],
      action_summary: '15 जनवरी 2027 को सुबह 10:30 बजे दूसरी मंजिल पर कमरा 204 में जाएं। ₹300, नोटबुक और पहचान पत्र साथ रखें।',
      spoken_response: 'यह कक्षा कमरा 204 की सूचना पर्ची है। सत्र 15 जनवरी 2027 को सुबह 10:30 बजे दूसरी मंजिल पर कमरा 204 में है। शुल्क 300 रुपये है। कृपया नोटबुक और पहचान पत्र साथ लाएं।',
      uncertainty: ['नमूना सूचना: निचले हिस्से में हाथ से लिखे नोट अस्पष्ट हो सकते हैं — रिसेप्शन पर पुष्टि करें।'],
    },
    study_desk: {
      description: 'स्टडी डेस्क पर रखा भौतिक विज्ञान असाइनमेंट पेज, जिसमें अध्याय, अंतिम तिथि और प्रश्न संख्या दी गई है।',
      extracted_text:
        'भौतिकी असाइनमेंट — स्टडी डेस्क\nअध्याय 4: प्रकाशिकी और लेंस\nअंतिम तिथि: 22 जनवरी 2027\nजमा स्थान: लैब डेस्क B\nप्रश्न: पृष्ठ 64 पर प्रश्न 1 से 8\nनोट: सभी मात्रक रूपांतरण दिखाएं।',
      important_details: [
        'तारीख: 22 जनवरी 2027',
        'स्थान: लैब डेस्क B',
        'निर्देश: पृष्ठ 64 के प्रश्न 1 से 8 हल करें और मात्रक रूपांतरण दिखाएं',
      ],
      action_summary: 'पृष्ठ 64 से अध्याय 4 के प्रश्न 1 से 8 हल करें, मात्रक रूपांतरण दिखाएं और 22 जनवरी 2027 तक लैब डेस्क B पर जमा करें।',
      spoken_response: 'यह स्टडी डेस्क का भौतिकी असाइनमेंट है। अध्याय 4, पृष्ठ 64 के प्रश्न 1 से 8 हल करें और 22 जनवरी 2027 तक लैब डेस्क B पर जमा करें।',
      uncertainty: [],
    },
    medicine_label: {
      description: 'दवा की शीशी पर घुमावदार लेबल, जिसमें खुराक के निर्देश और धुंधली समाप्ति तिथि दिखाई दे रही है।',
      extracted_text:
        'रिलीफ़केयर पैरासिटामोल 500 मिग्रा\nखुराक: भोजन के बाद हर 8 घंटे में 1 गोली\nअधिकतम: 24 घंटे में 3 गोलियां\nसमाप्ति तिथि: 0?/2028 (धुंधला)\nचेतावनी: निर्धारित खुराक से अधिक न लें।',
      important_details: [
        'निर्देश: भोजन के बाद हर 8 घंटे में 1 गोली लें',
        'निर्देश: 24 घंटे में अधिकतम 3 गोलियां',
        'तारीख: समाप्ति 0?/2028 (धुंधली)',
      ],
      action_summary: 'भोजन के बाद हर 8 घंटे में 1 गोली लें, 24 घंटे में अधिकतम 3 गोलियां। कम-विश्वसनीयता समाप्ति तिथि मिली — लेने से पहले जांचें।',
      spoken_response: 'सुरक्षा चेतावनी: इस दवा के लेबल पर समाप्ति तिथि का महीना धुंधला है। पढ़ा गया लेबल रिलीफ़केयर पैरासिटामोल 500 मिलीग्राम है, भोजन के बाद हर 8 घंटे में 1 गोली। कृपया लेने से पहले फ़ार्मासिस्ट से समाप्ति तिथि की पुष्टि करें।',
      uncertainty: [
        'कम-विश्वसनीयता सुरक्षा चेतावनी: शीशी के घुमाव के कारण समाप्ति माह का अंक धुंधला है ("0?/2028")। उपयोग से पहले हमेशा खुराक और समाप्ति तिथि की जांच करें।',
      ],
    },
  },
  es: {
    hindi_notice: {
      description: 'Aviso hospitalario impreso en hindi (devanagari) para Cardiología, indicando Sala 204, horario y tarifa.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'Departamento: Cardiología',
        'Sala: 204 (2.º piso)',
        'Hora: 10:00 AM - 1:00 PM',
        'Tarifa: Rs. 200',
      ],
      action_summary: 'Ve a la Sala 204 (Cardiología) en el 2.º piso entre las 10:00 AM y la 1:00 PM. La tarifa es Rs. 200.',
      spoken_response: 'Este aviso impreso en hindi corresponde a Cardiología, Sala 204 en el segundo piso, de 10:00 AM a 1:00 PM, con tarifa de 200 rupias.',
      uncertainty: [],
    },
    classroom: {
      description: 'Aviso de Aula · Salón 204 impreso en tinta oscura sobre papel blanco, con fecha, salón, horario y tarifa.',
      extracted_text:
        'Centro Comunitario Asha\nAula · Salón 204 (2.º piso)\nFecha: 15 ene 2027\nHora: 10:30 AM\nTarifa: Rs. 300\nNota: Traer cuaderno y documento de identidad.\nAyuda: 011-5555-0192',
      important_details: [
        'Fecha: 15 ene 2027',
        'Hora: 10:30 AM',
        'Sala: 204 (2.º piso)',
        'Precio: Rs. 300',
        'Instrucción: Traer cuaderno y documento de identidad',
        'Teléfono: 011-5555-0192',
      ],
      action_summary: 'Ve al Salón 204 en el 2.º piso el 15 de enero de 2027 a las 10:30 AM. Lleva Rs. 300, tu cuaderno y tu documento.',
      spoken_response: 'Este es un aviso del Salón 204 en el segundo piso. La sesión es el 15 de enero de 2027 a las 10:30 AM. La tarifa es 300 rupias. Trae tu cuaderno y documento.',
      uncertainty: ['Aviso de ejemplo: Las notas manuscritas al pie pueden verse borrosas; confirma en recepción.'],
    },
    study_desk: {
      description: 'Hoja de tarea del Escritorio de estudio con capítulo, fecha de entrega y ejercicios.',
      extracted_text:
        'Tarea de Física — Escritorio de estudio\nCapítulo 4: Óptica y lentes\nFecha límite: 22 ene 2027\nEntregar en: Mesa de laboratorio B\nEjercicios: P1 a P8 (Página 64)\nNota: Mostrar todas las conversiones de unidades.',
      important_details: [
        'Fecha: 22 ene 2027',
        'Ubicación: Mesa de laboratorio B',
        'Instrucción: Resolver P1 a P8 en la página 64 con conversiones de unidades',
      ],
      action_summary: 'Resuelve los ejercicios P1 a P8 de la página 64 mostrando conversiones de unidades y entrégalos en la Mesa B antes del 22 de enero de 2027.',
      spoken_response: 'Esta es una tarea de Física del Capítulo 4. Resuelve las preguntas 1 a 8 de la página 64 y entrégalas en la mesa de laboratorio B antes del 22 de enero de 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description: 'Etiqueta de medicamento curva sobre frasco ámbar con dosis y fecha de vencimiento parcialmente borrosa.',
      extracted_text:
        'ReliefCare Paracetamol 500 mg\nDosis: 1 tableta cada 8 horas después de comer\nMáximo: 3 tabletas en 24 horas\nVencimiento: 0?/2028 (borroso)\nAdvertencia: No exceder la dosis indicada.',
      important_details: [
        'Instrucción: Tomar 1 tableta cada 8 horas después de comer',
        'Instrucción: Máximo 3 tabletas en 24 horas',
        'Fecha: Vencimiento 0?/2028 (parcialmente borroso)',
      ],
      action_summary: 'Toma 1 tableta cada 8 horas después de comer, máximo 3 en 24 horas. Fecha de vencimiento con baja confianza: verifica el sello antes de tomar.',
      spoken_response: 'Advertencia de seguridad: el mes de vencimiento está borroso. La etiqueta legible indica Paracetamol 500 miligramos, una tableta cada 8 horas después de comer, máximo tres en 24 horas. Verifica la fecha antes de usarlo.',
      uncertainty: [
        'ADVERTENCIA DE SEGURIDAD DE BAJA CONFIANZA: El dígito del mes de vencimiento está borroso ("0?/2028"). Verifica siempre dosis y caducidad antes de tomar el medicamento.',
      ],
    },
  },
  ar: {
    hindi_notice: {
      description: 'إشعار مستشفى مطبوع بالهندية (ديفاناغاري) لقسم القلبية، يوضح غرفة 204 وساعات العمل ورسوم التسجيل.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'القسم: أمراض القلب (Cardiology)',
        'الغرفة: 204 (الطابق الثاني)',
        'الوقت: 10:00 صباحًا - 1:00 ظهرًا',
        'الرسوم: 200 روبية',
      ],
      action_summary: 'توجه إلى الغرفة 204 (قسم القلبية) في الطابق الثاني بين 10:00 صباحًا و1:00 ظهرًا. رسوم التسجيل 200 روبية.',
      spoken_response: 'هذا إشعار هندي مطبوع لقسم القلبية في الغرفة 204 بالطابق الثاني من الساعة 10 صباحًا حتى 1 ظهرًا، ورسوم التسجيل 200 روبية.',
      uncertainty: [],
    },
    classroom: {
      description: 'إشعار فصل دراسي · قاعة 204 مطبوع بحبر داكن على ورق أبيض، يوضح التاريخ ورقم القاعة والوقت والرسوم.',
      extracted_text:
        'مركز آشا المجتمعي\nفصل دراسي · قاعة 204 (الطابق الثاني)\nالتاريخ: 15 يناير 2027\nالوقت: 10:30 صباحًا\nالرسوم: 300 روبية\nملاحظة: أحضر دفترك وبطاقة الهوية.\nالهاتف: 011-5555-0192',
      important_details: [
        'التاريخ: 15 يناير 2027',
        'الوقت: 10:30 صباحًا',
        'الغرفة: 204 (الطابق الثاني)',
        'السعر: 300 روبية',
        'تعليمات: أحضر دفترك وبطاقة الهوية',
        'الهاتف: 011-5555-0192',
      ],
      action_summary: 'توجّه إلى القاعة 204 في الطابق الثاني يوم 15 يناير 2027 الساعة 10:30 صباحًا، وأحضر 300 روبية ودفترك وبطاقة الهوية.',
      spoken_response: 'هذا إشعار لقاعة 204 في الطابق الثاني. الموعد يوم 15 يناير 2027 الساعة العاشرة والنصف صباحًا. الرسوم 300 روبية. يرجى إحضار دفترك وبطاقة الهوية.',
      uncertainty: ['ملاحظة نموذجية: قد تكون الملاحظات المكتوبة بخط اليد في الأسفل غير واضحة؛ تحقق من الاستقبال.'],
    },
    study_desk: {
      description: 'ورقة واجب دراسي على مكتب الدراسة تتضمن عنوان الفصل وتاريخ التسليم وأرقام الأسئلة.',
      extracted_text:
        'واجب الفيزياء — مكتب الدراسة\nالفصل الرابع: البصريات والعدسات\nآخر موعد للتسليم: 22 يناير 2027\nالتسليم في: طاولة المختبر B\nالأسئلة: س1 إلى س8 (صفحة 64)\nملاحظة: وضّح جميع تحويلات الوحدات.',
      important_details: [
        'التاريخ: 22 يناير 2027',
        'الموقع: طاولة المختبر B',
        'تعليمات: حل الأسئلة 1 إلى 8 في صفحة 64 مع توضيح تحويلات الوحدات',
      ],
      action_summary: 'حل أسئلة الفيزياء من 1 إلى 8 في صفحة 64 مع تحويلات الوحدات، وسلّمها في طاولة المختبر B بحلول 22 يناير 2027.',
      spoken_response: 'هذا واجب الفيزياء للفصل الرابع، البصريات والعدسات. أجب عن الأسئلة 1 إلى 8 في صفحة 64 وسلّمها في طاولة المختبر B قبل 22 يناير 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description: 'ملصق دواء منحنٍ على عبوة دوائية يوضح الجرعة وختم تاريخ انتهاء صلاحية مطموسًا جزئيًا.',
      extracted_text:
        'باراسيتامول ريليف كير 500 ملغ\nالجرعة: قرص واحد كل 8 ساعات بعد الأكل\nالحد الأقصى: 3 أقراص خلال 24 ساعة\nتاريخ الانتهاء: 0?/2028 (مطمس جزئيًا)\nتحذير: لا تتجاوز الجرعة المحددة.',
      important_details: [
        'تعليمات: قرص واحد كل 8 ساعات بعد الأكل',
        'تعليمات: الحد الأقصى 3 أقراص خلال 24 ساعة',
        'التاريخ: الانتهاء 0?/2028 (غير واضح)',
      ],
      action_summary: 'تناول قرصًا واحدًا كل 8 ساعات بعد الأكل، بحد أقصى 3 أقراص خلال 24 ساعة. تحذير انخفاض الثقة في تاريخ الانتهاء — تحقق من العبوة قبل الاستخدام.',
      spoken_response: 'تحذير سلامة: شهر انتهاء الصلاحية على ملصق الدواء غير واضح. النص المقروء هو باراسيتامول 500 ملليغرام، قرص واحد كل 8 ساعات بعد الأكل. يرجى التحقق من تاريخ الانتهاء مع الصيدلي قبل الاستخدام.',
      uncertainty: [
        'تحذير سلامة منخفض الثقة: رقم شهر الانتهاء مطموس ("0?/2028") بسبب انحناء العبوة. تحقق دائمًا من الجرعة وتاريخ الانتهاء قبل تناول الدواء.',
      ],
    },
  },
  fr: {
    hindi_notice: {
      description: 'Avis hospitalier imprimé en hindi (devanagari) pour la cardiologie, indiquant la salle 204, les horaires et les frais.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'Service : Cardiologie',
        'Salle : 204 (2e étage)',
        'Horaire : 10:00 - 13:00',
        'Frais : 200 Rs.',
      ],
      action_summary: 'Rendez-vous en salle 204 (Cardiologie) au 2e étage entre 10h00 et 13h00. Les frais d’inscription sont de 200 Rs.',
      spoken_response: 'Cet avis imprimé en hindi concerne le service de cardiologie, salle 204 au deuxième étage, de 10 heures à 13 heures, avec 200 roupies de frais.',
      uncertainty: [],
    },
    classroom: {
      description: 'Avis Salle de classe · Salle 204 imprimé à l’encre foncée sur papier blanc, indiquant date, salle, heure et tarif.',
      extracted_text:
        'Centre Communautaire Asha\nSalle de classe · Salle 204 (2e étage)\nDate : 15 janv. 2027\nHeure : 10h30\nTarif : 300 Rs\nNote : Apporter un cahier et une pièce d’identité.\nAide : 011-5555-0192',
      important_details: [
        'Date : 15 janv. 2027',
        'Heure : 10h30',
        'Salle : 204 (2e étage)',
        'Prix : 300 Rs',
        'Instruction : Apporter un cahier et une pièce d’identité',
        'Téléphone : 011-5555-0192',
      ],
      action_summary: 'Rendez-vous en Salle 204 au 2e étage le 15 janvier 2027 à 10h30 avec 300 Rs, votre cahier et votre pièce d’identité.',
      spoken_response: 'Avis pour la Salle 204 au deuxième étage. La séance a lieu le 15 janvier 2027 à 10 heures 30. Le tarif est de 300 roupies. Apportez un cahier et une pièce d’identité.',
      uncertainty: ['Note d’exemple : les annotations manuscrites en bas de page peuvent être floues ; vérifiez à l’accueil.'],
    },
    study_desk: {
      description: 'Feuille de devoir du Bureau d’étude avec chapitre, date limite et consignes.',
      extracted_text:
        'Devoir de Physique — Bureau d’étude\nChapitre 4 : Optique et lentilles\nDate limite : 22 janv. 2027\nDépôt : Table de labo B\nExercices : Q1 à Q8 (Page 64)\nNote : Détailler toutes les conversions d’unités.',
      important_details: [
        'Date : 22 janv. 2027',
        'Lieu : Table de labo B',
        'Instruction : Faire Q1 à Q8 page 64 avec conversions d’unités',
      ],
      action_summary: 'Terminez les questions Q1 à Q8 page 64 avec les conversions d’unités et déposez-les à la table B avant le 22 janvier 2027.',
      spoken_response: 'Devoir de physique, chapitre 4 sur l’optique. Répondez aux questions 1 à 8 page 64 et déposez votre copie à la table B avant le 22 janvier 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description: 'Étiquette de médicament incurvée sur flacon ambré montrant la posologie et une date d’expiration partiellement effacée.',
      extracted_text:
        'ReliefCare Paracétamol 500 mg\nPosologie : 1 comprimé toutes les 8 heures après repas\nMaximum : 3 comprimés par 24 heures\nExpiration : 0?/2028 (effacé)\nAttention : Ne pas dépasser la dose.',
      important_details: [
        'Instruction : 1 comprimé toutes les 8 heures après repas',
        'Instruction : Maximum 3 comprimés en 24 heures',
        'Date : Expiration 0?/2028 (partiellement effacée)',
      ],
      action_summary: 'Prenez 1 comprimé toutes les 8 heures après un repas, maximum 3 en 24 heures. Date d’expiration incertaine : vérifiez le flacon avant prise.',
      spoken_response: 'Alerte sécurité : le mois d’expiration est partiellement effacé. L’étiquette indique Paracétamol 500 milligrammes, un comprimé toutes les 8 heures après repas. Veuillez vérifier la date d’expiration auprès d’un pharmacien.',
      uncertainty: [
        'ALERTE SÉCURITÉ FAIBLE CONFIANCE : Le chiffre du mois d’expiration est illisible ("0?/2028") en raison de la courbure du flacon. Vérifiez toujours posologie et date avant usage.',
      ],
    },
  },
  bn: {
    hindi_notice: {
      description: 'দেবনাগরী হিন্দিতে ছাপা হাসপাতালের কার্ডিওলজি নোটিশ, যেখানে রুম ২০৪, সময় ও নিবন্ধন ফি লেখা আছে।',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'বিভাগ: কার্ডিওলজি',
        'রুম: 204 (২য় তলা)',
        'সময়: সকাল 10:00 - দুপুর 1:00',
        'ফি: ₹200',
      ],
      action_summary: 'সকাল 10:00 থেকে দুপুর 1:00 এর মধ্যে ২য় তলায় রুম 204 (কার্ডিওলজি)-এ যান। নিবন্ধন ফি ₹200।',
      spoken_response: 'এটি কার্ডিওলজি বিভাগের হিন্দি নোটিশ। ২য় তলায় রুম ২০৪-এ সকাল ১০টা থেকে দুপুর ১টা পর্যন্ত যাওয়া যাবে, ফি ২০০ রুপি।',
      uncertainty: [],
    },
    classroom: {
      description: 'সাদা কাগজে ছাপা শ্রেণিকক্ষ · কক্ষ ২০৪-এর নোটিশ, যেখানে তারিখ, কক্ষ নম্বর, সময় ও ফি লেখা আছে।',
      extracted_text:
        'আশা কমিউনিটি সেন্টার\nশ্রেণিকক্ষ · কক্ষ ২০৪ (২য় তলা)\nতারিখ: ১৫ জানু ২০২৭\nসময়: সকাল ১০:৩০\nফি: ₹৩০০\nনির্দেশনা: নোটবুক ও পরিচয়পত্র সাথে আনুন।\nহেল্পলাইন: 011-5555-0192',
      important_details: [
        'তারিখ: ১৫ জানু ২০২৭',
        'সময়: সকাল ১০:৩০',
        'কক্ষ: ২০৪ (২য় তলা)',
        'ফি: ₹৩০০',
        'নির্দেশনা: নোটবুক ও পরিচয়পত্র সাথে আনুন',
        'ফোন: 011-5555-0192',
      ],
      action_summary: '১৫ জানুয়ারি ২০২৭ সকাল ১০:৩০-এ ২য় তলার কক্ষ ২০৪-এ যান। ₹৩০০, নোটবুক ও পরিচয়পত্র সাথে রাখুন।',
      spoken_response: 'এটি শ্রেণিকক্ষ কক্ষ ২০৪-এর নোটিশ। সেশনটি ১৫ জানুয়ারি ২০২৭ সকাল ১০টা ৩০ মিনিটে ২য় তলার কক্ষ ২০৪-এ। ফি ৩০০ টাকা। অনুগ্রহ করে নোটবুক ও পরিচয়পত্র সাথে আনুন।',
      uncertainty: ['নমুনা বিজ্ঞপ্তি: নিচের হাতে লেখা নোট অস্পষ্ট হতে পারে — রিসেপশনে যাচাই করুন।'],
    },
    study_desk: {
      description: 'পড়ার টেবিলের পদার্থবিজ্ঞান অ্যাসাইনমেন্ট পাতা, যাতে অধ্যায়, জমার শেষ তারিখ ও প্রশ্ন নম্বর রয়েছে।',
      extracted_text:
        'পদার্থবিজ্ঞান অ্যাসাইনমেন্ট — পড়ার টেবিল\nঅধ্যায় ৪: আলোকবিজ্ঞান ও লেন্স\nশেষ তারিখ: ২২ জানু ২০২৭\nজমার স্থান: ল্যাব ডেস্ক B\nপ্রশ্ন: পৃষ্ঠা ৬৪-এর ১ থেকে ৮\nনোট: সব একক রূপান্তর দেখান।',
      important_details: [
        'তারিখ: ২২ জানু ২০২৭',
        'অবস্থান: ল্যাব ডেস্ক B',
        'নির্দেশনা: পৃষ্ঠা ৬৪-এর ১ থেকে ৮ সমাধান করে একক রূপান্তর দেখান',
      ],
      action_summary: 'পৃষ্ঠা ৬৪-এর ১ থেকে ৮ নম্বর প্রশ্ন সমাধান করে একক রূপান্তর দেখান এবং ২২ জানুয়ারি ২০২৭-এর মধ্যে ল্যাব ডেস্ক B-তে জমা দিন।',
      spoken_response: 'এটি পড়ার টেবিলের পদার্থবিজ্ঞান অ্যাসাইনমেন্ট। অধ্যায় ৪-এর পৃষ্ঠা ৬৪ থেকে ১ থেকে ৮ নম্বর প্রশ্ন সমাধান করে ২২ জানুয়ারি ২০২৭-এর মধ্যে ল্যাব ডেস্ক B-তে জমা দিন।',
      uncertainty: [],
    },
    medicine_label: {
      description: 'বাদামি বোতলের বাঁকানো ওষুধের লেবেল, যেখানে ডোজের নির্দেশ ও কিছুটা ঝাপসা মেয়াদোত্তীর্ণ তারিখ রয়েছে।',
      extracted_text:
        'রিলিফকেয়ার প্যারাসিটামল ৫০০ মিগ্রা\nডোজ: খাবারের পর প্রতি ৮ ঘণ্টায় ১টি ট্যাবলেট\nসর্বোচ্চ: ২৪ ঘণ্টায় ৩টি ট্যাবলেট\nমেয়াদ: 0?/2028 (ঝাপসা)\nসতর্কতা: নির্ধারিত মাত্রা অতিক্রম করবেন না।',
      important_details: [
        'নির্দেশনা: খাবারের পর প্রতি ৮ ঘণ্টায় ১টি ট্যাবলেট',
        'নির্দেশনা: ২৪ ঘণ্টায় সর্বোচ্চ ৩টি ট্যাবলেট',
        'তারিখ: মেয়াদ 0?/2028 (ঝাপসা)',
      ],
      action_summary: 'খাবারের পর প্রতি ৮ ঘণ্টায় ১টি ট্যাবলেট, ২৪ ঘণ্টায় সর্বোচ্চ ৩টি। কম-আস্থার মেয়াদোত্তীর্ণ তারিখ শনাক্ত হয়েছে — খাওয়ার আগে যাচাই করুন।',
      spoken_response: 'নিরাপত্তা সতর্কতা: এই ওষুধের লেবেলে মেয়াদ শেষের মাস ঝাপসা। পড়া অংশে লেখা আছে প্যারাসিটামল ৫০০ মিলিগ্রাম, খাবারের পর প্রতি ৮ ঘণ্টায় ১টি ট্যাবলেট। অনুগ্রহ করে খাওয়ার আগে ফার্মাসিস্টের কাছ থেকে মেয়াদ যাচাই করুন।',
      uncertainty: [
        'কম-আস্থার নিরাপত্তা সতর্কতা: বোতলের বাঁকের কারণে মেয়াদ শেষের মাসের অঙ্ক ঝাপসা ("0?/2028")। ব্যবহারের আগে সবসময় ডোজ ও মেয়াদ যাচাই করুন।',
      ],
    },
  },
  pt: {
    hindi_notice: {
      description: 'Aviso hospitalar impresso em hindi (devanágari) para Cardiologia, mostrando Sala 204, horário e taxa.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'Departamento: Cardiologia',
        'Sala: 204 (2º andar)',
        'Horário: 10:00 - 13:00',
        'Taxa: Rs. 200',
      ],
      action_summary: 'Vá para a Sala 204 (Cardiologia) no 2º andar entre 10h e 13h. A taxa de registro é Rs. 200.',
      spoken_response: 'Este aviso impresso em hindi é do setor de Cardiologia, Sala 204 no segundo andar, das 10h às 13h, com taxa de 200 rúpias.',
      uncertainty: [],
    },
    classroom: {
      description: 'Aviso de Sala de aula · Sala 204 impresso em tinta escura, com data, sala, horário e taxa.',
      extracted_text:
        'Centro Comunitário Asha\nSala de aula · Sala 204 (2º andar)\nData: 15 jan 2027\nHorário: 10:30\nTaxa: Rs. 300\nNota: Traga caderno e documento de identidade.\nAjuda: 011-5555-0192',
      important_details: [
        'Data: 15 jan 2027',
        'Horário: 10:30',
        'Sala: 204 (2º andar)',
        'Preço: Rs. 300',
        'Instrução: Traga caderno e documento de identidade',
        'Telefone: 011-5555-0192',
      ],
      action_summary: 'Vá à Sala 204 no 2º andar em 15 de janeiro de 2027 às 10:30, levando Rs. 300, caderno e documento.',
      spoken_response: 'Aviso da Sala 204 no segundo andar. A sessão é em 15 de janeiro de 2027 às 10:30. A taxa é 300 rupias. Traga caderno e documento.',
      uncertainty: ['Aviso de exemplo: anotações manuscritas no rodapé podem estar borradas; confirme na recepção.'],
    },
    study_desk: {
      description: 'Folha de tarefa da Mesa de estudos com capítulo, prazo de entrega e exercícios.',
      extracted_text:
        'Tarefa de Física — Mesa de estudos\nCapítulo 4: Óptica e lentes\nPrazo: 22 jan 2027\nEntregar em: Bancada B\nQuestões: Q1 a Q8 (Página 64)\nNota: Mostrar todas as conversões de unidades.',
      important_details: [
        'Data: 22 jan 2027',
        'Local: Bancada B',
        'Instrução: Resolver Q1 a Q8 da página 64 com conversões de unidades',
      ],
      action_summary: 'Resolva as questões Q1 a Q8 da página 64 mostrando conversões de unidades e entregue na Bancada B até 22 de janeiro de 2027.',
      spoken_response: 'Tarefa de Física do Capítulo 4. Resolva as questões 1 a 8 da página 64 e entregue na Bancada B até 22 de janeiro de 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description: 'Rótulo curvo de medicamento em frasco âmbar com posologia e validade parcialmente borrada.',
      extracted_text:
        'ReliefCare Paracetamol 500 mg\nDose: 1 comprimido a cada 8 horas após refeição\nMáximo: 3 comprimidos em 24 horas\nValidade: 0?/2028 (borrado)\nAviso: Não exceder a dose indicada.',
      important_details: [
        'Instrução: 1 comprimido a cada 8 horas após refeição',
        'Instrução: Máximo 3 comprimidos em 24 horas',
        'Data: Validade 0?/2028 (parcialmente borrada)',
      ],
      action_summary: 'Tome 1 comprimido a cada 8 horas após refeição, no máximo 3 em 24 horas. Validade com baixa confiança — confira o rótulo antes de tomar.',
      spoken_response: 'Aviso de segurança: o mês de validade está borrado no rótulo. A parte legível indica Paracetamol 500 miligramas, um comprimido a cada 8 horas após refeição. Verifique a validade antes de usar.',
      uncertainty: [
        'AVISO DE SEGURANÇA DE BAIXA CONFIANÇA: O dígito do mês de validade está borrado ("0?/2028") pela curvatura do frasco. Sempre confira dose e validade antes de usar.',
      ],
    },
  },
  id: {
    hindi_notice: {
      description: 'Pemberitahuan rumah sakit cetak dalam bahasa Hindi (Devanagari) untuk Kardiologi, menampilkan Ruang 204, jam buka, dan biaya.',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'Departemen: Kardiologi',
        'Ruang: 204 (Lantai 2)',
        'Waktu: 10:00 - 13:00',
        'Biaya: Rs. 200',
      ],
      action_summary: 'Pergi ke Ruang 204 (Kardiologi) di lantai 2 antara pukul 10.00 hingga 13.00. Biaya pendaftaran Rs. 200.',
      spoken_response: 'Pemberitahuan cetak berbahasa Hindi ini untuk bagian Kardiologi di Ruang 204 lantai 2, pukul 10 pagi hingga 1 siang, biaya 200 rupee.',
      uncertainty: [],
    },
    classroom: {
      description: 'Pengumuman Ruang kelas · Ruang 204 dicetak di kertas putih, memuat tanggal, ruang, waktu, dan biaya.',
      extracted_text:
        'Pusat Komunitas Asha\nRuang kelas · Ruang 204 (Lantai 2)\nTanggal: 15 Jan 2027\nWaktu: 10:30\nBiaya: Rs. 300\nCatatan: Bawa buku catatan dan kartu identitas.\nBantuan: 011-5555-0192',
      important_details: [
        'Tanggal: 15 Jan 2027',
        'Waktu: 10:30',
        'Ruangan: 204 (Lantai 2)',
        'Harga: Rs. 300',
        'Instruksi: Bawa buku catatan dan kartu identitas',
        'Telepon: 011-5555-0192',
      ],
      action_summary: 'Datang ke Ruang 204 lantai 2 pada 15 Jan 2027 pukul 10:30 dengan membawa Rs. 300, buku catatan, dan kartu identitas.',
      spoken_response: 'Ini pengumuman Ruang kelas 204 di lantai 2. Sesi berlangsung 15 Januari 2027 pukul 10.30. Biaya 300 rupee. Harap bawa buku catatan dan kartu identitas.',
      uncertainty: ['Catatan contoh: tulisan tangan di bagian bawah mungkin buram; pastikan di meja resepsionis.'],
    },
    study_desk: {
      description: 'Lembar tugas Meja belajar berisi bab, tenggat waktu, dan daftar soal.',
      extracted_text:
        'Tugas Fisika — Meja belajar\nBab 4: Optika & Lensa\nBatas waktu: 22 Jan 2027\nKumpulkan di: Meja Lab B\nSoal: No. 1 sampai 8 (Halaman 64)\nCatatan: Tunjukkan semua konversi satuan.',
      important_details: [
        'Tanggal: 22 Jan 2027',
        'Lokasi: Meja Lab B',
        'Instruksi: Kerjakan soal 1 sampai 8 halaman 64 dengan konversi satuan',
      ],
      action_summary: 'Kerjakan soal Fisika Bab 4 nomor 1 sampai 8 halaman 64 beserta konversi satuan dan kumpulkan di Meja Lab B sebelum 22 Jan 2027.',
      spoken_response: 'Ini tugas Fisika Bab 4 dari Meja belajar. Kerjakan soal 1 sampai 8 di halaman 64 dan kumpulkan di Meja Lab B paling lambat 22 Januari 2027.',
      uncertainty: [],
    },
    medicine_label: {
      description: 'Label obat melengkung pada botol cokelat yang memuat dosis dan tanggal kedaluwarsa yang sedikit buram.',
      extracted_text:
        'ReliefCare Paracetamol 500 mg\nDosis: 1 tablet setiap 8 jam sesudah makan\nMaksimal: 3 tablet dalam 24 jam\nKedaluwarsa: 0?/2028 (buram)\nPeringatan: Jangan melebihi dosis.',
      important_details: [
        'Instruksi: 1 tablet setiap 8 jam sesudah makan',
        'Instruksi: Maksimal 3 tablet dalam 24 jam',
        'Tanggal: Kedaluwarsa 0?/2028 (buram sebagian)',
      ],
      action_summary: 'Minum 1 tablet tiap 8 jam sesudah makan, maksimal 3 tablet per 24 jam. Tanggal kedaluwarsa berkeyakinan rendah — periksa botol sebelum minum.',
      spoken_response: 'Peringatan keselamatan: bulan kedaluwarsa pada label obat ini buram. Bagian yang terbaca adalah Paracetamol 500 miligram, 1 tablet tiap 8 jam sesudah makan. Harap periksa tanggal kedaluwarsa sebelum digunakan.',
      uncertainty: [
        'PERINGATAN KESELAMATAN KEYAKINAN RENDAH: Angka bulan kedaluwarsa buram ("0?/2028") karena lengkungan botol. Selalu verifikasi dosis dan kedaluwarsa sebelum digunakan.',
      ],
    },
  },
  ur: {
    hindi_notice: {
      description: 'دیوناگری ہندی میں مطبوعہ اسپتال کا نوٹس، جو کارڈیالوجی، کمرہ 204، اوقات اور فیس دکھاتا ہے۔',
      extracted_text:
        'आशा स्वास्थ्य क्लिनिक\nहृदय रोग विभाग (Cardiology)\nकमरा: 204 (दूसरी मंजिल)\nसमय: सुबह 10:00 से दोपहर 1:00 बजे\nपंजीकरण शुल्क: ₹200',
      important_details: [
        'شعبہ: کارڈیالوجی',
        'کمرہ: 204 (دوسری منزل)',
        'وقت: صبح 10:00 - دوپہر 1:00',
        'فیس: ₹200',
      ],
      action_summary: 'صبح 10:00 سے دوپہر 1:00 بجے کے درمیان دوسری منزل پر کمرہ 204 (کارڈیالوجی) میں جائیں۔ فیس 200 روپے ہے۔',
      spoken_response: 'یہ کارڈیالوجی شعبے کا ہندی نوٹس ہے۔ دوسری منزل پر کمرہ 204 میں صبح 10 سے دوپہر 1 بجے تک جائیں، رجسٹریشن فیس 200 روپے ہے۔',
      uncertainty: [],
    },
    classroom: {
      description: 'سفید کاغذ پر چھپی کلاس روم · کمرہ 204 کی اطلاع، جس پر تاریخ، کمرہ، وقت اور فیس درج ہے۔',
      extracted_text:
        'آشا کمیونٹی سینٹر\nکلاس روم · کمرہ 204 (دوسری منزل)\nتاریخ: 15 جنوری 2027\nوقت: صبح 10:30 بجے\nفیس: 300 روپے\nہدایت: نوٹ بک اور شناختی کارڈ ساتھ لائیں۔\nہیلپ لائن: 011-5555-0192',
      important_details: [
        'تاریخ: 15 جنوری 2027',
        'وقت: صبح 10:30 بجے',
        'کمرہ: 204 (دوسری منزل)',
        'قیمت: 300 روپے',
        'ہدایت: نوٹ بک اور شناختی کارڈ ساتھ لائیں',
        'فون: 011-5555-0192',
      ],
      action_summary: '15 جنوری 2027 کو صبح 10:30 بجے دوسری منزل پر کمرہ 204 میں جائیں۔ 300 روپے، نوٹ بک اور شناختی کارڈ ساتھ رکھیں۔',
      spoken_response: 'یہ کلاس روم کمرہ 204 کی اطلاع ہے۔ سیشن 15 جنوری 2027 کو صبح ساڑھے دس بجے دوسری منزل پر کمرہ 204 میں ہے۔ فیس 300 روپے ہے۔ براہ کرم نوٹ بک اور شناختی کارڈ ساتھ لائیں۔',
      uncertainty: ['نمونہ اطلاع: نیچے ہاتھ سے لکھے نوٹس غیر واضح ہو سکتے ہیں — استقبالیہ پر تصدیق کریں۔'],
    },
    study_desk: {
      description: 'اسٹڈی ڈیسک پر رکھا فزکس اسائنمنٹ صفحہ، جس میں باب، آخری تاریخ اور سوالات کے نمبر درج ہیں۔',
      extracted_text:
        'فزکس اسائنمنٹ — اسٹڈی ڈیسک\nباب 4: بصریات اور لینز\nآخری تاریخ: 22 جنوری 2027\nجمع کرانے کی جگہ: لیب ڈیسک B\nسوالات: صفحہ 64 کے سوال 1 تا 8\nنوٹ: تمام اکائیوں کی تبدیلی دکھائیں۔',
      important_details: [
        'تاریخ: 22 جنوری 2027',
        'مقام: لیب ڈیسک B',
        'ہدایت: صفحہ 64 کے سوال 1 تا 8 حل کریں اور اکائیوں کی تبدیلی دکھائیں',
      ],
      action_summary: 'صفحہ 64 سے سوال 1 تا 8 حل کریں، اکائیوں کی تبدیلی دکھائیں اور 22 جنوری 2027 تک لیب ڈیسک B پر جمع کرائیں۔',
      spoken_response: 'یہ اسٹڈی ڈیسک کا فزکس اسائنمنٹ ہے۔ باب 4 کے صفحہ 64 سے سوال 1 تا 8 حل کریں اور 22 جنوری 2027 تک لیب ڈیسک B پر جمع کرائیں۔',
      uncertainty: [],
    },
    medicine_label: {
      description: 'دوا کی بوتل پر خم دار لیبل، جس میں خوراک کی ہدایات اور جزوی طور پر دھندلی میعاد ختم ہونے کی تاریخ درج ہے۔',
      extracted_text:
        'ریلیف کیئر پیراسیٹامول 500 ملی گرام\nخوراک: کھانے کے بعد ہر 8 گھنٹے میں 1 گولی\nزیادہ سے زیادہ: 24 گھنٹے میں 3 گولیاں\nمیعاد: 0?/2028 (دھندلا)\nانتباہ: مقررہ مقدار سے زیادہ نہ لیں۔',
      important_details: [
        'ہدایت: کھانے کے بعد ہر 8 گھنٹے میں 1 گولی لیں',
        'ہدایت: 24 گھنٹے میں زیادہ سے زیادہ 3 گولیاں',
        'تاریخ: میعاد 0?/2028 (جزوی دھندلی)',
      ],
      action_summary: 'کھانے کے بعد ہر 8 گھنٹے میں 1 گولی لیں، 24 گھنٹے میں زیادہ سے زیادہ 3 گولیاں۔ کم اعتماد والی میعاد کی تاریخ ملی — لینے سے پہلے تصدیق کریں۔',
      spoken_response: 'حفاظتی انتباہ: اس دوا کے لیبل پر میعاد ختم ہونے کا مہینہ دھندلا ہے۔ پڑھا گیا لیبل پیراسیٹامول 500 ملی گرام ہے، کھانے کے بعد ہر 8 گھنٹے میں 1 گولی۔ براہ کرم استعمال سے پہلے فارماسسٹ سے میعاد کی تصدیق کریں۔',
      uncertainty: [
        'کم اعتماد حفاظتی انتباہ: بوتل کے خم کی وجہ سے میعاد کے مہینے کا ہندسہ دھندلا ہے ("0?/2028")۔ استعمال سے پہلے ہمیشہ خوراک اور میعاد کی تصدیق کریں۔',
      ],
    },
  },
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generates a clearly-labelled DEVELOPMENT/DEMO mode scan result for any of the 10 languages
 * and 3 test scenes (classroom, study_desk, medicine_label).
 * Never call this silently as if it were live AI output.
 */
export async function getDemoAnalyzeResult(
  imageUri: string,
  language: AppLanguage,
  sceneId: DemoSceneId = 'classroom'
): Promise<ScanResult> {
  await delay(500);
  const langScenes = DEMO_SCENES_BY_LANG[language] ?? DEMO_SCENES_BY_LANG.en;
  const sample = langScenes[sceneId] ?? langScenes.classroom;
  const t = getTranslations(language);

  return {
    id: createId(`demo-${sceneId}`),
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
 * Generates a clearly-labelled DEVELOPMENT/DEMO mode follow-up response in all 10 languages.
 */
export async function getDemoAskResult(
  question: string,
  language: AppLanguage,
  context: ScanContextPayload
): Promise<AskApiResponse> {
  await delay(450);
  const q = question.toLowerCase();
  const t = getTranslations(language);

  const isTextQuery = /(read|text|everything|all|पूरा|टेक्स्ट|पढ़|全文|朗读|اقرأ|نص|lis|texte|পড়|সব|ler|texto|baca|پڑھ|متن)/.test(q);
  const isUnclearQuery = /(unclear|blur|unsure|uncertain|missing|अस्पष्ट|डाउट|पक्का|模糊|不清|غير واضح|غموض|flou|অস্পষ্ট|incerto|buram|غیر واضح|دھندلا)/.test(q);

  let answer: string;
  let uncertainty: string[] = [];

  if (isTextQuery) {
    answer = context.extracted_text || t.results.noTextExtracted;
  } else if (isUnclearQuery) {
    answer =
      context.uncertainty[0] ||
      t.results.uncertaintyNote;
    uncertainty = context.uncertainty;
  } else {
    answer = `${t.demo.badge}: ${context.action_summary}`;
    uncertainty = context.uncertainty;
  }

  return {
    success: true,
    answer,
    spoken_response: `${t.demo.spokenPrefix}${answer}`,
    uncertainty,
  };
}
