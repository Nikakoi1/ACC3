/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "user-value"]
 * @standards: ["response-time-500ms", "comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  // External packages that should not be bundled
  serverExternalPackages: ['@supabase/supabase-js'],
  
  // TypeScript configuration
  typescript: {
    // Enable strict type checking
    ignoreBuildErrors: false,
  },
  
  // ESLint configuration
  eslint: {
    // Don't ignore ESLint errors during builds
    ignoreDuringBuilds: false,
  },
  
  // Image optimization
  images: {
    domains: [],
    formats: ['image/webp', 'image/avif'],
  },
  
  // Environment variables that should be available on the client
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },
  
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ]
  },
  
  // Redirects for better UX
  async redirects() {
    return [
      // Add custom redirects here
    ]
  },
  
  // Rewrites for API proxying
  async rewrites() {
    return [
      // Route group safety nets: map group-prefixed URLs to actual paths
      { source: '/bookkeeping/:path*', destination: '/:path*' },
      { source: '/operations/:path*', destination: '/:path*' },
      { source: '/reporting/:path*', destination: '/:path*' },
      { source: '/settings/:path*', destination: '/:path*' },
    ]
  },
  
  // Webpack configuration for bundle optimization
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    // Custom webpack configuration
    if (!dev && !isServer) {
      // Bundle analyzer in production
      if (process.env.ANALYZE === 'true') {
        const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer')
        config.plugins.push(
          new BundleAnalyzerPlugin({
            analyzerMode: 'static',
            openAnalyzer: false,
          })
        )
      }
    }
    
    return config
  },
  
  // Output configuration
  output: 'standalone',
  
  // Performance budgets (in bytes)
  // These help ensure good performance
  poweredByHeader: false,
  
  // Compress responses
  compress: true,
  
  // Development configuration
  ...(process.env.NODE_ENV === 'development' && {
    // Enable React strict mode in development
    reactStrictMode: true,
  }),
}

module.exports = nextConfig