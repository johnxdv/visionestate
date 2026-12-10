import type { MetadataRoute } from "next";

/**
 * /demo est une page de démonstration qu'on envoie en lien direct à un
 * prospect : elle n'est liée depuis nulle part et n'a rien à faire
 * dans un index. Le `Disallow` demande aux robots de ne pas
 * l'explorer ; la balise `noindex` de la page elle-même couvre le cas
 * d'une adresse apprise autrement.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/demo",
    },
  };
}
