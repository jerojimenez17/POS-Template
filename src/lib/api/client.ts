import { auth } from "@/auth";

const API_URL = (process.env.POS_API_URL || "http://localhost:8000/api/v1").replace(
  /\/$/,
  "",
);
const INTERNAL_KEY = process.env.POS_API_INTERNAL_KEY;

type BridgeResponse = {
  access_token: string;
  expires_in: number;
};

type ApiProblem = {
  code?: string;
  detail?: string;
  message?: string;
  errors?: Array<{ field?: string; message?: string }>;
};

type TokenEntry = {
  token: string;
  expiresAt: number;
};

const tokenCache = new Map<string, TokenEntry>();

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: ApiProblem | null;

  constructor(status: number, body: ApiProblem | null, fallback: string) {
    const detail =
      body?.message ||
      body?.detail ||
      body?.errors?.find((item) => item.message)?.message ||
      fallback;
    super(detail);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = body?.code || "API_ERROR";
    this.body = body;
  }
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }
  console.error("Unexpected API error", error);
  return fallback;
}

export function getApiUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function getApiAccessToken(force = false): Promise<string> {
  if (!INTERNAL_KEY) {
    throw new ApiRequestError(
      500,
      null,
      "Falta POS_API_INTERNAL_KEY en el servidor. Configurá el puente de autenticación.",
    );
  }

  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    throw new ApiRequestError(401, null, "La sesión no tiene email.");
  }

  const cached = tokenCache.get(email);
  if (!force && cached && cached.expiresAt > Date.now() + 5_000) {
    return cached.token;
  }

  const response = await fetch(getApiUrl("/auth/bridge"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Key": INTERNAL_KEY,
    },
    body: JSON.stringify({ email }),
    cache: "no-store",
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiProblem | null;
    throw new ApiRequestError(
      response.status,
      body,
      "No se pudo autenticar contra la API.",
    );
  }

  const data = (await response.json()) as BridgeResponse;
  tokenCache.set(email, {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(1, data.expires_in) * 1000,
  });
  return data.access_token;
}

type ApiRequestInit = Omit<RequestInit, "body"> & {
  json?: unknown;
  body?: BodyInit | null;
  retryOnUnauthorized?: boolean;
};

export async function apiFetch<T>(
  path: string,
  init: ApiRequestInit = {},
): Promise<T> {
  const { json, retryOnUnauthorized = true, headers: inputHeaders, ...rest } = init;
  const headers = new Headers(inputHeaders);
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${await getApiAccessToken()}`);

  const response = await fetch(getApiUrl(path), {
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : init.body,
    cache: "no-store",
  });

  if (
    response.status === 401 &&
    retryOnUnauthorized
  ) {
    const session = await auth();
    if (session?.user?.email) {
      tokenCache.delete(session.user.email);
    }
    return apiFetch<T>(path, { ...init, retryOnUnauthorized: false });
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiProblem | null;
    throw new ApiRequestError(
      response.status,
      body,
      "No se pudo completar la operación contra la API.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
