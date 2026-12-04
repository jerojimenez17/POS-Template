import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UserRole } from "@/lib/roles";

/**
 * Server-side guard for every /superadmin page. The layout is the first line
 * of defense; pages call this too so a future route cannot accidentally become
 * reachable just because it was moved outside the layout.
 */
export async function requireSuperAdminPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/auth/login");
    return null;
  }

  if (session.user.role !== UserRole.SUPER_ADMIN) {
    redirect("/");
    return null;
  }

  return session;
}
