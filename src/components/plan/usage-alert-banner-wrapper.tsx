"use client";

import dynamic from "next/dynamic";

const UsageAlertBannerInner = dynamic(
  () => import("./usage-alert-banner").then((m) => ({ default: m.UsageAlertBanner })),
  { ssr: false }
);

export const UsageAlertBannerWrapper = () => {
  return <UsageAlertBannerInner />;
};
