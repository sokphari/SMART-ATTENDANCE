import type { NextConfig } from "next";

// Local Laravel development uses port 8001; Compose overrides this with its
// internal nginx hostname when building the containerized frontend.
const fallbackApiProxyUrl = "http://localhost:8001";
const configuredApiProxyUrl = process.env.API_PROXY_URL?.trim();

if (process.env.NODE_ENV === "production" && !configuredApiProxyUrl) {
  throw new Error(
    "API_PROXY_URL must be set for production builds so Next.js can reach the Laravel API.",
  );
}

function resolveApiProxyUrl(value: string | undefined): string {
  if (!value) return fallbackApiProxyUrl;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    if (process.env.NODE_ENV === "production") {
      throw new Error("API_PROXY_URL must be a valid absolute HTTP(S) URL in production.");
    }
    console.warn(`Invalid API_PROXY_URL "${value}"; using ${fallbackApiProxyUrl}.`);
    return fallbackApiProxyUrl;
  }

  if (!(["http:", "https:"].includes(url.protocol) && url.hostname)) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("API_PROXY_URL must be a valid absolute HTTP(S) URL in production.");
    }
    console.warn(`Invalid API_PROXY_URL "${value}"; using ${fallbackApiProxyUrl}.`);
    return fallbackApiProxyUrl;
  }

  if (process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    throw new Error("Production API_PROXY_URL cannot point to localhost.");
  }

  return value.replace(/\/+$/, "");
}

const apiProxyUrl = resolveApiProxyUrl(configuredApiProxyUrl);

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    // The CLI-based config probe returns an empty stream in this local Node
    // setup. Use the TypeScript compiler API so production builds can proceed.
    useTypeScriptCli: false,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
