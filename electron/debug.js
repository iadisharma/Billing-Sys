const e = require('electron')
process.stdout.write('type: ' + typeof e + '\n')
process.stdout.write('app type: ' + (typeof e === 'object' ? typeof e.app : 'N/A') + '\n')
if (e && e.app) {
    e.app.whenReady().then(() => {
        process.stdout.write('app ready!\n')
        e.app.quit()
    })
} else {
    process.stdout.write('app not available: ' + String(e).slice(0, 100) + '\n')
    process.exit(1)
}
