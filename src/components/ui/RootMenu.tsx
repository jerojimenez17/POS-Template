"use client";

import MenuCard from "./MenuCard";
import { useSession } from "next-auth/react";
import { getMenuItems } from "./menu-items";

const RootMenu = () => {
  const { data: session } = useSession();
  const businessSlug = session?.user?.businessSlug;
  const role = session?.user?.role;
  const menuItems = getMenuItems(businessSlug, role);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-gray-900 flex items-center justify-center">
      <div className="w-full max-w-6xl px-4 py-8">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {menuItems.map(({ url, title, Icon }) => (
            <MenuCard key={title} url={url} title={title}>
              <Icon
                className={`h-16 w-16 ${url === "#" ? "opacity-50" : ""}`}
                strokeWidth={1.5}
              />
            </MenuCard>
          ))}
        </div>
      </div>
    </div>
  );
};

export default RootMenu;
