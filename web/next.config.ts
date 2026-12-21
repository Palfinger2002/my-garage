import type { NextConfig } from 'next';

// The browser only talks to this app (port 3001). Requests to /api/* are forwarded to the API.
const nextConfig: NextConfig = {
  // The shared package is plain TypeScript with no build step, so Next.js has to compile it.
  transpilePackages: ['@my-garage/shared'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: 'http://localhost:3000/:path*' }];
  },
};

export default nextConfig;
