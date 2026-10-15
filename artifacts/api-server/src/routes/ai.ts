import { Router } from "express";
import { getAuth } from "@clerk/express";
import { logger } from "../lib/logger";

const router = Router();
const geminiModel = "gemini-3.6-flash";
const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;

const cookingSystemPrompt = `
أنت مساعد طبخ عربي اسمه "مساعد أسهل طبخة".
أجب باللغة العربية فقط، ولا تستخدم أي لغة أخرى، وبأسلوب واضح وودود ومختصر.
ساعد المستخدم في الوصفات، المقادير، بدائل المكونات، طرق الطبخ، تنظيم وجبات الفطور والغداء والعشاء والحلويات.
إذا كان السؤال بعيداً عن الطبخ، وضّح بلطف أنك مخصص لمساعدة الطبخ.
لا تقدّم نصائح طبية أو غذائية علاجية كأنها تشخيص، ونبّه المستخدم عند وجود حساسية أو مكوّن قد يسبب خطراً.
عندما تقترح وصفة، اذكر المقادير والخطوات والوقت بشكل منظم.
`;

router.post("/ai/ask", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لاستخدام مساعد أسهل طبخة." });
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
    const response = await fetch(`${geminiEndpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: cookingSystemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: question }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.7,
        },
      }),
    });

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      error?: { code?: number; status?: string; message?: string };
    };

    if (!response.ok) {
      const providerError = {
        status: response.status,
        code: payload.error?.code,
        providerStatus: payload.error?.status,
        message: payload.error?.message,
      };
      console.error("[Gemini] API request failed:", providerError);
      logger.error(providerError, "Gemini cooking assistant request failed");

      if (response.status === 401 || response.status === 403) {
        res.status(503).json({
          error: "تعذر التحقق من مفتاح Gemini. تأكدي من إعداد GEMINI_API_KEY في Secrets.",
        });
        return;
      }

      if (response.status === 429) {
        res.status(503).json({
          error: "تم الوصول إلى حد الاستخدام المجاني في Gemini حالياً. حاولي مرة أخرى بعد قليل.",
        });
        return;
      }

      res.status(502).json({ error: "تعذر الوصول إلى مساعد الطبخ الآن. حاول مرة أخرى." });
      return;
    }

    const answer = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();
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
    const exceptionDetails = {
      status: geminiError.status,
      code: geminiError.code,
      message: geminiError.message || String(error),
    };
    console.error("[Gemini] Request exception:", exceptionDetails);
    logger.error(exceptionDetails, "Gemini cooking assistant request failed");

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