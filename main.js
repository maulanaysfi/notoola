const { app, BrowserWindow, Menu, ipcMain } = require('electron/main');
const { spawn } = require("child_process");
const path = require("node:path");
const { event, data } = require('jquery');
const { error } = require('console');
const { stdout, stderr } = require('process');
const { exec } = require('node:child_process');
const kill = require('tree-kill');
const fs = require('fs');

let mainWindow;
let pythonProcess = null;
let serverProcess;

function createWindow() {
    console.log("Starting window.");
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 900,
        minWidth: 500,
        minHeight: 800,
        icon: 'public/img/notoolaicon.png',
        titleBarStyle: 'hiddenInset',
        hasShadow: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        }
    });
    mainWindow.loadURL('http://localhost:57575');

    // mainWindow.loadFile("index.html");

    // Menu.setApplicationMenu(null);

    mainWindow.on('closed', () => {
        mainWindow = null;
    })
};

const pythonPath = path.join(__dirname, "venv", "Scripts", "python.exe");
console.log("python path: ", pythonPath);

ipcMain.on('toggle-record', (event) => {
    if (pythonProcess) {
        console.log('Stopping Python process...');
        pythonProcess.kill();
        pythonProcess = null;
        event.sender.send('record-stopped', 'Python process stopped.');
    } else {
        console.log('Starting to record audio.');

        pythonProcess = spawn(pythonPath, ['venv\\stt.py']);

        // Mengirim output Python ke renderer
        pythonProcess.stdout.on('data', (data) => {
            console.log(`Python Output: ${data}`);
            event.sender.send('record-response', data.toString());
        });

        pythonProcess.stderr.on('data', (data) => {
            console.error(`Python Error: ${data}`);
            event.sender.send('record-error', data.toString());
        });

        pythonProcess.on('close', (code) => {
            console.log(`Python process exited with code ${code}`);
            event.sender.send('record-closed', `Process exited with code ${code}`);

            const enginePy = spawn(pythonPath, ['venv\\engine.py']);

            enginePy.stdout.on('data', (data) => {
                console.log(`Engine Output: ${data}`);
                event.sender.send('summarized-response', data.toString());
            });

            enginePy.stderr.on('data', (data) => {
                console.error(`Engine Error: ${data}`);
                event.sender.send('summarized-error', data.toString());
            });

            enginePy.on('close', (code) => {
                console.log(`Engine process exited with code ${code}`);
                event.sender.send('summarized-closed', `Summarize engine process exited with code ${code}`);
            });

            enginePy.on('error', (err) => {
                console.error('Failed to start engine process:', err);
                event.sender.send('summarized-error', `Failed to start engine: ${err.message}`);
            });
        });

        pythonProcess.on('error', (err) => {
            console.error('Failed to start Python process:', err);
            pythonProcess = null;
            event.sender.send('record-error', `Failed to start Python: ${err.message}`);
        });

        event.sender.send('record-started', 'Recording has started.');
    }
});

ipcMain.handle('read-text-file', async (event, filePath) => {
    try {
        const data = fs.readFileSync(filePath, 'utf-8');
        return data;
    } catch (err) {
        return `Error (read-text-file): ${err.message}`;
    }
});


app.whenReady().then(() => {
    serverProcess = spawn('node', ['server.js'], {
        cwd: __dirname,
        shell: true
    });

    serverProcess.stdout.on('data', (data) => {
        console.log(`[Express]: ${data}`);
    });

    serverProcess.stderr.on('data', (data) => {
        console.error(`[Express error]: ${data}`)
    })

    createWindow();
});

app.on('window-all-closed', () => {
    if (serverProcess) {
        kill(serverProcess.pid);
    }
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
  
app.on('before-quit', () => {
    if (serverProcess) {
        kill(serverProcess.pid);
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
