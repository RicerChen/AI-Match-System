import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { PhoneShell } from "@/components/phone-shell";
import YuanjuApp from "@/components/yuanju-app";
import "@/styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PhoneShell>
      <YuanjuApp />
    </PhoneShell>
  </StrictMode>
);
