import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 없앤 화면(운영, 문서, 달력, 요구사항, 실험실, 마일스톤)의 옛 링크는 가까운 화면으로 보낸다.
  // `:path*`는 조각이 없을 때도 맞아서 `/ops`와 `/ops/x`를 함께 받는다.
  // 공개 접수 양식(`/intake/*`)은 바깥 사람이 오므로 보내지 않고 접수 종료 안내를 보인다.
  async redirects() {
    const home = [
      "ops",
      "services",
      "incidents",
      "docs",
      "requirements",
      "labs",
    ];
    const projectTabs = ["docs", "milestones", "calendar", "requirements"];
    return [
      ...home.map((path) => ({
        source: `/${path}/:path*`,
        destination: "/",
        permanent: false,
      })),
      { source: "/calendar", destination: "/me", permanent: false },
      ...projectTabs.map((tab) => ({
        source: `/projects/:projectId/${tab}/:path*`,
        destination: "/projects/:projectId",
        permanent: false,
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
