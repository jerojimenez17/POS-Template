"use server";

import { apiErrorMessage, apiFetch } from "@/lib/api/client";
import { z } from "zod";

const createPublicOrderSchema = z.object({
  businessId: z.string(),
  businessSlug: z.string().min(1),
  client: z.object({
    dni: z.string().min(1, "El DNI es obligatorio"),
    name: z.string().min(1, "El nombre es obligatorio"),
    phone: z.string().optional(),
    email: z.string().email("Correo inválido").optional().or(z.literal("")),
    address: z.string().optional(),
  }).refine((data) => data.phone || data.email, {
    message: "Debe proveer un teléfono o correo electrónico",
    path: ["phone"],
  }),
  items: z.array(
    z.object({
      productId: z.string(),
      code: z.string().optional(),
      description: z.string().optional(),
      price: z.number(),
      quantity: z.number().min(0.01),
      subTotal: z.number(),
    }),
  ).min(1, "Debe seleccionar al menos un producto"),
  total: z.number().min(0),
});

export const createPublicOrder = async (
  input: z.infer<typeof createPublicOrderSchema>,
) => {
  const validated = createPublicOrderSchema.safeParse(input);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Datos del pedido inválidos",
    };
  }
  const { businessSlug, client, items } = validated.data;

  try {
    const order = await apiFetch<{ id: string }>(
      `/public/businesses/${encodeURIComponent(businessSlug)}/orders`,
      {
        method: "POST",
        json: {
          customer: {
            name: client.name,
            email: client.email || null,
            cell_phone: client.phone || null,
            address: client.address || null,
            fiscal_document_type: "DNI",
            fiscal_document_number: client.dni,
          },
          items: items.map((item) => ({
            product_id: item.productId,
            quantity: item.quantity,
          })),
        },
      },
    );
    return { success: true, orderId: order.id };
  } catch (error) {
    console.error("Error creating public order:", error);
    return {
      success: false,
      error: apiErrorMessage(error, "Error al crear el pedido"),
    };
  }
};
