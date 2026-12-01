"use server";

import { LoginSchema } from "@/schemas";
import { z } from "zod";
import { signIn } from "../../../auth";
import { DEFAULT_LOGIN_REDIRECT } from "../../../routes";
import { AuthError } from "next-auth";

export const login = async (
  values: z.infer<typeof LoginSchema>,
  callbackUrl?: string | null,
) => {
  const validateFields = LoginSchema.safeParse(values);

  if (!validateFields.success) {
    return { error: "Campos inválidos" };
  }

  const { email, password } = validateFields.data;

  try {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    // signIn returns the redirect URL on both success and failure.
    if (
      typeof result === "string" &&
      (result.includes("error") || result.includes("/auth/error"))
    ) {
      console.error("signIn failed, redirect URL:", result);
      return { error: "Error al iniciar sesión. Verificá tus credenciales." };
    }
  } catch (error) {
    if (error instanceof AuthError) {
      console.error("AuthError:", error.type, error.message);
      return { error: "Error al iniciar sesión. Verificá tus credenciales." };
    }
    throw error;
  }

  return { success: true, redirectTo: callbackUrl || DEFAULT_LOGIN_REDIRECT };
};
