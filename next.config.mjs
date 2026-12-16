const api = (process.env.API_URL || process.env.VITE_API_URL || "http://localhost:4000/api").replace(/\/$/, "");
const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

export default {
  devIndicators: false,
  async headers() {
    return [
      // Keeps the studio and raw API responses out of search results even when
      // something links to them.
      { source: "/admin", headers: noindex },
      { source: "/admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: api + "/:path*" }];
  },
};
