#!/bin/bash

echo "🚀 Starting deployment to Vercel with PostgreSQL..."

# Install dependencies
echo "📦 Installing dependencies..."
npm install pg

# Generate admin password hash
echo "🔐 Generating admin credentials..."
node backend/hash-password.js admin123

# Deploy to Vercel
echo "☁️  Deploying to Vercel..."
npx vercel --prod

echo "✅ Deployment complete!"
echo "📝 Don't forget to:"
echo "   1. Add DATABASE_URL environment variable in Vercel"
echo "   2. Run migration if you have existing data"
