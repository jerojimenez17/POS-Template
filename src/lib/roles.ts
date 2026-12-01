export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export const UserRole = {
  USER: "USER",
  ADMIN: "ADMIN",
  SUPER_ADMIN: "SUPER_ADMIN",
} as const satisfies Record<UserRole, UserRole>;
