import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'export',
  assetPrefix: '.',
  images: { unoptimized: true },
  trailingSlash: true,
};
export default config;
