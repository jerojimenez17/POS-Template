"use server";

import { RegisterSchema } from "@/schemas";
import { z } from "zod";
import { apiErrorMessage, apiFetch } from "@/lib/api/client";

export const register = async (values: z.infer<typeof RegisterSchema>) => {
  const validateFields = RegisterSchema.safeParse(values);
  if (!validateFields.success) {
    return { error: "Campos inválidos" };
  }
  const { email, password, registerName, businessName } = validateFields.data;
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres" };
  }

  const slug =
    businessName
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "") +
    "-" +
    Date.now().toString().slice(-4);

  try {
    const response = await apiFetch<{ status: string; message: string }>(
      "/auth/register-business",
      {
        method: "POST",
        json: {
          business_name: businessName,
          business_slug: slug,
          name: registerName,
          email,
          password,
        },
      },
    );
    return { success: response.message };
  } catch (error) {
    console.error("Registration error:", error);
    return { error: apiErrorMessage(error, "Error al crear la cuenta") };
  }
};
