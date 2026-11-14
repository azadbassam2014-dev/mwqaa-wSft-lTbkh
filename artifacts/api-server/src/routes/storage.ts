import { Readable } from "stream";
import { getAuth } from "@clerk/express";
import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";
import { Router, type Request, type Response } from "express";

import { isConfiguredAdmin } from "../lib/premium-auth";
import { ObjectPermission } from "../lib/objectAcl";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";

const router = Router();
const storage = new ObjectStorageService();

router.post(
  "/storage/uploads/request-url",
  async (req: Request, res: Response): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Choose a JPEG, PNG, or WebP image up to 5 MB" });
      return;
    }

    try {
      const { uploadURL, objectPath } =
        await storage.getObjectEntityUploadURL(userId);
      res.json(
        RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
          metadata: parsed.data,
        }),
      );
    } catch (error) {
      req.log.error({ err: error }, "Could not create private upload URL");
      res.status(500).json({ error: "Could not prepare the image upload" });
    }
  },
);

router.get(
  "/storage/objects/*path",
  async (req: Request, res: Response): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const rawPath = req.params.path;
    const wildcardPath = Array.isArray(rawPath) ? rawPath.join("/") : rawPath;
    const objectPath = `/objects/${wildcardPath}`;

    try {
      const objectFile = await storage.getObjectEntityFile(objectPath);
      const isOwner = await storage.canAccessObjectEntity({
        userId,
        objectFile,
        requestedPermission: ObjectPermission.READ,
      });
      const isAdmin = isOwner ? false : await isConfiguredAdmin(userId);
      if (!isOwner && !isAdmin) {
        res.status(403).json({ error: "Object access denied" });
        return;
      }

      const response = await storage.downloadObject(objectFile);
      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));
      if (response.body) {
        Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
      } else {
        res.end();
      }
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Object not found" });
        return;
      }
      req.log.error({ err: error }, "Could not serve private object");
      res.status(500).json({ error: "Could not serve the image" });
    }
  },
);

export default router;
