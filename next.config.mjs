import path from 'path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { dev, isServer }) => {
    // Add resolve fallback for node modules
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
    };

    // Limit webpack to only scan the project directory
    config.resolve.modules = [
      path.resolve('./node_modules'),
      path.resolve('./src'),
      'node_modules'
    ];

    // Exclude system directories from being scanned
    config.module = {
      ...config.module,
      exprContextCritical: false,
    };

    return config;
  },
  // Turbopack configuration (Next.js 16+ uses Turbopack by default)
  // Empty config allows webpack to be used when needed
  turbopack: {},
  // Explicitly set the base path to current directory
  basePath: '',
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, PATCH, DELETE, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization, Accept, X-Requested-With' },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'rizwancars.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
