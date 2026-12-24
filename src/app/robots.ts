import type { MetadataRoute } from "next";

// Acervo pessoal: fica fora dos buscadores.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
