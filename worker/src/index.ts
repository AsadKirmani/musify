import { createRemoteJWKSet, jwtVerify } from "jose";

export interface Env {
  FIREBASE_PROJECT_ID: string;
  CLOUDINARY_CLOUD_NAME: string;
  ALLOWED_ORIGINS: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
}

interface FirestoreDocument {
  fields?: {
    ownerId?: { stringValue?: string };
    audioPublicId?: { stringValue?: string };
    coverPublicId?: { stringValue?: string };
  };
}

interface CloudinaryDestroyResponse {
  result?: string;
  error?: { message?: string };
}

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = env.ALLOWED_ORIGINS.split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };

  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  });
}

async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
): Promise<string> {
  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ["RS256"],
  });

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.sub !== "string" || payload.sub.length === 0) {
    throw new Error("Invalid token subject");
  }
  if (typeof payload.auth_time !== "number" || payload.auth_time > nowSec) {
    throw new Error("Invalid auth_time");
  }

  return payload.sub;
}

async function sha1Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "video",
  env: Env,
): Promise<string> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const stringToSign = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
  const signature = await sha1Hex(stringToSign);

  const formBody = new URLSearchParams({
    public_id: publicId,
    invalidate: "true",
    timestamp,
    api_key: env.CLOUDINARY_API_KEY,
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/destroy`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formBody.toString(),
  });

  let data: CloudinaryDestroyResponse = {};
  try {
    data = (await response.json()) as CloudinaryDestroyResponse;
  } catch {}

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
        `Cloudinary destroy failed (HTTP ${response.status})`,
    );
  }

  const result = data.result ?? "";
  if (result !== "ok" && result !== "not found") {
    throw new Error(
      `Unexpected Cloudinary destroy result: ${result || "empty"}`,
    );
  }

  return result;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname !== "/delete-song") {
      return jsonResponse({ error: "Not found" }, 404, corsHeaders);
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
    }

    const authHeader = request.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonResponse(
        { error: "Missing Authorization token" },
        401,
        corsHeaders,
      );
    }
    const idToken = authHeader.slice("Bearer ".length).trim();
    if (!idToken) {
      return jsonResponse(
        { error: "Empty Authorization token" },
        401,
        corsHeaders,
      );
    }

    let uid: string;
    try {
      uid = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID);
    } catch {
      return jsonResponse(
        { error: "Invalid or expired Firebase token" },
        401,
        corsHeaders,
      );
    }

    let songId = "";
    try {
      const body = (await request.json()) as { songId?: unknown };
      if (typeof body.songId === "string") {
        songId = body.songId.trim();
      }
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400, corsHeaders);
    }

    if (
      !songId ||
      songId.length > 200 ||
      songId.includes("/") ||
      songId.includes("..")
    ) {
      return jsonResponse({ error: "Invalid songId" }, 400, corsHeaders);
    }

    if (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      return jsonResponse(
        { error: "Worker Cloudinary secrets are not configured" },
        500,
        corsHeaders,
      );
    }

    const firestoreDocUrl = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/songs/${encodeURIComponent(songId)}`;

    const docRes = await fetch(firestoreDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });

    if (docRes.status === 404) {
      return jsonResponse({ error: "Song not found" }, 404, corsHeaders);
    }
    if (!docRes.ok) {
      return jsonResponse(
        { error: `Failed to read song document (HTTP ${docRes.status})` },
        docRes.status === 403 ? 403 : 502,
        corsHeaders,
      );
    }

    const docData = (await docRes.json()) as FirestoreDocument;
    const ownerId = docData.fields?.ownerId?.stringValue ?? "";
    if (!ownerId || ownerId !== uid) {
      return jsonResponse(
        { error: "You are not allowed to delete this song" },
        403,
        corsHeaders,
      );
    }

    const audioPublicId = docData.fields?.audioPublicId?.stringValue ?? "";
    const coverPublicId = docData.fields?.coverPublicId?.stringValue ?? "";

    let audioResult = "skipped";
    let coverResult = "skipped";

    try {
      if (audioPublicId) {
        audioResult = await destroyCloudinaryAsset(audioPublicId, "video", env);
      }
      if (coverPublicId) {
        coverResult = await destroyCloudinaryAsset(coverPublicId, "image", env);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Cloudinary deletion failed";
      return jsonResponse({ error: message }, 502, corsHeaders);
    }

    const deleteRes = await fetch(firestoreDocUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${idToken}` },
    });
    // Best-effort cleanup for optional lyrics/{songId} document
    const lyricsDocUrl = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/lyrics/${encodeURIComponent(songId)}`;
    try {
      await fetch(lyricsDocUrl, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
    } catch {
      // Non-critical cleanup; ignore errors so song deletion still succeeds
    }

    if (!deleteRes.ok && deleteRes.status !== 404) {
      return jsonResponse(
        {
          error: `Media removed from Cloudinary, but failed to delete Firestore doc (HTTP ${deleteRes.status}). Please retry.`,
        },
        502,
        corsHeaders,
      );
    }

    return jsonResponse(
      { ok: true, deleted: { audio: audioResult, cover: coverResult } },
      200,
      corsHeaders,
    );
  },
};
