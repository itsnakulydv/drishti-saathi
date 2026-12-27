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

_MOCK_IMPORTANT_DETAILS = [
    "Department: Cardiology",
    "Room: 204",
    "Floor: Second Floor",
    "Time: 10:00 AM - 1:00 PM",
    "Fee: Rs. 200",
]

# Per-language templates:
# description_tpl (uses fmt, w, h), action_summary, spoken_response, uncertainty_notice,
# empty_ctx_ans, empty_ctx_spoken, room_ans_tpl, room_spoken_tpl,
# time_ans_tpl, time_spoken_tpl, unknown_ans, unknown_spoken
_MOCK_TEMPLATES: dict[Language, dict[str, str]] = {
    "en": {
        "description": "[MOCK MODE] Simulated analysis of uploaded {fmt} image ({w}x{h} px). Sample hospital OPD notice for Cardiology.",
        "action_summary": "[MOCK MODE] Go to Room 204 on the Second Floor for Cardiology OPD between 10:00 AM and 1:00 PM.",
        "spoken_response": "[MOCK MODE] Please go to Room 204 on the second floor for Cardiology between 10:00 AM and 1:00 PM.",
        "sim_note": "Simulated notice content is for development and testing only.",
        "empty_ans": "[MOCK MODE] No prior image analysis context was provided, so I cannot answer this question reliably.",
        "empty_spoken": "[MOCK MODE] I do not have any previous image details. Please analyze an image first.",
        "empty_note": "Supplied context is empty; requested detail cannot be verified.",
        "room_ans": "[MOCK MODE] Based on the analyzed notice, you need to go to {line}.",
        "room_spoken": "[MOCK MODE] You need to go to {line}.",
        "time_ans": "[MOCK MODE] The listed timing is {line}.",
        "time_spoken": "[MOCK MODE] The timing is {line}.",
        "unknown_ans": "[MOCK MODE] The requested detail is not clearly available in the supplied analysis context.",
        "unknown_spoken": "[MOCK MODE] Sorry, that detail is not clear in the analyzed information.",
        "unknown_note": "Requested detail was not found in the supplied analysis context.",
    },
    "zh": {
        "description": "[MOCK MODE] 这是已上传 {fmt} 图片（{w}x{h} px）的模拟分析。医院门诊通知显示 Cardiology 科室在 Second Floor 的 Room 204。",
        "action_summary": "[MOCK MODE] 请于 10:00 AM - 1:00 PM 前往 Second Floor 的 Room 204 就诊 Cardiology 门诊。",
        "spoken_response": "[MOCK MODE] 请在 10:00 AM - 1:00 PM 期间前往 Second Floor 的 Room 204 就诊 Cardiology。",
        "sim_note": "模拟通知内容仅用于开发与测试。",
        "empty_ans": "[MOCK MODE] 未提供先前的图片分析上下文，因此无法可靠回答此问题。",
        "empty_spoken": "[MOCK MODE] 没有先前的图片信息，请先分析一张图片。",
        "empty_note": "提供的上下文为空，无法核实请求的信息。",
        "room_ans": "[MOCK MODE] 根据已分析的通知，您需要前往 {line}。",
        "room_spoken": "[MOCK MODE] 您需要前往 {line}。",
        "time_ans": "[MOCK MODE] 通知中列出的时间是 {line}。",
        "time_spoken": "[MOCK MODE] 时间是 {line}。",
        "unknown_ans": "[MOCK MODE] 所提供的分析上下文中没有明确包含您询问的详细信息。",
        "unknown_spoken": "[MOCK MODE] 抱歉，已分析的信息中没有清楚说明该细节。",
        "unknown_note": "在所提供的分析上下文中未找到请求的详细信息。",
    },
    "hi": {
        "description": "[MOCK MODE] यह एक {fmt} छवि ({w}x{h} px) का सिम्युलेटेड विश्लेषण है। अस्पताल के नोटिस के अनुसार Cardiology ओपीडी Second Floor पर Room 204 में है।",
        "action_summary": "[MOCK MODE] आपको Cardiology ओपीडी के लिए Second Floor पर Room 204 में 10:00 AM - 1:00 PM के बीच जाना है।",
        "spoken_response": "[MOCK MODE] आपको Cardiology ओपीडी के लिए Second Floor पर Room 204 में 10:00 AM - 1:00 PM के बीच जाना है।",
        "sim_note": "सिम्युलेटेड नोटिस सामग्री केवल विकास और परीक्षण के लिए है।",
        "empty_ans": "[MOCK MODE] कोई पिछला छवि संदर्भ उपलब्ध नहीं है, इसलिए मैं इस सवाल का सही जवाब नहीं दे सकता।",
        "empty_spoken": "[MOCK MODE] पिछली फोटो की जानकारी उपलब्ध नहीं है। कृपया पहले एक फोटो का विश्लेषण करें।",
        "empty_note": "प्रदान किया गया संदर्भ खाली है; मांगी गई जानकारी सत्यापित नहीं की जा सकती।",
        "room_ans": "[MOCK MODE] दी गई जानकारी के अनुसार आपको {line} में जाना है।",
        "room_spoken": "[MOCK MODE] आपको {line} में जाना है।",
        "time_ans": "[MOCK MODE] समय की जानकारी: {line}।",
        "time_spoken": "[MOCK MODE] समय {line} है।",
        "unknown_ans": "[MOCK MODE] दी गई जानकारी में इस सवाल का स्पष्ट उत्तर नहीं मिला।",
        "unknown_spoken": "[MOCK MODE] माफ कीजिए, इस फोटो की जानकारी में यह बात साफ नहीं है।",
        "unknown_note": "प्रदान किए गए विश्लेषण संदर्भ में मांगी गई जानकारी नहीं मिली।",
    },
    "es": {
        "description": "[MOCK MODE] Análisis simulado de la imagen {fmt} ({w}x{h} px). El aviso del hospital indica que Cardiology está en Room 204, Second Floor.",
        "action_summary": "[MOCK MODE] Diríjase a Room 204 en el Second Floor para la consulta de Cardiology entre 10:00 AM - 1:00 PM.",
        "spoken_response": "[MOCK MODE] Por favor vaya a Room 204 en el Second Floor para Cardiology entre 10:00 AM - 1:00 PM.",
        "sim_note": "El contenido simulado del aviso es solo para desarrollo y pruebas.",
        "empty_ans": "[MOCK MODE] No se proporcionó contexto previo de análisis, por lo que no puedo responder con certeza.",
        "empty_spoken": "[MOCK MODE] No tengo detalles de una imagen previa. Analice una imagen primero.",
        "empty_note": "El contexto proporcionado está vacío; no se puede verificar el dato solicitado.",
        "room_ans": "[MOCK MODE] Según el aviso analizado, debe ir a {line}.",
        "room_spoken": "[MOCK MODE] Debe ir a {line}.",
        "time_ans": "[MOCK MODE] El horario indicado es {line}.",
        "time_spoken": "[MOCK MODE] El horario es {line}.",
        "unknown_ans": "[MOCK MODE] El detalle solicitado no aparece claramente en el contexto proporcionado.",
        "unknown_spoken": "[MOCK MODE] Lo siento, ese detalle no está claro en la información analizada.",
        "unknown_note": "El detalle solicitado no se encontró en el contexto de análisis.",
    },
    "ar": {
        "description": "[MOCK MODE] تحليل محاكى للصورة بصيغة {fmt} ({w}x{h} px). يوضح إشعار المستشفى أن قسم Cardiology في Room 204 بالطابق Second Floor.",
        "action_summary": "[MOCK MODE] توجه إلى Room 204 في Second Floor لقسم Cardiology بين 10:00 AM - 1:00 PM.",
        "spoken_response": "[MOCK MODE] يرجى التوجه إلى Room 204 في Second Floor لقسم Cardiology من 10:00 AM - 1:00 PM.",
        "sim_note": "محتوى الإشعار المحاكى مخصص للتطوير والاختبار فقط.",
        "empty_ans": "[MOCK MODE] لم يتم توفير سياق تحليل سابق للصورة، لذا لا يمكنني الإجابة بدقة.",
        "empty_spoken": "[MOCK MODE] لا تتوفر تفاصيل صورة سابقة. يرجى تحليل صورة أولاً.",
        "empty_note": "السياق المقدم فارغ؛ لا يمكن التحقق من التفاصيل المطلوبة.",
        "room_ans": "[MOCK MODE] بناءً على الإشعار، يجب التوجه إلى {line}.",
        "room_spoken": "[MOCK MODE] يجب التوجه إلى {line}.",
        "time_ans": "[MOCK MODE] الموعد المدرج هو {line}.",
        "time_spoken": "[MOCK MODE] الموعد هو {line}.",
        "unknown_ans": "[MOCK MODE] التفاصيل المطلوبة غير واضحة في سياق التحليل المقدم.",
        "unknown_spoken": "[MOCK MODE] عذراً، هذه المعلومة غير واضحة في البيانات المحللة.",
        "unknown_note": "لم يتم العثور على التفاصيل المطلوبة في سياق التحليل المقدم.",
    },
    "fr": {
        "description": "[MOCK MODE] Analyse simulée de l'image {fmt} ({w}x{h} px). L'avis de l'hôpital indique que le service Cardiology se trouve à Room 204, Second Floor.",
        "action_summary": "[MOCK MODE] Rendez-vous à Room 204 au Second Floor pour Cardiology entre 10:00 AM - 1:00 PM.",
        "spoken_response": "[MOCK MODE] Veuillez aller à Room 204 au Second Floor pour Cardiology entre 10:00 AM - 1:00 PM.",
        "sim_note": "Le contenu simulé de l'avis est destiné uniquement au développement et aux tests.",
        "empty_ans": "[MOCK MODE] Aucun contexte d'analyse d'image précédent n'a été fourni, je ne peux donc pas répondre de manière fiable.",
        "empty_spoken": "[MOCK MODE] Je n'ai aucune information d'image précédente. Veuillez d'abord analyser une image.",
        "empty_note": "Le contexte fourni est vide ; le détail demandé ne peut pas être vérifié.",
        "room_ans": "[MOCK MODE] D'après l'avis analysé, vous devez vous rendre à {line}.",
        "room_spoken": "[MOCK MODE] Vous devez vous rendre à {line}.",
        "time_ans": "[MOCK MODE] L'horaire indiqué est {line}.",
        "time_spoken": "[MOCK MODE] L'horaire est {line}.",
        "unknown_ans": "[MOCK MODE] Le détail demandé n'est pas clairement disponible dans le contexte fourni.",
        "unknown_spoken": "[MOCK MODE] Désolé, ce détail n'est pas clair dans les informations analysées.",
        "unknown_note": "Le détail demandé est introuvable dans le contexte d'analyse fourni.",
    },
    "bn": {
        "description": "[MOCK MODE] এটি আপলোড করা {fmt} ছবির ({w}x{h} px) একটি সিমুলেটেড বিশ্লেষণ। হাসপাতালের নোটিশ অনুযায়ী Cardiology বিভাগ Second Floor-এর Room 204-এ অবস্থিত।",
        "action_summary": "[MOCK MODE] Cardiology বহির্বিভাগের জন্য Second Floor-এর Room 204-এ 10:00 AM - 1:00 PM এর মধ্যে যান।",
        "spoken_response": "[MOCK MODE] অনুগ্রহ করে Cardiology-র জন্য Second Floor-এর Room 204-এ 10:00 AM - 1:00 PM এর মধ্যে যান।",
        "sim_note": "সিমুলেটেড নোটিশের তথ্য শুধুমাত্র ডেভেলপমেন্ট ও পরীক্ষার জন্য।",
        "empty_ans": "[MOCK MODE] পূর্ববর্তী ছবির কোনো বিশ্লেষণ প্রসঙ্গ দেওয়া হয়নি, তাই আমি নিশ্চিতভাবে উত্তর দিতে পারছি না।",
        "empty_spoken": "[MOCK MODE] আগের ছবির কোনো তথ্য নেই। অনুগ্রহ করে আগে একটি ছবি বিশ্লেষণ করুন।",
        "empty_note": "প্রদত্ত প্রসঙ্গ খালি; অনুরোধকৃত তথ্য যাচাই করা সম্ভব নয়।",
        "room_ans": "[MOCK MODE] বিশ্লেষিত নোটিশ অনুযায়ী আপনাকে {line}-এ যেতে হবে।",
        "room_spoken": "[MOCK MODE] আপনাকে {line}-এ যেতে হবে।",
        "time_ans": "[MOCK MODE] নির্ধারিত সময় হলো {line}।",
        "time_spoken": "[MOCK MODE] সময় হলো {line}।",
        "unknown_ans": "[MOCK MODE] প্রদত্ত বিশ্লেষণ প্রসঙ্গে এই প্রশ্নের স্পষ্ট উত্তর পাওয়া যায়নি।",
        "unknown_spoken": "[MOCK MODE] দুঃখিত, বিশ্লেষিত তথ্যে এই বিষয়টি স্পষ্ট নয়।",
        "unknown_note": "প্রদত্ত বিশ্লেষণ প্রসঙ্গে অনুরোধকৃত তথ্য পাওয়া যায়নি।",
    },
    "pt": {
        "description": "[MOCK MODE] Análise simulada da imagem {fmt} ({w}x{h} px). O aviso do hospital informa que Cardiology fica em Room 204, Second Floor.",
        "action_summary": "[MOCK MODE] Vá para Room 204 no Second Floor para Cardiology entre 10:00 AM - 1:00 PM.",
        "spoken_response": "[MOCK MODE] Por favor, vá até Room 204 no Second Floor para Cardiology entre 10:00 AM - 1:00 PM.",
        "sim_note": "O conteúdo simulado do aviso é apenas para desenvolvimento e testes.",
        "empty_ans": "[MOCK MODE] Nenhum contexto anterior de análise de imagem foi fornecido, portanto não posso responder com segurança.",
        "empty_spoken": "[MOCK MODE] Não tenho detalhes de uma imagem anterior. Analise uma imagem primeiro.",
        "empty_note": "O contexto fornecido está vazio; não é possível verificar o detalhe solicitado.",
        "room_ans": "[MOCK MODE] Com base no aviso analisado, você deve ir para {line}.",
        "room_spoken": "[MOCK MODE] Você deve ir para {line}.",
        "time_ans": "[MOCK MODE] O horário informado é {line}.",
        "time_spoken": "[MOCK MODE] O horário é {line}.",
        "unknown_ans": "[MOCK MODE] O detalhe solicitado não está claramente disponível no contexto de análise fornecido.",
        "unknown_spoken": "[MOCK MODE] Desculpe, esse detalhe não está claro nas informações analisadas.",
        "unknown_note": "O detalhe solicitado não foi encontrado no contexto de análise fornecido.",
    },
    "id": {
        "description": "[MOCK MODE] Analisis simulasi gambar {fmt} ({w}x{h} px). Pemberitahuan rumah sakit menunjukkan poli Cardiology berada di Room 204, Second Floor.",
        "action_summary": "[MOCK MODE] Silakan menuju Room 204 di Second Floor untuk poli Cardiology antara 10:00 AM - 1:00 PM.",
        "spoken_response": "[MOCK MODE] Silakan pergi ke Room 204 di Second Floor untuk Cardiology pada pukul 10:00 AM - 1:00 PM.",
        "sim_note": "Konten pemberitahuan simulasi hanya untuk pengembangan dan pengujian.",
        "empty_ans": "[MOCK MODE] Tidak ada konteks analisis gambar sebelumnya, sehingga saya tidak dapat menjawab pertanyaan ini dengan pasti.",
        "empty_spoken": "[MOCK MODE] Belum ada detail gambar sebelumnya. Silakan analisis gambar terlebih dahulu.",
        "empty_note": "Konteks yang diberikan kosong; detail yang diminta tidak dapat diverifikasi.",
        "room_ans": "[MOCK MODE] Berdasarkan pemberitahuan yang dianalisis, Anda perlu pergi ke {line}.",
        "room_spoken": "[MOCK MODE] Anda perlu pergi ke {line}.",
        "time_ans": "[MOCK MODE] Waktu yang tercantum adalah {line}.",
        "time_spoken": "[MOCK MODE] Waktunya adalah {line}.",
        "unknown_ans": "[MOCK MODE] Detail yang diminta tidak tersedia dengan jelas dalam konteks analisis yang diberikan.",
        "unknown_spoken": "[MOCK MODE] Maaf, detail tersebut tidak jelas dalam informasi yang dianalisis.",
        "unknown_note": "Detail yang diminta tidak ditemukan dalam konteks analisis yang diberikan.",
    },
    "ur": {
        "description": "[MOCK MODE] یہ اپ لوڈ کردہ {fmt} تصویر ({w}x{h} px) کا فرضی تجزیہ ہے۔ اسپتال کے نوٹس کے مطابق Cardiology او پی ڈی Second Floor پر Room 204 میں ہے۔",
        "action_summary": "[MOCK MODE] براہِ کرم Cardiology او پی ڈی کے لیے 10:00 AM - 1:00 PM کے درمیان Second Floor پر Room 204 میں جائیں۔",
        "spoken_response": "[MOCK MODE] براہِ کرم Cardiology کے لیے Second Floor پر Room 204 میں 10:00 AM - 1:00 PM کے درمیان جائیں۔",
        "sim_note": "فرضی نوٹس کا مواد صرف ڈیولپمنٹ اور ٹیسٹنگ کے لیے ہے۔",
        "empty_ans": "[MOCK MODE] تصویر کے تجزیے کا کوئی سابقہ سیاق و سباق فراہم نہیں کیا گیا، اس لیے میں اس سوال کا درست جواب نہیں دے سکتا۔",
        "empty_spoken": "[MOCK MODE] پچھلی تصویر کی کوئی تفصیل موجود نہیں ہے۔ براہِ کرم پہلے کسی تصویر کا تجزیہ کریں۔",
        "empty_note": "فراہم کردہ سیاق و سباق خالی ہے؛ مطلوبہ تفصیل کی تصدیق نہیں ہو سکتی۔",
        "room_ans": "[MOCK MODE] دی گئی معلومات کے مطابق آپ کو {line} میں جانا ہے۔",
        "room_spoken": "[MOCK MODE] آپ کو {line} میں جانا ہے۔",
        "time_ans": "[MOCK MODE] درج شدہ وقت {line} ہے۔",
        "time_spoken": "[MOCK MODE] وقت {line} ہے۔",
        "unknown_ans": "[MOCK MODE] فراہم کردہ تجزیاتی سیاق و سباق میں مطلوبہ تفصیل واضح طور پر موجود نہیں ہے۔",
        "unknown_spoken": "[MOCK MODE] معذرت، تجزیہ کردہ معلومات میں یہ تفصیل واضح نہیں ہے۔",
        "unknown_note": "فراہم کردہ تجزیاتی سیاق و سباق میں مطلوبہ تفصیل نہیں ملی۔",
    },
}

_ROOM_KEYWORDS = (
    "room", "kamra", "kahan", "where",
    "房间", "哪", "कमरा", "कहाँ", "कहां",
    "habitación", "sala", "dónde",
    "غرفة", "أين", "salle", "chambre", "où",
    "রুম", "কক্ষ", "কোথায়", "quarto", "onde",
    "ruang", "mana", "کمرہ", "کہاں",
)

_TIME_KEYWORDS = (
    "time", "baje", "kab", "when", "timing",
    "时间", "几点", "समय", "बजे", "कब",
    "hora", "horario", "cuándo",
    "وقت", "متى", "heure", "horaire", "quand",
    "সময়", "কখন", "horário", "quando",
    "waktu", "jam", "kapan", "کب",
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
            important_details=list(_MOCK_IMPORTANT_DETAILS),
            action_summary=tpl["action_summary"],
            spoken_response=tpl["spoken_response"],
            uncertainty=[
                "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed.",
                tpl["sim_note"],
            ],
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
                uncertainty=[
                    "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed.",
                    tpl["empty_note"],
                ],
            )

        if any(kw in q_lower for kw in _ROOM_KEYWORDS):
            room_line = _find_matching_detail(context, ("room",))
            if room_line:
                return ModelAskPayload(
                    answer=tpl["room_ans"].format(line=room_line),
                    spoken_response=tpl["room_spoken"].format(line=room_line),
                    uncertainty=["MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed."],
                )

        if any(kw in q_lower for kw in _TIME_KEYWORDS):
            time_line = _find_matching_detail(context, ("time", "am", "pm"))
            if time_line:
                return ModelAskPayload(
                    answer=tpl["time_ans"].format(line=time_line),
                    spoken_response=tpl["time_spoken"].format(line=time_line),
                    uncertainty=["MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed."],
                )

        return ModelAskPayload(
            answer=tpl["unknown_ans"],
            spoken_response=tpl["unknown_spoken"],
            uncertainty=[
                "MOCK MODE ACTIVE: No live Gemini Hydrogen inference was performed.",
                tpl["unknown_note"],
            ],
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
