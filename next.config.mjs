/** @type {import("next").NextConfig} */
const nextConfig = {
  // Dev only: let other devices on the local network use the dev server (HMR etc.).
  // Next.js rejects a bare '*' / '**', so list the private IPv4 ranges + mDNS names.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  serverExternalPackages: ['worker-mailer'],
  experimental: {
    agentUpgrade: 'security',
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};
export default nextConfig;
