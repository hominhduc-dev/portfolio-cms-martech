export const getSiteUrl = () => {
  const envUrl = import.meta.env.VITE_SITE_URL as string | undefined;
  if (envUrl) return envUrl.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "";
};

export const toAbsoluteUrl = (path: string) => {
  const base = getSiteUrl();
  if (!base) return path;
  if (!path) return base;
  if (path.startsWith("http")) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
};

export const defaultOgImage = () => toAbsoluteUrl("/profile_image.jpg");
