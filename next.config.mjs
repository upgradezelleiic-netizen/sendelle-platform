/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // photos are shrunk in the browser first; this leaves room for several product photos or a payment screenshot
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
