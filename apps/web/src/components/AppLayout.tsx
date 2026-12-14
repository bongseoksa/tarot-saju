import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import AppHeader from "@/components/AppHeader";

export default function AppLayout() {
  const { pathname } = useLocation();
  // Start each screen at the top instead of the previous screen's scroll position.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="relative mx-auto min-h-dvh max-w-screen-sm bg-surface">
      <AppHeader />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
