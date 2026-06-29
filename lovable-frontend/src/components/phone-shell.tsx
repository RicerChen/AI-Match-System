import { ReactNode, useEffect, useState } from "react";

/**
 * 在桌面预览时套上手机壳，在真实手机宽度（<=430px）下铺满全屏。
 */
export function PhoneShell({ children }: { children: ReactNode }) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 430);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (isMobile) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-background">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-warm p-6">
      <div
        className="relative h-[844px] w-[390px] overflow-hidden rounded-[44px] border-[10px] border-foreground/90 bg-background shadow-card"
        style={{ boxShadow: "0 30px 80px -30px rgba(0,0,0,0.4)" }}
      >
        {/* 灵动岛 */}
        <div className="pointer-events-none absolute left-1/2 top-2 z-50 h-7 w-28 -translate-x-1/2 rounded-full bg-foreground/90" />
        <div className="relative h-full w-full overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
