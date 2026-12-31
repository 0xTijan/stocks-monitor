// Runs before every `npm start`: installs packages the first time, and again after an update changed them
const { createHash } = require('crypto');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const stamp = path.join(root, 'node_modules', '.packages');
const folders = ['.', 'backend', 'frontend'];

const fingerprint = () => {
  const hash = createHash('sha256');
  for (const folder of folders) {
    for (const name of ['package.json', 'package-lock.json']) {
      const file = path.join(root, folder, name);
      if (fs.existsSync(file)) hash.update(fs.readFileSync(file));
    }
  }
  return hash.digest('hex');
};

const installed =
  folders.every((folder) => fs.existsSync(path.join(root, folder, 'node_modules'))) &&
  fs.existsSync(stamp) &&
  fs.readFileSync(stamp, 'utf8') === fingerprint();

if (!installed) {
  console.log('Installing packages, this can take a minute...');
  try {
    execSync('npm install', { cwd: root, stdio: 'inherit' });
  } catch {
    console.error('Installing packages failed, see the messages above.');
    process.exit(1);
  }
  fs.writeFileSync(stamp, fingerprint());
}
