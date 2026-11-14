import { getAuth } from "@clerk/express";
import {
  CreatePremiumCommentBody,
  CreatePremiumCommentResponse,
  CreatePremiumPaymentRequestBody,
  CreatePremiumPaymentRequestResponse,
  DecidePremiumPaymentRequestBody,
  DecidePremiumPaymentRequestParams,
  DecidePremiumPaymentRequestResponse,
  GetPremiumGardeningContentResponse,
  GetPremiumStatusResponse,
  ListPremiumCommentsResponse,
  ListPremiumPaymentRequestsResponse,
} from "@workspace/api-zod";
import {
  db,
  premiumCommentsTable,
  premiumMembersTable,
  premiumPaymentRequestsTable,
} from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { Router, type Request, type Response } from "express";

import { isConfiguredAdmin } from "../lib/premium-auth";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";

const router = Router();
const PREMIUM_PRICE_FILS = 2500;
const PREMIUM_CURRENCY = "JOD";
const ZAIN_CASH_WALLET = "0795077969";
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const storage = new ObjectStorageService();

function userIdFromRequest(req: Request): string | null {
  return getAuth(req).userId;
}

async function hasPremiumAccess(userId: string): Promise<boolean> {
  const [member] = await db
    .select({ userId: premiumMembersTable.userId })
    .from(premiumMembersTable)
    .where(eq(premiumMembersTable.userId, userId))
    .limit(1);
  return Boolean(member);
}

async function validateReceiptPath(
  objectPath: string,
  userId: string,
): Promise<boolean> {
  const prefix = `/objects/uploads/${userId}/`;
  if (!objectPath.startsWith(prefix)) return false;
  const fileId = objectPath.slice(prefix.length);
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return false;

  const objectFile = await storage.getObjectEntityFile(objectPath);
  const metadata = await storage.getObjectEntityMetadata(objectFile);
  const contentType = String(metadata.contentType || "").toLowerCase();
  const size = Number(metadata.size);
  if (
    !ALLOWED_RECEIPT_TYPES.has(contentType) ||
    !Number.isFinite(size) ||
    size < 1 ||
    size > MAX_RECEIPT_SIZE
  ) {
    return false;
  }

  const prefixBytes = await readFilePrefix(objectFile);
  if (!matchesImageSignature(prefixBytes, contentType)) return false;

  await storage.trySetObjectEntityAclPolicy(objectPath, {
    owner: userId,
    visibility: "private",
  });
  return true;
}

function readFilePrefix(file: Awaited<ReturnType<ObjectStorageService["getObjectEntityFile"]>>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = file.createReadStream({ start: 0, end: 11 });
    stream.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    stream.once("error", reject);
    stream.once("end", () => resolve(Buffer.concat(chunks)));
  });
}

function matchesImageSignature(buffer: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return (
    contentType === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

router.get("/premium/status", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const [member, pendingRequest, isAdmin] = await Promise.all([
      hasPremiumAccess(userId),
      db
        .select({ id: premiumPaymentRequestsTable.id })
        .from(premiumPaymentRequestsTable)
        .where(
          and(
            eq(premiumPaymentRequestsTable.userId, userId),
            eq(premiumPaymentRequestsTable.status, "pending"),
          ),
        )
        .limit(1),
      isConfiguredAdmin(userId),
    ]);
    res.json(
      GetPremiumStatusResponse.parse({
        isPremium: member,
        isAdmin,
        hasPendingPayment: pendingRequest.length > 0,
        priceFils: PREMIUM_PRICE_FILS,
        currency: PREMIUM_CURRENCY,
        walletNumber: ZAIN_CASH_WALLET,
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not read Premium status");
    res.status(503).json({ error: "Could not verify membership right now" });
  }
});

router.get("/premium/gardening", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const [isPremium, isAdmin] = await Promise.all([
      hasPremiumAccess(userId),
      isConfiguredAdmin(userId),
    ]);
    if (!isPremium && !isAdmin) {
      res.status(403).json({ error: "Premium access required" });
      return;
    }

    res.json(
      GetPremiumGardeningContentResponse.parse({
        carrotSteps: [
          {
            title: "جهّزي الجزء العلوي",
            description:
              "اقطعي الجزء العلوي من الجزرة مع ترك نحو ٢–٣ سم من الجذر تحته.",
          },
          {
            title: "ضعيه في وعاء ماء",
            description:
              "ضعي الجزء المقطوع في وعاء ضحل مع قليل من الماء؛ اجعلي الماء يلامس أسفل القطعة فقط، ولا تغمري منطقة خروج الأوراق حتى لا تتعفن.",
          },
          {
            title: "انتظري ظهور الأوراق",
            description:
              "ضعي الوعاء قرب نافذة مضيئة وبدّلي الماء بانتظام. عندما تظهر أول ورقة جديدة، انقلي القطعة إلى تربة رطبة.",
          },
          {
            title: "ازرعيها بعمق بسيط",
            description:
              "غطّي الجذر بالتربة على عمق يقارب ١ سم واتركي الأوراق فوق سطحها. هذه التجربة تنمّي الأوراق ولا تعيد تكوين جزرة كاملة.",
          },
        ],
        upcomingPlants: [
          {
            name: "الكيوي",
            image: "gardening-kiwi.jpg",
            alt: "حبات كيوي طازجة",
          },
          {
            name: "الفراولة",
            image: "gardening-strawberries.jpg",
            alt: "فراولة طازجة",
          },
        ],
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not load Premium gardening content");
    res.status(503).json({ error: "Could not load gardening content" });
  }
});

router.post("/premium/payment-requests", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const parsed = CreatePremiumPaymentRequestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payment request" });
    return;
  }
  const transactionReference = parsed.data.transactionReference?.trim() || null;
  const proofObjectPath = parsed.data.proofObjectPath?.trim() || null;
  if (
    (!transactionReference && !proofObjectPath) ||
    (transactionReference !== null && transactionReference.length < 3)
  ) {
    res.status(400).json({ error: "Provide a transfer reference or image proof" });
    return;
  }

  try {
    if (proofObjectPath && !(await validateReceiptPath(proofObjectPath, userId))) {
      res.status(400).json({ error: "The receipt image is invalid or unavailable" });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [member] = await tx
        .select({ userId: premiumMembersTable.userId })
        .from(premiumMembersTable)
        .where(eq(premiumMembersTable.userId, userId))
        .limit(1);
      if (member) return { kind: "already_active" as const };

      const [pending] = await tx
        .select({ id: premiumPaymentRequestsTable.id })
        .from(premiumPaymentRequestsTable)
        .where(
          and(
            eq(premiumPaymentRequestsTable.userId, userId),
            eq(premiumPaymentRequestsTable.status, "pending"),
          ),
        )
        .limit(1);
      if (pending) return { kind: "pending" as const };

      const [request] = await tx
        .insert(premiumPaymentRequestsTable)
        .values({
          userId,
          transactionReference,
          proofObjectPath,
          amountFils: PREMIUM_PRICE_FILS,
          currency: PREMIUM_CURRENCY,
          status: "pending",
        })
        .returning();
      return { kind: "created" as const, request };
    });

    if (result.kind === "already_active" || result.kind === "pending") {
      res.status(409).json({
        error:
          result.kind === "already_active"
            ? "Premium access is already active"
            : "A payment request is already pending",
      });
      return;
    }
    res.status(201).json(CreatePremiumPaymentRequestResponse.parse(result.request));
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(400).json({ error: "The receipt image is invalid or unavailable" });
      return;
    }
    if ((error as { code?: string })?.code === "23505") {
      res.status(409).json({ error: "The transfer reference was already submitted" });
      return;
    }
    req.log.error({ err: error }, "Could not create Premium payment request");
    res.status(500).json({ error: "Could not submit the payment request" });
  }
});

router.get("/premium/admin/payment-requests", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    if (!(await isConfiguredAdmin(userId))) {
      res.status(403).json({ error: "Administrator access required" });
      return;
    }
    const requests = await db
      .select()
      .from(premiumPaymentRequestsTable)
      .orderBy(desc(premiumPaymentRequestsTable.createdAt))
      .limit(500);
    res.json(ListPremiumPaymentRequestsResponse.parse(requests));
  } catch (error) {
    req.log.error({ err: error }, "Could not list Premium payment requests");
    res.status(500).json({ error: "Could not load payment requests" });
  }
});

router.patch(
  "/premium/admin/payment-requests/:id",
  async (req, res): Promise<void> => {
    const userId = userIdFromRequest(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      if (!(await isConfiguredAdmin(userId))) {
        res.status(403).json({ error: "Administrator access required" });
        return;
      }
    } catch (error) {
      req.log.error({ err: error }, "Could not verify payment reviewer");
      res.status(503).json({ error: "Could not verify administrator access" });
      return;
    }

    const parsedId = DecidePremiumPaymentRequestParams.safeParse(req.params);
    const parsedBody = DecidePremiumPaymentRequestBody.safeParse(req.body);
    if (
      !parsedId.success ||
      !Number.isSafeInteger(parsedId.data.id) ||
      parsedId.data.id < 1 ||
      !parsedBody.success
    ) {
      res.status(400).json({ error: "Invalid review request" });
      return;
    }

    try {
      const result = await db.transaction(async (tx) => {
        const [request] = await tx
          .select()
          .from(premiumPaymentRequestsTable)
          .where(eq(premiumPaymentRequestsTable.id, parsedId.data.id))
          .for("update")
          .limit(1);
        if (!request) return { kind: "not_found" as const };
        if (request.status !== "pending") return { kind: "reviewed" as const };

        if (parsedBody.data.decision === "approve") {
          const [existingMember] = await tx
            .select({ userId: premiumMembersTable.userId })
            .from(premiumMembersTable)
            .where(eq(premiumMembersTable.userId, request.userId))
            .limit(1);
          if (existingMember) return { kind: "already_active" as const };
          await tx.insert(premiumMembersTable).values({
            userId: request.userId,
            paymentRequestId: request.id,
          });
        }

        const [updated] = await tx
          .update(premiumPaymentRequestsTable)
          .set({
            status:
              parsedBody.data.decision === "approve" ? "approved" : "rejected",
            reviewedAt: new Date(),
            reviewedBy: userId,
          })
          .where(eq(premiumPaymentRequestsTable.id, request.id))
          .returning();
        return { kind: "updated" as const, request: updated };
      });

      if (result.kind === "not_found") {
        res.status(404).json({ error: "Payment request not found" });
        return;
      }
      if (result.kind === "reviewed" || result.kind === "already_active") {
        res.status(409).json({ error: "Payment request was already reviewed" });
        return;
      }
      res.json(DecidePremiumPaymentRequestResponse.parse(result.request));
    } catch (error) {
      req.log.error({ err: error }, "Could not review Premium payment request");
      res.status(500).json({ error: "Could not update payment request" });
    }
  },
);

router.post("/premium/comments", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const parsed = CreatePremiumCommentBody.safeParse(req.body);
  const content = parsed.success ? parsed.data.content.trim() : "";
  if (!content || content.length > 2000) {
    res.status(400).json({ error: "Comment must contain 1 to 2000 characters" });
    return;
  }

  try {
    if (!(await hasPremiumAccess(userId))) {
      res.status(403).json({ error: "Premium access required" });
      return;
    }
    const [comment] = await db
      .insert(premiumCommentsTable)
      .values({ userId, content })
      .returning();
    res.status(201).json(CreatePremiumCommentResponse.parse(comment));
  } catch (error) {
    req.log.error({ err: error }, "Could not create Premium comment");
    res.status(500).json({ error: "Could not submit comment" });
  }
});

router.get("/premium/admin/comments", async (req, res): Promise<void> => {
  const userId = userIdFromRequest(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    if (!(await isConfiguredAdmin(userId))) {
      res.status(403).json({ error: "Administrator access required" });
      return;
    }
    const comments = await db
      .select()
      .from(premiumCommentsTable)
      .orderBy(desc(premiumCommentsTable.createdAt))
      .limit(250);
    res.json(ListPremiumCommentsResponse.parse(comments));
  } catch (error) {
    req.log.error({ err: error }, "Could not list Premium comments");
    res.status(500).json({ error: "Could not load comments" });
  }
});

export default router;
