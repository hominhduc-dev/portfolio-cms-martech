export const portraits = {
  cutout: "/portraits/portrait-transparent.webp",
  closeup: "/portraits/portrait-closeup.webp",
  avatar: "/portraits/portrait-avatar.webp",
  monochrome: "/portraits/portrait-monochrome.webp",
  shadow: "/portraits/portrait-shadow.webp",
};

export function portraitUrl(
  url: string,
  variant: "cutout" | "avatar" = "cutout",
) {
  const src = url.trim();
  return !src ||
    src === "/profile-hero.webp" ||
    src === "/profile_image.jpg" ||
    src.endsWith(
      "/1766321156043-z7301693157544_09ecf3739047c71761bb2e2337828dec.jpg",
    )
    ? portraits[variant]
    : src;
}
