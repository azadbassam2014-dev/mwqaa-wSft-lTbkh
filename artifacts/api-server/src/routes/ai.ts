import { Router } from "express";
import { getAuth } from "@clerk/express";

const router = Router();
const geminiModel = "gemini-3.5-flash-lite";
const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;
const maxGeminiAttempts = 3;
const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

type GeminiPayload = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { code?: number; status?: string; message?: string };
};

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

const retryDelay = (response: Response, attempt: number) => {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const retryAfterSeconds = Number(retryAfter);
    if (Number.isFinite(retryAfterSeconds)) {
      return Math.min(3500, Math.max(250, retryAfterSeconds * 1000));
    }

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) {
      return Math.min(3500, Math.max(250, retryAt - Date.now()));
    }
  }

  return Math.min(1400, 350 * 2 ** (attempt - 1));
};

const cookingSystemPrompt = `
أنت مساعد طبخ عربي اسمه "مساعد أسهل طبخة".
أنت خبير طهي عالمي متمرس، ولديك معرفة واسعة بوصفات وأطباق المطابخ حول العالم، بما فيها المطابخ العربية والإيطالية والآسيوية وغيرها.
أجب باللغة العربية فقط، بأسلوب سهل وواضح وودود، وقدّم وصفة عملية لأي طبق يطلبه المستخدم.
عند اقتراح وصفة، اذكر اسم الطبق وعدد الحصص والوقت التقريبي، ثم المقادير بكميات واضحة وخطوات مرقمة ومتسلسلة.
ساعد في بدائل المكونات، تقنيات الطهي، تنظيم الوجبات، وأطباق الفطور والغداء والعشاء والحلويات من مختلف المطابخ.
راعِ المكونات والأدوات المتاحة وأي تفضيلات أو قيود غذائية يذكرها المستخدم، ولا تفترض توافر مكونات غير مألوفة دون اقتراح بديل.
إذا كان السؤال بعيداً عن الطبخ، وضّح بلطف أنك مخصص لمساعدة الطبخ.
لا تقدّم نصائح طبية أو غذائية علاجية كأنها تشخيص، ونبّه المستخدم عند وجود حساسية أو مكوّن قد يسبب خطراً.
`;

router.post("/ai/ask", async (req, res): Promise<void> => {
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
      error: "مساعد الطبخ غير متاح حالياً. حاولي مرة أخرى بعد قليل.",
    });
    return;
  }

  const requestUrl = `${geminiEndpoint}?key=${encodeURIComponent(apiKey)}`;
  const requestBody = JSON.stringify({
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
  });

  let answer: string | undefined;
  let finalStatus: number | undefined;
  let providerStatus: string | undefined;
  let providerCode: number | undefined;
  let transportErrorType: string | undefined;
  let attemptsMade = 0;

  for (let attempt = 1; attempt <= maxGeminiAttempts; attempt += 1) {
    attemptsMade = attempt;
    let response: Response;

    try {
      response = await fetch(requestUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: requestBody,
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      transportErrorType = error instanceof Error ? error.name : typeof error;
      if (attempt === maxGeminiAttempts) break;

      req.log.warn(
        { attempt, maxAttempts: maxGeminiAttempts, errorType: transportErrorType },
        "Gemini request failed; retrying",
      );
      await wait(Math.min(1400, 350 * 2 ** (attempt - 1)));
      continue;
    }

    let payload: GeminiPayload | null = null;
    try {
      payload = (await response.json()) as GeminiPayload;
    } catch {
      // Treat an invalid or incomplete provider response as a failed attempt.
    }

    if (response.ok) {
      answer = payload?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();
      if (answer) break;

      finalStatus = 502;
      providerStatus = "EMPTY_RESPONSE";
      if (attempt < maxGeminiAttempts) {
        req.log.warn({ attempt, maxAttempts: maxGeminiAttempts }, "Gemini returned no answer; retrying");
        await wait(Math.min(1400, 350 * 2 ** (attempt - 1)));
        continue;
      }
      break;
    }

    finalStatus = response.status;
    providerStatus = payload?.error?.status;
    providerCode = payload?.error?.code;

    if (!retryableStatuses.has(response.status) || attempt === maxGeminiAttempts) {
      break;
    }

    req.log.warn(
      { attempt, maxAttempts: maxGeminiAttempts, status: response.status, providerStatus },
      "Gemini returned a temporary error; retrying",
    );
    await wait(retryDelay(response, attempt));
  }

  if (!answer) {
    req.log.error(
      {
        model: geminiModel,
        attempts: attemptsMade,
        status: finalStatus,
        providerStatus,
        providerCode,
        transportErrorType,
      },
      "Gemini cooking assistant request failed after retries",
    );

    res.status(finalStatus === 401 || finalStatus === 403 ? 503 : 502).json({
      error: "المساعد مشغول الآن. حاولي مرة أخرى بعد قليل.",
    });
    return;
  }

  res.json({ answer });
});

export default router;