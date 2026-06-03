const fs = require("fs");

const file = "version.json";
const configFile = "app-config.json";
const version = process.argv[2];

if (!version) {
  console.error("Usage: node scripts/bump-version.js 34.0.0");
  process.exit(1);
}

const versionData = JSON.parse(fs.readFileSync(file, "utf8"));
versionData.version = version;
versionData.date = new Date().toISOString().slice(0, 10);
fs.writeFileSync(file, JSON.stringify(versionData, null, 2));

const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
config.version = version;
fs.writeFileSync(configFile, JSON.stringify(config, null, 2));

console.log(`BlueFocus updated to ${version}`);
