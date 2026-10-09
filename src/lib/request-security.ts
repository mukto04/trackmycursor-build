export function shouldUseSecureCookies(request: Request) {
  // Production must be served through HTTPS. The forwarded protocol handles
  // TLS termination at the office reverse proxy.
  return process.env.NODE_ENV === 'production'
    || request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https'
    || new URL(request.url).protocol === 'https:';
}
