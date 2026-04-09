const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

// Configurer les logs pour l'updater
const log = require('electron-log');
log.transports.file.level = "debug";
autoUpdater.logger = log;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 700,
    minWidth: 350,
    minHeight: 500,
    frame: false,
    transparent: false,
    backgroundColor: '#0c0c11',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false, // Permet à SpeechRecognition de fonctionner
    }
  });

  // CRITIQUE: Autoriser le micro AVANT de charger l'URL
  // setPermissionRequestHandler = répondre aux demandes de permission
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowedPermissions = ['media', 'microphone', 'notifications', 'geolocation'];
    if (allowedPermissions.includes(permission)) {
      return callback(true);
    }
    callback(true); // Tout autoriser en dev
  });

  // setPermissionCheckHandler = vérification silencieuse (nécessaire pour SpeechRecognition)
  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission) => {
    return true; // Toujours autoriser
  });

  // Gérer l'URL selon s'il on est en Dev ou Prod
  const isDev = !app.isPackaged;

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Afficher la fenêtre quand elle est prête
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    autoUpdater.checkForUpdatesAndNotify();
  });
}

// Lancement
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Écoute des évènements venant de l'UI (main.js) pour gérer la fenêtre Custom
ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

// Auto Updater Events
autoUpdater.on('update-available', () => {
  log.info('Mise à jour disponible.');
});
autoUpdater.on('update-downloaded', () => {
  log.info('Mise à jour téléchargée. Installation au prochain lancement.');
  // Optionnel: On pourrait redémarrer et installer automatiquement avec: 
  // autoUpdater.quitAndInstall();
});
