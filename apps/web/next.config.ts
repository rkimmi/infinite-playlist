import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@infinite-playlist/auth", "@infinite-playlist/db"],
};

export default nextConfig;
