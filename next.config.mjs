export default {
  turbopack: { root: process.cwd() },
  devIndicators: false,
  poweredByHeader: false,
  // The letter is read from disk at run time, so a hosted build has to be told to bring it along.
  outputFileTracingIncludes: { "/api/story": ["./content/private.json"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
      // Models and textures: no new download on a return visit. Changed art shows up within a day.
      ...(process.env.NODE_ENV === "production"
        ? ["/models/:file*", "/nature/:file*"].map((source) => ({
            source,
            headers: [
              {
                key: "Cache-Control",
                value: "public, max-age=86400, stale-while-revalidate=2592000",
              },
            ],
          }))
        : []),
    ];
  },
};
