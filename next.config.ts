import type { NextConfig } from "next";

// Site 100% estático para o GitHub Pages (https://<usuario>.github.io/meu_bolso/).
// Em desenvolvimento local o basePath fica vazio para simplificar.
const basePath = process.env.NODE_ENV === "production" ? "/meu_bolso" : "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
