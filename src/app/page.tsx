import { redirect } from "next/navigation";
import { auth } from "@/auth";
import RootMenu from "@/components/ui/RootMenu";

export default async function Home() {
  const session = await auth();
  if (session?.user?.role === "SUPER_ADMIN") {
    redirect("/superadmin/dashboard");
  }

  return <RootMenu />;
}
