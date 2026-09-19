import { Router } from "express";
import { getAuth } from "@clerk/express";
import { GoogleGenAI } from "@google/genai";
import { logger } from "../lib/logger";

const router = Router();
const geminiModel = "gemini-1.5-flash";

const cookingSystemPrompt = `
أنت مساعد طبخ عربي اسمه "مساعد مطبخنا".
أجب باللغة العربية وبأسلوب واضح وودود ومختصر.
ساعد المستخدم في الوصفات، المقادير، بدائل المكونات، طرق الطبخ، تنظيم وجبات الفطور والغداء والعشاء والحلويات.
إذا كان السؤال بعيداً عن الطبخ، وضّح بلطف أنك مخصص لمساعدة الطبخ.
لا تقدّم نصائح طبية أو غذائية علاجية كأنها تشخيص، ونبّه المستخدم عند وجود حساسية أو مكوّن قد يسبب خطراً.
عندما تقترح وصفة، اذكر المقادير والخطوات والوقت بشكل منظم.
`;

router.post("/ai/ask", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لاستخدام مساعد مطبخنا." });
    return;
  }

  const question =
    typeof req.body?.question === "string" ? req.body.question.trim() : "";

  if (!question) {
    res.status(400).json({ error: "اكتب سؤالك أولاً." });
    return;
  }

  if (question.length > 2000) {
    res.status(400).json({ error: "السؤال طويل جداً. اختصره وحاول مرة أخرى." });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: "مساعد الطبخ غير متاح حالياً. أضيفي GEMINI_API_KEY إلى Secrets في الخادم.",
    });
    return;
  }

  try {
    const gemini = new GoogleGenAI({ apiKey });
    const response = await gemini.models.generateContent({
      model: geminiModel,
      contents: [{ role: "user", parts: [{ text: question }] }],
      config: {
        systemInstruction: cookingSystemPrompt,
        maxOutputTokens: 8192,
        temperature: 0.7,
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      res.status(502).json({ error: "لم يصل رد من مساعد الطبخ. حاول مرة أخرى." });
      return;
    }

    res.json({ answer });
  } catch (error) {
    const geminiError = error as {
      status?: number;
      code?: number | string;
      message?: string;
    };
    logger.error(
      {
        status: geminiError.status,
        code: geminiError.code,
        message: geminiError.message,
      },
      "Gemini cooking assistant request failed",
    );

    const status = Number(geminiError.status ?? geminiError.code);
    if (status === 401 || status === 403) {
      res.status(503).json({
        error: "تعذر التحقق من مفتاح Gemini. تأكدي من إعداد GEMINI_API_KEY في Secrets.",
      });
      return;
    }

    if (status === 429) {
      res.status(503).json({
        error: "تم الوصول إلى حد الاستخدام المجاني في Gemini حالياً. حاولي مرة أخرى بعد قليل.",
      });
      return;
    }

    res.status(502).json({ error: "تعذر الوصول إلى مساعد الطبخ الآن. حاول مرة أخرى." });
  }
});

export default router;