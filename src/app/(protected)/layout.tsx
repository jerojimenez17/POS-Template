import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SideNav from "@/components/ui/SideNav";
import { TrialBannerWrapper } from "@/components/plan/trial-banner-wrapper";
import { UsageAlertBannerWrapper } from "@/components/plan/usage-alert-banner-wrapper";

const ProtectedLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth();
  if (session?.user?.role === "SUPER_ADMIN") {
    redirect("/superadmin/dashboard");
  }

  return (
    <div className="flex min-h-full overflow-hidden">
      <SideNav />
      <main className="flex-1 ml-0 md:ml-14 overflow-y-auto">
        <TrialBannerWrapper />
        <UsageAlertBannerWrapper />
        {children}
      </main>
    </div>
  );
};

export default ProtectedLayout;
