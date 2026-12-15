const api = (process.env.API_URL || process.env.VITE_API_URL || "http://localhost:4000/api").replace(/\/$/, "");

export default {
  devIndicators: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: api + "/:path*" }];
  },
};
