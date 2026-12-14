/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@nexus/shared-web", "@nexus/platform-engine", "@platform/contracts"],
  devIndicators: false,
  env: {
    NEXT_PUBLIC_APP_PILLAR: "teli",
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  webpack: (config) => {
    config.resolve.alias["@/components/shared"] = path.resolve(
      __dirname,
      "../../core/shared-web/src/components/shared"
    );
    config.resolve.alias["@/lib/core"] = path.resolve(
      __dirname,
      "../../core/shared-web/src/lib/core"
    );
    config.resolve.alias["@nexus/platform-engine"] = path.resolve(
      __dirname,
      "../../core/platform-engine/src/index.ts"
    );
    config.resolve.alias["@platform/contracts"] = path.resolve(
      __dirname,
      "../../core/contracts/src/index.ts"
    );
    return config;
  },
};

module.exports = nextConfig;
