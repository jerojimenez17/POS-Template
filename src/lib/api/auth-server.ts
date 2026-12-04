import type { ResolvedFeatures } from "@/types/plan";

const API_URL = (
  process.env.POS_API_URL || "http://localhost:8000/api/v1"
).replace(/\/$/, "");

function getApiUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

type ApiUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
  business_id: string | null;
  email_verified: string | null;
  image: string | null;
};

type ApiBusiness = {
  id: string;
  name: string;
  slug: string;
  account_status: string;
  plan_name: string | null;
  trial_ends_at: string | null;
};

type ApiEntitlements = {
  plan: string;
  features: Record<string, unknown>;
  limits: Record<string, unknown>;
  source: string;
};

type TokenResponse = {
  access_token: string;
  expires_in: number;
  user: ApiUser;
  business: ApiBusiness | null;
  entitlements: ApiEntitlements | null;
};

type MeResponse = {
  user: ApiUser;
  business: ApiBusiness | null;
  entitlements: ApiEntitlements | null;
};

export type ApiIdentity = {
  user: ApiUser;
  business: ApiBusiness | null;
  entitlements: ApiEntitlements | null;
};

const INTERNAL_KEY = process.env.POS_API_INTERNAL_KEY;
const identityCache = new Map<
  string,
  { identity: ApiIdentity; expiresAt: number }
>();

function apiError(message: string, status?: number): Error {
  const error = new Error(message);
  (error as Error & { status?: number }).status = status;
  return error;
}

async function readError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as
    | { message?: string; detail?: string }
    | null;
  return body?.message || body?.detail || "No se pudo autenticar contra la API.";
}

export async function loginWithApi(
  email: string,
  password: string,
): Promise<ApiIdentity> {
  const response = await fetch(getApiUrl("/auth/login"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw apiError(await readError(response), response.status);
  }
  const data = (await response.json()) as TokenResponse;
  return {
    user: data.user,
    business: data.business,
    entitlements: data.entitlements,
  };
}

export async function identityByEmail(
  email: string,
  options: { force?: boolean } = {},
): Promise<ApiIdentity> {
  if (!INTERNAL_KEY) {
    throw apiError("Falta POS_API_INTERNAL_KEY en el servidor.", 500);
  }

  const key = email.toLowerCase();
  const cached = identityCache.get(key);
  if (!options.force && cached && cached.expiresAt > Date.now()) {
    return cached.identity;
  }

  const bridge = await fetch(getApiUrl("/auth/bridge"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Key": INTERNAL_KEY,
      Accept: "application/json",
    },
    body: JSON.stringify({ email: key }),
    cache: "no-store",
  });
  if (!bridge.ok) {
    throw apiError(await readError(bridge), bridge.status);
  }
  const token = (await bridge.json()) as { access_token: string };

  const me = await fetch(getApiUrl("/auth/me"), {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  if (!me.ok) {
    throw apiError(await readError(me), me.status);
  }
  const identity = (await me.json()) as MeResponse;
  identityCache.set(key, {
    identity,
    expiresAt: Date.now() + 60_000,
  });
  return identity;
}

export function flattenEntitlements(
  entitlements: ApiEntitlements,
): ResolvedFeatures {
  return {
    ...entitlements.features,
    ...entitlements.limits,
    plan: entitlements.plan,
  } as unknown as ResolvedFeatures;
}

export function identityToSessionUser(identity: ApiIdentity) {
  const business = identity.business;
  return {
    id: identity.user.id,
    name: identity.user.name,
    email: identity.user.email,
    image: identity.user.image,
    role: identity.user.role,
    businessId: identity.user.business_id ?? null,
    businessName: business?.name ?? null,
    businessSlug: business?.slug ?? null,
    business: business
      ? {
          name: business.name,
          slug: business.slug,
          accountStatus: business.account_status,
          features: flattenEntitlements(
            identity.entitlements ?? {
              plan: "BASIC",
              features: {},
              limits: {},
              source: "platform",
            },
          ),
        }
      : null,
  };
}
