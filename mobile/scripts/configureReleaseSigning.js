const fs = require('fs');
const path = require('path');

const appGradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
if (!fs.existsSync(appGradlePath)) {
  console.error('app/build.gradle not found at:', appGradlePath);
  process.exit(1);
}

let appGradle = fs.readFileSync(appGradlePath, 'utf8');

const releaseSigningBlock = `
        release {
            storeFile file('auction-battle-release.keystore')
            storePassword System.getenv('ANDROID_KEYSTORE_PASS') ?: 'AuctionBattle2026!'
            keyAlias System.getenv('ANDROID_KEY_ALIAS') ?: 'auctionbattle'
            keyPassword System.getenv('ANDROID_KEY_PASS') ?: 'AuctionBattle2026!'
        }
`;

if (!appGradle.includes('auction-battle-release.keystore')) {
  appGradle = appGradle.replace(
    /signingConfigs\s*\{/,
    `signingConfigs {\n${releaseSigningBlock}`
  );
  appGradle = appGradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
  fs.writeFileSync(appGradlePath, appGradle, 'utf8');
  console.log('Configured release signing in android/app/build.gradle');
}

// Pin Kotlin Gradle plugin to ${kotlinVersion} (1.9.25) so Compose Compiler 1.5.15 matches Kotlin 1.9.25
const rootGradlePath = path.join(__dirname, '..', 'android', 'build.gradle');
if (fs.existsSync(rootGradlePath)) {
  let rootGradle = fs.readFileSync(rootGradlePath, 'utf8');
  rootGradle = rootGradle.replace(
    /classpath\(['"]org\.jetbrains\.kotlin:kotlin-gradle-plugin['"]\)/g,
    'classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${kotlinVersion}")'
  );
  fs.writeFileSync(rootGradlePath, rootGradle, 'utf8');
  console.log('Pinned kotlin-gradle-plugin to ${kotlinVersion} in android/build.gradle');
}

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
