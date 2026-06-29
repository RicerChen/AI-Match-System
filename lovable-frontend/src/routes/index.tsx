import { createFileRoute } from "@tanstack/react-router";
import { PhoneShell } from "@/components/phone-shell";
import YuanjuApp from "@/components/yuanju-app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "缘聚 AI · 智能婚恋平台" },
      { name: "description", content: "用 AI 找到值得托付的人。画像匹配、缘分报告、安全对话。" },
      { property: "og:title", content: "缘聚 AI · 智能婚恋平台" },
      { property: "og:description", content: "用 AI 找到值得托付的人" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <PhoneShell>
      <YuanjuApp />
    </PhoneShell>
  );
}
