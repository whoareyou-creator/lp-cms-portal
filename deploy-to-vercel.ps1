# Deployment script for Vercel with PostgreSQL

Write-Host "🚀 Starting deployment to Vercel with PostgreSQL..." -ForegroundColor Cyan

# Install dependencies
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
npm install pg

# Generate admin password hash
Write-Host "🔐 Generating admin credentials..." -ForegroundColor Yellow
node backend/hash-password.js admin123

# Deploy to Vercel
Write-Host "☁️  Deploying to Vercel..." -ForegroundColor Yellow
npx vercel --prod

Write-Host "✅ Deployment complete!" -ForegroundColor Green
Write-Host "📝 Don't forget to:" -ForegroundColor Cyan
Write-Host "   1. Add DATABASE_URL environment variable in Vercel"
Write-Host "   2. Run migration if you have existing data"
