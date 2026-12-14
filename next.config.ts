import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fonts read with fs at runtime by the post image route.
  outputFileTracingIncludes: {
    "/api/posts/image": ["./assets/fonts/**"],
  },
  images: {
    remotePatterns: [new URL("https://images.pokemontcg.io/**")],
  },
};

export default nextConfig;
