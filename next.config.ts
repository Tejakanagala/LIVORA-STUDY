import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // School banner uploads are shrunk in the browser first; this leaves room for a ~2.5 MB image.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default nextConfig;
