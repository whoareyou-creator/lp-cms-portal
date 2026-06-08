Write-Host "Pushing to GitHub as dortusnimely..." -ForegroundColor Green

# Remove old remote
git remote remove origin

# Add YOUR repository (create this on GitHub first!)
Write-Host "
Make sure you've created a repository at:" -ForegroundColor Yellow
Write-Host "https://github.com/new" -ForegroundColor Cyan
Write-Host "Repository name: Liberia-Police-Case-Management-System-CSD" -ForegroundColor Cyan
Write-Host ""
 = Read-Host "Have you created the repository? (y/n)"

if ( -ne 'y') {
    Write-Host "Please create the repository first, then run this script again." -ForegroundColor Red
    exit
}

# Add correct remote
git remote add origin https://github.com/dortusnimely/Liberia-Police-Case-Management-System-CSD.git

Write-Host "
Attempting to push..." -ForegroundColor Yellow

# Try to push
 = git push -u origin main 2>&1

if (128 -eq 0) {
    Write-Host "✅ Successfully pushed to GitHub!" -ForegroundColor Green
    Write-Host "Repository URL: https://github.com/dortusnimely/Liberia-Police-Case-Management-System-CSD" -ForegroundColor Cyan
} else {
    Write-Host "❌ Push failed. Need Personal Access Token." -ForegroundColor Red
    Write-Host "
Get a token from: https://github.com/settings/tokens" -ForegroundColor Yellow
    Write-Host "Select 'repo' scope when creating the token." -ForegroundColor Yellow
    
     = Read-Host "
Enter your Personal Access Token"
    
    # Push with token
    git push https://dortusnimely:@github.com/dortusnimely/Liberia-Police-Case-Management-System-CSD.git main
    
    if (128 -eq 0) {
        Write-Host "✅ Successfully pushed with token!" -ForegroundColor Green
    } else {
        Write-Host "❌ Still failing. Check your token permissions." -ForegroundColor Red
    }
}
