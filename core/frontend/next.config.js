/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@nexus/shared-web", "@nexus/platform-engine", "@platform/contracts"],
  devIndicators: false,
  env: {
    NEXT_PUBLIC_APP_PILLAR: "core",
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
      "../shared-web/src/components/shared"
    );
    config.resolve.alias["@/components/erp"] = path.resolve(
      __dirname,
      "../../erp/frontend/src/components/erp"
    );
    config.resolve.alias["@/components/crm"] = path.resolve(
      __dirname,
      "../../crm/frontend/src/components/crm"
    );
    config.resolve.alias["@/components/teli"] = path.resolve(
      __dirname,
      "../../teli/frontend/src/components/teli"
    );
    config.resolve.alias["@/lib/core"] = path.resolve(
      __dirname,
      "../shared-web/src/lib/core"
    );
    config.resolve.alias["@/lib/erp"] = path.resolve(
      __dirname,
      "../../erp/frontend/src/lib/erp"
    );
    config.resolve.alias["@/lib/crm"] = path.resolve(
      __dirname,
      "../../crm/frontend/src/lib/crm"
    );
    config.resolve.alias["@/lib/teli"] = path.resolve(
      __dirname,
      "../../teli/frontend/src/lib/teli"
    );
    config.resolve.alias["@erp"] = path.resolve(
      __dirname,
      "../../erp/frontend/src"
    );
    config.resolve.alias["@crm"] = path.resolve(
      __dirname,
      "../../crm/frontend/src"
    );
    config.resolve.alias["@teli"] = path.resolve(
      __dirname,
      "../../teli/frontend/src"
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
