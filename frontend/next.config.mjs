/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["morabaraba-game-engine"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
