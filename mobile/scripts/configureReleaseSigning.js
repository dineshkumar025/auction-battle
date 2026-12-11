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

// Ensure Kotlin 1.9.25 matches Compose Compiler 1.5.15 in Expo SDK 52
const propsPath = path.join(__dirname, '..', 'android', 'gradle.properties');
if (fs.existsSync(propsPath)) {
  let props = fs.readFileSync(propsPath, 'utf8');
  if (props.includes('android.kotlinVersion=')) {
    props = props.replace(/android\.kotlinVersion=.*/g, 'android.kotlinVersion=1.9.25');
  } else {
    props += '\nandroid.kotlinVersion=1.9.25\n';
  }
  fs.writeFileSync(propsPath, props, 'utf8');
  console.log('Configured android.kotlinVersion=1.9.25 in android/gradle.properties');
}
