const fs = require('fs');
const path = require('path');

const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.error('build.gradle not found at:', gradlePath);
  process.exit(1);
}

let content = fs.readFileSync(gradlePath, 'utf8');

const releaseSigningBlock = `
        release {
            storeFile file('auction-battle-release.keystore')
            storePassword System.getenv('ANDROID_KEYSTORE_PASS') ?: 'AuctionBattle2026!'
            keyAlias System.getenv('ANDROID_KEY_ALIAS') ?: 'auctionbattle'
            keyPassword System.getenv('ANDROID_KEY_PASS') ?: 'AuctionBattle2026!'
        }
`;

if (!content.includes('auction-battle-release.keystore')) {
  content = content.replace(
    /signingConfigs\s*\{/,
    `signingConfigs {\n${releaseSigningBlock}`
  );
  // Point release buildType to signingConfigs.release
  content = content.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
  fs.writeFileSync(gradlePath, content, 'utf8');
  console.log('Configured release signing in android/app/build.gradle');
} else {
  console.log('Release signing already configured.');
}
