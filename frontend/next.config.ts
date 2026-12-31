import type { NextConfig } from "next";
import { API_URL } from "./src/config/api";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/',
        destination: '/playground',
        permanent: false, // use true if this should be cached permanently
      },
    ];
  },
  // The playground (WASM) calls /api/* in the browser; forward it to the backend
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
