import type { NextConfig } from "next";
import { API_URL } from "./src/config/api";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Addresses of the old pages
  async redirects() {
    return [
      { source: '/playground/:script', destination: '/?script=:script', permanent: false },
      { source: '/(stocks|indexes)/:isin', destination: '/?isin=:isin', permanent: false },
      { source: '/(playground|stocks|indexes)', destination: '/', permanent: false },
    ];
  },
  // The browser calls these on the website's own address; forward them to the backend
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
      { source: '/daily-update', destination: `${API_URL}/daily-update` },
    ];
  },
};

export default nextConfig;
