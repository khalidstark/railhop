import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Plain static files in out/, served at the domain root next to /app/ and /map/.
  output: "export",
  images: { unoptimized: true },
};

export default config;
