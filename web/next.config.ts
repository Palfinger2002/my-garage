import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The shared package is plain TypeScript with no build step, so Next.js has to compile it.
  transpilePackages: ['@my-garage/shared'],
};

export default nextConfig;
