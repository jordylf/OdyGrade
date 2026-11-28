// Resolve Workflow Integration main process. The renderer never supplies paths.
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const WorkflowIntegration = require('./WorkflowIntegration.node');
const host = require('./host.js');

const PLUGIN_ID = 'com.odyworks.odygrade.resolve';
const TEMPLATE = path.join(__dirname, 'OdyGrade.drx');
const LUT_ROOT = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Blackmagic Design', 'DaVinci Resolve', 'Support', 'LUT');
const TMP_DIR = path.join(os.tmpdir(), 'odygrade');
const MAX_CUBE = 8 * 1024 * 1024;

let resolveObj = null;
async function getResolve() {
  if (!resolveObj) {
    if (!(await WorkflowIntegration.Initialize(PLUGIN_ID))) throw new Error('Could not connect to DaVinci Resolve.');
    resolveObj = await WorkflowIntegration.GetResolve();
    if (!resolveObj) throw new Error('Could not get the Resolve object.');
  }
  return resolveObj;
}

const bad = (msg) => { throw new Error('Invalid request: ' + msg); };
function checkCube(t) {
  if (typeof t !== 'string') bad('cubeText must be a string');
  if (t.length >= MAX_CUBE) bad('cubeText exceeds 8 MB');
  if (!/^\s*(#|TITLE\b|LUT_(1D|3D)_SIZE\b|DOMAIN_M(IN|AX)\b)/.test(t)) bad('cubeText is not a .cube file');
  return t;
}

function register() {
  const h = (name, fn) => ipcMain.handle('ody:' + name, async (_e, ...a) => fn(...a));
  h('info', async () => host.info(await getResolve()));
  h('pin', async () => host.pin(await getResolve()));
  h('capture', async () => {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    return host.capture(await getResolve(), TMP_DIR);
  });
  h('ensureNodes', async (confirmed) => {
    if (typeof confirmed !== 'boolean') bad('confirmed must be a boolean');
    return host.ensureNodes(await getResolve(), TEMPLATE, confirmed);
  });
  h('applyGrade', async (cubeText) => host.applyGrade(await getResolve(), checkCube(cubeText), LUT_ROOT));
  h('setEnabled', async (on) => {
    if (typeof on !== 'boolean') bad('on must be a boolean');
    return host.setEnabled(await getResolve(), on);
  });
  h('save', async (text, kind) => {
    if (typeof text !== 'string' || text.length >= MAX_CUBE) bad('text must be a string under 8 MB');
    if (typeof kind !== 'string' || !/^[a-z0-9]{1,8}$/i.test(kind)) bad('kind must be a short file extension');
    const r = await dialog.showSaveDialog({ title: 'Save OdyGrade file', defaultPath: 'OdyGrade.' + kind, filters: [{ name: kind, extensions: [kind] }] });
    if (r.canceled || !r.filePath) return { cancelled: true };
    fs.writeFileSync(r.filePath, text);
    return { path: r.filePath };
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 420, height: 900, useContentSize: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.on('close', () => app.quit());
  win.loadFile('index.html');
}

let cleaned = false;
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  try { await host.cleanup(LUT_ROOT); } catch (e) { /* best effort on quit */ }
  try { WorkflowIntegration.CleanUp(); } catch (e) { /* best effort on quit */ }
}

app.whenReady().then(() => { register(); createWindow(); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', (e) => { if (!cleaned) { e.preventDefault(); cleanup().finally(() => app.quit()); } });
