import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  distDir: process.env.VAYO_HTTP_TEST ? "work/test-next" : undefined,
};

export default config;
