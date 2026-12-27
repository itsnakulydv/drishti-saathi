"""Explicit mock development provider (no silent fallback from live mode)."""

from __future__ import annotations

from typing import Any

from app.providers.base import ProviderHealth, VisionProvider
from app.schemas import Language, ModelAnalyzePayload, ModelAskPayload
from app.validators import ValidatedImage

_MOCK_EXTRACTED_TEXT = (
    "[MOCK MODE] City Hospital OPD Notice\n"
    "Department: Cardiology\n"
    "Room: 204 (Second Floor)\n"
    "Time: 10:00 AM - 1:00 PM\n"
    "Fee: Rs. 200"
)

_MOCK_DETAILS: dict[Language, list[str]] = {
    "en": [
        "Department: Cardiology",
        "Room: 204",
        "Floor: Second Floor",
        "Time: 10:00 AM - 1:00 PM",
        "Fee: Rs. 200",
    ],
    "zh": [
        "科室：Cardiology",
        "房间：204",
        "楼层：二楼",
        "时间：10:00 AM - 1:00 PM",
        "费用：200 卢比",
    ],
    "hi": [
        "विभाग: कार्डियोलॉजी (Cardiology)",
        "कमरा: 204",
        "मंजिल: दूसरी मंजिल",
        "समय: 10:00 AM - 1:00 PM",
        "शुल्क: 200 रुपये",
    ],
    "es": [
        "Departamento: Cardiología (Cardiology)",
        "Sala: 204",
        "Piso: Segundo piso",
        "Horario: 10:00 AM - 1:00 PM",
        "Tarifa: 200 rupias",
    ],
    "ar": [
        "القسم: أمراض القلب (Cardiology)",
        "الغرفة: 204",
        "الطابق: الطابق الثاني",
        "الوقت: 10:00 AM - 1:00 PM",
        "الرسوم: 200 روبية",
    ],
    "fr": [
        "Service : Cardiologie (Cardiology)",
        "Salle : 204",
        "Étage : Deuxième étage",
        "Horaire : 10:00 AM - 1:00 PM",
        "Tarif : 200 roupies",
    ],
    "bn": [
        "বিভাগ: কার্ডিওলজি (Cardiology)",
        "রুম: 204",
        "তলা: দ্বিতীয় তলা",
        "সময়: 10:00 AM - 1:00 PM",
        "ফি: 200 রুপি",
    ],
    "pt": [
        "Departamento: Cardiologia (Cardiology)",
        "Sala: 204",
        "Andar: Segundo andar",
        "Horário: 10:00 AM - 1:00 PM",
        "Taxa: 200 rúpias",
    ],
    "id": [
        "Departemen: Kardiologi (Cardiology)",
        "Ruangan: 204",
        "Lantai: Lantai dua",
        "Waktu: 10:00 AM - 1:00 PM",
        "Biaya: 200 rupee",
    ],
    "ur": [
        "شعبہ: کارڈیالوجی (Cardiology)",
        "کمرہ: 204",
        "منزل: دوسری منزل",
        "وقت: 10:00 AM - 1:00 PM",
        "فیس: 200 روپے",
    ],
}

_MOCK_TEMPLATES: dict[Language, dict[str, str]] = {
    "en": {
        "description": "[MOCK MODE] Simulated analysis of uploaded {fmt} image ({w}x{h} px). Sample hospital OPD notice for Cardiology.",
        "action_summary": "[MOCK MODE] Go to Room 204 on the Second Floor for Cardiology OPD between 10:00 AM and 1:00 PM.",
        "spoken_response": "Please go to Room 204 on the second floor for Cardiology between 10:00 AM and 1:00 PM.",
        "mock_note": "MOCK MODE ACTIVE: No real image recognition or live Gemini Hydrogen inference was performed.",
        "sim_note": "Simulated notice content is for development and testing only.",
        "empty_ans": "[MOCK MODE] No prior image analysis context was provided, so I cannot answer this question reliably.",
        "empty_spoken": "I do not have any previous image details. Please analyze an image first.",
        "empty_note": "Supplied context is empty; requested detail cannot be verified.",
        "room_ans": "[MOCK MODE] Based on the analyzed notice, you need to go to {line}.",
        "room_spoken": "You need to go to {line}.",
        "time_ans": "[MOCK MODE] The listed timing is {line}.",
        "time_spoken": "The timing is {line}.",
        "unknown_ans": "[MOCK MODE] The requested detail is not clearly available in the supplied analysis context.",
        "unknown_spoken": "Sorry, that detail is not clear in the analyzed information.",
        "unknown_note": "Requested detail was not found in the supplied analysis context.",
    },
    "zh": {
        "description": "[MOCK MODE] 这是已上传 {fmt} 图片（{w}x{h} px）的模拟分析。医院门诊通知显示 Cardiology 科室在二楼 204 房间。",
        "action_summary": "[MOCK MODE] 请于 10:00 AM - 1:00 PM 前往二楼 204 房间就诊 Cardiology 门诊。",
        "spoken_response": "请在 10:00 AM - 1:00 PM 期间前往二楼 204 房间就诊心脏科门诊。",
        "mock_note": "模拟模式已启用：未执行真实图像识别或实时 Gemini Hydrogen 推理。",
        "sim_note": "模拟通知内容仅用于开发与测试。",
        "empty_ans": "[MOCK MODE] 未提供先前的图片分析上下文，因此无法可靠回答此问题。",
        "empty_spoken": "没有先前的图片信息，请先分析一张图片。",
        "empty_note": "提供的上下文为空，无法核实请求的信息。",
        "room_ans": "[MOCK MODE] 根据已分析的通知，您需要前往 {line}。",
        "room_spoken": "您需要前往 {line}。",
        "time_ans": "[MOCK MODE] 通知中列出的时间是 {line}。",
        "time_spoken": "时间是 {line}。",
        "unknown_ans": "[MOCK MODE] 所提供的分析上下文中没有明确包含您询问的详细信息。",
        "unknown_spoken": "抱歉，已分析的信息中没有清楚说明该细节。",
        "unknown_note": "在所提供的分析上下文中未找到请求的详细信息。",
    },
    "hi": {
        "description": "[MOCK MODE] यह एक {fmt} छवि ({w}x{h} px) का सिम्युलेटेड विश्लेषण है। अस्पताल के नोटिस के अनुसार कार्डियोलॉजी ओपीडी दूसरी मंजिल पर कमरा 204 में है।",
        "action_summary": "[MOCK MODE] आपको कार्डियोलॉजी ओपीडी के लिए दूसरी मंजिल पर कमरा 204 में 10:00 AM - 1:00 PM के बीच जाना है।",
        "spoken_response": "आपको कार्डियोलॉजी ओपीडी के लिए दूसरी मंजिल पर कमरा 204 में सुबह 10:00 बजे से दोपहर 1:00 बजे के बीच जाना है।",
        "mock_note": "सिम्युलेटेड मॉक मोड सक्रिय है: कोई वास्तविक छवि पहचान या लाइव Gemini Hydrogen अनुमान नहीं किया गया।",
        "sim_note": "सिम्युलेटेड नोटिस सामग्री केवल विकास और परीक्षण के लिए है।",
        "empty_ans": "[MOCK MODE] कोई पिछला छवि संदर्भ उपलब्ध नहीं है, इसलिए मैं इस सवाल का सही जवाब नहीं दे सकता।",
        "empty_spoken": "पिछली फोटो की जानकारी उपलब्ध नहीं है। कृपया पहले एक फोटो का विश्लेषण करें।",
        "empty_note": "प्रदान किया गया संदर्भ खाली है; मांगी गई जानकारी सत्यापित नहीं की जा सकती।",
        "room_ans": "[MOCK MODE] दी गई जानकारी के अनुसार आपको {line} में जाना है।",
        "room_spoken": "आपको {line} में जाना है।",
        "time_ans": "[MOCK MODE] समय की जानकारी: {line}।",
        "time_spoken": "समय {line} है।",
        "unknown_ans": "[MOCK MODE] दी गई जानकारी में इस सवाल का स्पष्ट उत्तर नहीं मिला।",
        "unknown_spoken": "माफ कीजिए, इस फोटो की जानकारी में यह बात साफ नहीं है।",
        "unknown_note": "प्रदान किए गए विश्लेषण संदर्भ में मांगी गई जानकारी नहीं मिली।",
    },
    "es": {
        "description": "[MOCK MODE] Análisis simulado de la imagen {fmt} ({w}x{h} px). El aviso del hospital indica que Cardiología está en la sala 204, segundo piso.",
        "action_summary": "[MOCK MODE] Diríjase a la sala 204 en el segundo piso para Cardiología entre 10:00 AM - 1:00 PM.",
        "spoken_response": "Por favor vaya a la sala 204 en el segundo piso para Cardiología entre 10:00 AM y 1:00 PM.",
        "mock_note": "Modo simulado activo: no se realizó reconocimiento real de imágenes ni inferencia en vivo de Gemini Hydrogen.",
        "sim_note": "El contenido simulado del aviso es solo para desarrollo y pruebas.",
        "empty_ans": "[MOCK MODE] No se proporcionó contexto previo de análisis, por lo que no puedo responder con certeza.",
        "empty_spoken": "No tengo detalles de una imagen previa. Analice una imagen primero.",
        "empty_note": "El contexto proporcionado está vacío; no se puede verificar el dato solicitado.",
        "room_ans": "[MOCK MODE] Según el aviso analizado, debe ir a {line}.",
        "room_spoken": "Debe ir a {line}.",
        "time_ans": "[MOCK MODE] El horario indicado es {line}.",
        "time_spoken": "El horario es {line}.",
        "unknown_ans": "[MOCK MODE] El detalle solicitado no aparece claramente en el contexto proporcionado.",
        "unknown_spoken": "Lo siento, ese detalle no está claro en la información analizada.",
        "unknown_note": "El detalle solicitado no se encontró en el contexto de análisis.",
    },
    "ar": {
        "description": "[MOCK MODE] تحليل محاكى للصورة بصيغة {fmt} ({w}x{h} px). يوضح إشعار المستشفى أن قسم أمراض القلب في الغرفة 204 بالطابق الثاني.",
        "action_summary": "[MOCK MODE] توجه إلى الغرفة 204 في الطابق الثاني لقسم أمراض القلب بين 10:00 AM - 1:00 PM.",
        "spoken_response": "يرجى التوجه إلى الغرفة 204 في الطابق الثاني لقسم أمراض القلب من الساعة 10:00 صباحاً حتى 1:00 ظهراً.",
        "mock_note": "وضع المحاكاة نشط: لم يتم إجراء تعرف حقيقي على الصور أو استدلال مباشر عبر Gemini Hydrogen.",
        "sim_note": "محتوى الإشعار المحاكى مخصص للتطوير والاختبار فقط.",
        "empty_ans": "[MOCK MODE] لم يتم توفير سياق تحليل سابق للصورة، لذا لا يمكنني الإجابة بدقة.",
        "empty_spoken": "لا تتوفر تفاصيل صورة سابقة. يرجى تحليل صورة أولاً.",
        "empty_note": "السياق المقدم فارغ؛ لا يمكن التحقق من التفاصيل المطلوبة.",
        "room_ans": "[MOCK MODE] بناءً على الإشعار، يجب التوجه إلى {line}.",
        "room_spoken": "يجب التوجه إلى {line}.",
        "time_ans": "[MOCK MODE] الموعد المدرج هو {line}.",
        "time_spoken": "الموعد هو {line}.",
        "unknown_ans": "[MOCK MODE] التفاصيل المطلوبة غير واضحة في سياق التحليل المقدم.",
        "unknown_spoken": "عذراً، هذه المعلومة غير واضحة في البيانات المحللة.",
        "unknown_note": "لم يتم العثور على التفاصيل المطلوبة في سياق التحليل المقدم.",
    },
    "fr": {
        "description": "[MOCK MODE] Analyse simulée de l'image {fmt} ({w}x{h} px). L'avis de l'hôpital indique que le service Cardiologie se trouve en salle 204, deuxième étage.",
        "action_summary": "[MOCK MODE] Rendez-vous en salle 204 au deuxième étage pour Cardiologie entre 10:00 AM - 1:00 PM.",
        "spoken_response": "Veuillez aller en salle 204 au deuxième étage pour la cardiologie entre 10:00 AM et 1:00 PM.",
        "mock_note": "Mode simulé actif : aucune reconnaissance d'image réelle ni inférence Gemini Hydrogen en direct n'a été effectuée.",
        "sim_note": "Le contenu simulé de l'avis est destiné uniquement au développement et aux tests.",
        "empty_ans": "[MOCK MODE] Aucun contexte d'analyse d'image précédent n'a été fourni, je ne peux donc pas répondre de manière fiable.",
        "empty_spoken": "Je n'ai aucune information d'image précédente. Veuillez d'abord analyser une image.",
        "empty_note": "Le contexte fourni est vide ; le détail demandé ne peut pas être vérifié.",
        "room_ans": "[MOCK MODE] D'après l'avis analysé, vous devez vous rendre à {line}.",
        "room_spoken": "Vous devez vous rendre à {line}.",
        "time_ans": "[MOCK MODE] L'horaire indiqué est {line}.",
        "time_spoken": "L'horaire est {line}.",
        "unknown_ans": "[MOCK MODE] Le détail demandé n'est pas clairement disponible dans le contexte fourni.",
        "unknown_spoken": "Désolé, ce détail n'est pas clair dans les informations analysées.",
        "unknown_note": "Le détail demandé est introuvable dans le contexte d'analyse fourni.",
    },
    "bn": {
        "description": "[MOCK MODE] এটি আপলোড করা {fmt} ছবির ({w}x{h} px) একটি সিমুলেটেড বিশ্লেষণ। হাসপাতালের নোটিশ অনুযায়ী কার্ডিওলজি বিভাগ দ্বিতীয় তলার রুম 204-এ অবস্থিত।",
        "action_summary": "[MOCK MODE] কার্ডিওলজি বহির্বিভাগের জন্য দ্বিতীয় তলার রুম 204-এ 10:00 AM - 1:00 PM এর মধ্যে যান।",
        "spoken_response": "অনুগ্রহ করে কার্ডিওলজি বিভাগের জন্য দ্বিতীয় তলার রুম 204-এ সকাল 10:00 টা থেকে দুপুর 1:00 টার মধ্যে যান।",
        "mock_note": "সিমুলেটেড মক মোড সক্রিয়: কোনো প্রকৃত ছবি শনাক্তকরণ বা লাইভ Gemini Hydrogen বিশ্লেষণ করা হয়নি।",
        "sim_note": "সিমুলেটেড নোটিশের তথ্য শুধুমাত্র ডেভেলপমেন্ট ও পরীক্ষার জন্য।",
        "empty_ans": "[MOCK MODE] পূর্ববর্তী ছবির কোনো বিশ্লেষণ প্রসঙ্গ দেওয়া হয়নি, তাই আমি নিশ্চিতভাবে উত্তর দিতে পারছি না।",
        "empty_spoken": "আগের ছবির কোনো তথ্য নেই। অনুগ্রহ করে আগে একটি ছবি বিশ্লেষণ করুন।",
        "empty_note": "প্রদত্ত প্রসঙ্গ খালি; অনুরোধকৃত তথ্য যাচাই করা সম্ভব নয়।",
        "room_ans": "[MOCK MODE] বিশ্লেষিত নোটিশ অনুযায়ী আপনাকে {line}-এ যেতে হবে।",
        "room_spoken": "আপনাকে {line}-এ যেতে হবে।",
        "time_ans": "[MOCK MODE] নির্ধারিত সময় হলো {line}।",
        "time_spoken": "সময় হলো {line}।",
        "unknown_ans": "[MOCK MODE] প্রদত্ত বিশ্লেষণ প্রসঙ্গে এই প্রশ্নের স্পষ্ট উত্তর পাওয়া যায়নি।",
        "unknown_spoken": "দুঃখিত, বিশ্লেষিত তথ্যে এই বিষয়টি স্পষ্ট নয়।",
        "unknown_note": "প্রদত্ত বিশ্লেষণ প্রসঙ্গে অনুরোধকৃত তথ্য পাওয়া যায়নি।",
    },
    "pt": {
        "description": "[MOCK MODE] Análise simulada da imagem {fmt} ({w}x{h} px). O aviso do hospital informa que Cardiologia fica na sala 204, segundo andar.",
        "action_summary": "[MOCK MODE] Vá para a sala 204 no segundo andar para Cardiologia entre 10:00 AM - 1:00 PM.",
        "spoken_response": "Por favor, vá até a sala 204 no segundo andar para Cardiologia entre 10:00 AM e 1:00 PM.",
        "mock_note": "Modo simulado ativo: nenhum reconhecimento real de imagem ou inferência ao vivo do Gemini Hydrogen foi realizado.",
        "sim_note": "O conteúdo simulado do aviso é apenas para desenvolvimento e testes.",
        "empty_ans": "[MOCK MODE] Nenhum contexto anterior de análise de imagem foi fornecido, portanto não posso responder com segurança.",
        "empty_spoken": "Não tenho detalhes de uma imagem anterior. Analise uma imagem primeiro.",
        "empty_note": "O contexto fornecido está vazio; não é possível verificar o detalhe solicitado.",
        "room_ans": "[MOCK MODE] Com base no aviso analisado, você deve ir para {line}.",
        "room_spoken": "Você deve ir para {line}.",
        "time_ans": "[MOCK MODE] O horário informado é {line}.",
        "time_spoken": "O horário é {line}.",
        "unknown_ans": "[MOCK MODE] O detalhe solicitado não está claramente disponível no contexto de análise fornecido.",
        "unknown_spoken": "Desculpe, esse detalhe não está claro nas informações analisadas.",
        "unknown_note": "O detalhe solicitado não foi encontrado no contexto de análise fornecido.",
    },
    "id": {
        "description": "[MOCK MODE] Analisis simulasi gambar {fmt} ({w}x{h} px). Pemberitahuan rumah sakit menunjukkan poli Kardiologi berada di ruangan 204, lantai dua.",
        "action_summary": "[MOCK MODE] Silakan menuju ruangan 204 di lantai dua untuk poli Kardiologi antara 10:00 AM - 1:00 PM.",
        "spoken_response": "Silakan pergi ke ruangan 204 di lantai dua untuk Kardiologi pada pukul 10:00 AM hingga 1:00 PM.",
        "mock_note": "Mode simulasi aktif: tidak ada pengenalan gambar nyata atau inferensi Gemini Hydrogen langsung yang dilakukan.",
        "sim_note": "Konten pemberitahuan simulasi hanya untuk pengembangan dan pengujian.",
        "empty_ans": "[MOCK MODE] Tidak ada konteks analisis gambar sebelumnya, sehingga saya tidak dapat menjawab pertanyaan ini dengan pasti.",
        "empty_spoken": "Belum ada detail gambar sebelumnya. Silakan analisis gambar terlebih dahulu.",
        "empty_note": "Konteks yang diberikan kosong; detail yang diminta tidak dapat diverifikasi.",
        "room_ans": "[MOCK MODE] Berdasarkan pemberitahuan yang dianalisis, Anda perlu pergi ke {line}.",
        "room_spoken": "Anda perlu pergi ke {line}.",
        "time_ans": "[MOCK MODE] Waktu yang tercantum adalah {line}.",
        "time_spoken": "Waktunya adalah {line}.",
        "unknown_ans": "[MOCK MODE] Detail yang diminta tidak tersedia dengan jelas dalam konteks analisis yang diberikan.",
        "unknown_spoken": "Maaf, detail tersebut tidak jelas dalam informasi yang dianalisis.",
        "unknown_note": "Detail yang diminta tidak ditemukan dalam konteks analisis yang diberikan.",
    },
    "ur": {
        "description": "[MOCK MODE] یہ اپ لوڈ کردہ {fmt} تصویر ({w}x{h} px) کا فرضی تجزیہ ہے۔ اسپتال کے نوٹس کے مطابق کارڈیالوجی او پی ڈی دوسری منزل پر کمرہ 204 میں ہے۔",
        "action_summary": "[MOCK MODE] براہِ کرم کارڈیالوجی او پی ڈی کے لیے 10:00 AM - 1:00 PM کے درمیان دوسری منزل پر کمرہ 204 میں جائیں۔",
        "spoken_response": "براہِ کرم کارڈیالوجی کے لیے دوسری منزل پر کمرہ 204 میں صبح 10:00 بجے سے دوپہر 1:00 بجے کے درمیان جائیں۔",
        "mock_note": "فرضی موک موڈ فعال ہے: کوئی حقیقی تصویری شناخت یا لائیو Gemini Hydrogen تجزیہ نہیں کیا گیا۔",
        "sim_note": "فرضی نوٹس کا مواد صرف ڈیولپمنٹ اور ٹیسٹنگ کے لیے ہے۔",
        "empty_ans": "[MOCK MODE] تصویر کے تجزیے کا کوئی سابقہ سیاق و سباق فراہم نہیں کیا گیا، اس لیے میں اس سوال کا درست جواب نہیں دے سکتا۔",
        "empty_spoken": "پچھلی تصویر کی کوئی تفصیل موجود نہیں ہے۔ براہِ کرم پہلے کسی تصویر کا تجزیہ کریں۔",
        "empty_note": "فراہم کردہ سیاق و سباق خالی ہے؛ مطلوبہ تفصیل کی تصدیق نہیں ہو سکتی۔",
        "room_ans": "[MOCK MODE] دی گئی معلومات کے مطابق آپ کو {line} میں جانا ہے۔",
        "room_spoken": "آپ کو {line} میں جانا ہے۔",
        "time_ans": "[MOCK MODE] درج شدہ وقت {line} ہے۔",
        "time_spoken": "وقت {line} ہے۔",
        "unknown_ans": "[MOCK MODE] فراہم کردہ تجزیاتی سیاق و سباق میں مطلوبہ تفصیل واضح طور پر موجود نہیں ہے۔",
        "unknown_spoken": "معذرت، تجزیہ کردہ معلومات میں یہ تفصیل واضح نہیں ہے۔",
        "unknown_note": "فراہم کردہ تجزیاتی سیاق و سباق میں مطلوبہ تفصیل نہیں ملی۔",
    },
}

_ROOM_KEYWORDS = (
    "room", "kamra", "kamre", "kahan", "where",
    "房间", "室", "哪",
    "कमरा", "कमरे", "कहाँ", "कहां",
    "habitación", "sala", "cuarto", "dónde", "donde",
    "غرفة", "الغرفة", "أين",
    "salle", "chambre", "où",
    "রুম", "কক্ষ", "কোথায়",
    "quarto", "onde",
    "ruang", "ruangan", "mana",
    "کمرہ", "کمرے", "کہاں",
)

_TIME_KEYWORDS = (
    "time", "timing", "timings", "when", "baje", "kab", "samay",
    "时间", "几点", "何时", "什么时候",
    "समय", "बजे", "कब",
    "hora", "horario", "horarios", "cuándo", "cuando",
    "وقت", "الوقت", "متى", "موعد",
    "heure", "horaire", "horaires", "quand",
    "সময়", "কখন", "কয়টা",
    "horário", "quando",
    "waktu", "jam", "kapan",
    "کب",
)

_ROOM_DETAIL_KEYWORDS = (
    "room", "204", "房间", "कमरा", "कमरे", "sala", "habitación",
    "غرفة", "salle", "রুম", "কক্ষ", "quarto", "ruang", "کمرہ", "کمرے",
)

_TIME_DETAIL_KEYWORDS = (
    "time", "10:00", "1:00", " am", " pm", "时间", "समय", "horario", "hora",
    "وقت", "الوقت", "horaire", "heure", "সময়", "horário", "waktu",
)


class MockProvider(VisionProvider):
    """Deterministic, clearly labelled mock provider for offline development and tests."""

    def check_health(self) -> ProviderHealth:
        """Report mock mode honestly without implying Hydrogen inference."""
        return ProviderHealth(
            status="ok",
            ai_mode="mock",
            model=None,
        )

    async def analyze_image(
        self, image: ValidatedImage, language: Language
    ) -> ModelAnalyzePayload:
        """Return a clearly labelled mock analysis matching the exact API contract."""
        tpl = _MOCK_TEMPLATES[language]
        return ModelAnalyzePayload(
            description=tpl["description"].format(
                fmt=image.image_format, w=image.width, h=image.height
            ),
            extracted_text=_MOCK_EXTRACTED_TEXT,
            important_details=list(_MOCK_DETAILS[language]),
            action_summary=tpl["action_summary"],
            spoken_response=tpl["spoken_response"],
            uncertainty=[tpl["mock_note"], tpl["sim_note"]],
        )

    async def answer_question(
        self, question: str, context: dict[str, Any], language: Language
    ) -> ModelAskPayload:
        """Answer a follow-up question deterministically from supplied context in mock mode."""
        tpl = _MOCK_TEMPLATES[language]
        q_lower = question.lower()
        context_text = _flatten_context_text(context)

        if not context_text.strip():
            return ModelAskPayload(
                answer=tpl["empty_ans"],
                spoken_response=tpl["empty_spoken"],
                uncertainty=[tpl["mock_note"], tpl["empty_note"]],
            )

        if any(kw in q_lower for kw in _ROOM_KEYWORDS):
            room_line = _find_matching_detail(context, _ROOM_DETAIL_KEYWORDS)
            if room_line:
                return ModelAskPayload(
                    answer=tpl["room_ans"].format(line=room_line),
                    spoken_response=tpl["room_spoken"].format(line=room_line),
                    uncertainty=[tpl["mock_note"]],
                )

        if any(kw in q_lower for kw in _TIME_KEYWORDS):
            time_line = _find_matching_detail(context, _TIME_DETAIL_KEYWORDS)
            if time_line:
                return ModelAskPayload(
                    answer=tpl["time_ans"].format(line=time_line),
                    spoken_response=tpl["time_spoken"].format(line=time_line),
                    uncertainty=[tpl["mock_note"]],
                )

        return ModelAskPayload(
            answer=tpl["unknown_ans"],
            spoken_response=tpl["unknown_spoken"],
            uncertainty=[tpl["mock_note"], tpl["unknown_note"]],
        )


def _flatten_context_text(context: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("description", "extracted_text", "action_summary"):
        val = context.get(key)
        if isinstance(val, str) and val.strip():
            parts.append(val)
    details = context.get("important_details")
    if isinstance(details, list):
        parts.extend(str(item) for item in details if item)
    return "\n".join(parts)


def _find_matching_detail(context: dict[str, Any], keywords: tuple[str, ...]) -> str | None:
    details = context.get("important_details")
    if isinstance(details, list):
        for item in details:
            text = str(item)
            if any(kw in text.lower() for kw in keywords):
                return text
    for key in ("extracted_text", "description", "action_summary"):
        val = context.get(key)
        if isinstance(val, str):
            for line in val.splitlines():
                if any(kw in line.lower() for kw in keywords):
                    return line.strip()
    return None
