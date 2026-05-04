const fs = require('fs');
const path = require('path');
const os = require('os');
const cachePath = path.join(os.homedir(), 'AppData', 'Local', 'electron', 'Cache');
if (fs.existsSync(cachePath)) {
    fs.rmSync(cachePath, { recursive: true, force: true });
    console.log('Cache cleared at', cachePath);
} else {
    console.log('No cache found at', cachePath);
}
