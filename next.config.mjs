/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow larger multipart bodies for image uploads handled by route handlers.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};
export default nextConfig;
