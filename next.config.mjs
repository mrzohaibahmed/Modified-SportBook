const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true, // Agar aap TS hata rahe ho, ye line optional hai
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
