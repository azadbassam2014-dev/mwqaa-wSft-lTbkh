import { Router } from "express";
import { getAuth } from "@clerk/express";
import OpenAI from "openai";
import { logger } from "../lib/logger";

const router = Router();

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

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "مساعد الطبخ غير متاح حالياً." });
    return;
  }

  try {
    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 900,
      messages: [
        { role: "system", content: cookingSystemPrompt },
        { role: "user", content: question },
      ],
    });

    const answer = completion.choices[0]?.message?.content?.trim();
    if (!answer) {
      res.status(502).json({ error: "لم يصل رد من مساعد الطبخ. حاول مرة أخرى." });
      return;
    }

    res.json({ answer });
  } catch (error) {
    logger.error({ err: error }, "AI cooking assistant request failed");
    res.status(502).json({ error: "تعذر الوصول إلى مساعد الطبخ الآن. حاول مرة أخرى." });
  }
});

export default router;