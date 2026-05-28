/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@ag/engine", "@ag/scene", "@ag/motion", "@ag/design"],
};

module.exports = nextConfig;
