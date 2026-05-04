const electron = require('electron');
console.log('Is app defined?', !!electron.app);
if (electron.app) {
    electron.app.whenReady().then(() => {
        console.log('App is ready! Exiting...');
        electron.app.quit();
    });
} else {
    console.log('electron exported:', Object.keys(electron));
}
