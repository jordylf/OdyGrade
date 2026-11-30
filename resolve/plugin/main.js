// Resolve Workflow Integration main process. The renderer never supplies paths.
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
app.setName('OdyGrade'); // Resolve starts Electron without reading productName
const path = require('path');
const fs = require('fs');
const os = require('os');
const WorkflowIntegration = require('./WorkflowIntegration.node');
const host = require('./host.js');
const v = require('./validate.js');

const PLUGIN_ID = 'com.odyworks.odygrade.resolve';
const TEMPLATE = path.join(__dirname, 'OdyGrade.drx');
const LUT_ROOT = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Blackmagic Design', 'DaVinci Resolve', 'Support', 'LUT');
const TMP_DIR = path.join(os.tmpdir(), 'odygrade');

let resolvePromise = null;
function getResolve() {
  if (!resolvePromise) {
    resolvePromise = (async () => {
      if (!(await WorkflowIntegration.Initialize(PLUGIN_ID))) throw new Error('Could not connect to DaVinci Resolve.');
      const r = await WorkflowIntegration.GetResolve();
      if (!r) throw new Error('Could not get the Resolve object.');
      return r;
    })().catch((e) => { resolvePromise = null; throw e; });
  }
  return resolvePromise;
}

let win = null;
// Every reply is {ok,value} or {ok:false,error} so the renderer sees the plain host message.
function register() {
  const h = (name, fn) => ipcMain.handle('ody:' + name, async (e, ...a) => {
    try {
      if (!win || win.isDestroyed() || !e.senderFrame || e.senderFrame !== win.webContents.mainFrame) throw new Error('Invalid request: unknown sender');
      return { ok: true, value: await fn(...a) };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  });
  h('info', async () => host.info(await getResolve()));
  h('pin', async () => host.pin(await getResolve()));
  h('capture', async () => {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    const { path: file, switches } = await host.capture(await getResolve(), TMP_DIR);
    return { dataUrl: await v.pngDataUrl(file), switches };
  });
  h('confirm', async () => (await dialog.showMessageBox(win, {
    type: 'question', title: 'OdyGrade', buttons: ['Cancel', 'Replace grade'], defaultId: 0, cancelId: 0,
    message: "OdyGrade will replace this clip's grade with its seven nodes. Your current grade is saved and can be restored. Continue?"
  })).response === 1);
  h('ensureNodes', async (confirmed) => host.ensureNodes(await getResolve(), TEMPLATE, v.checkBool(confirmed, 'confirmed'), TMP_DIR));
  h('setBalance', async (values) => host.setBalance(await getResolve(), v.checkBalance(values)));
  h('setSkinTone', async (tone) => host.setSkinTone(await getResolve(), v.checkTone(tone)));
  h('setSwitch', async (name, on) => host.setSwitch(await getResolve(), v.checkSwitch(name), v.checkBool(on, 'on')));
  h('restoreOriginal', async () => host.restoreOriginal(await getResolve()));
  h('saveStill', async () => host.saveStill(await getResolve()));
  h('applyGrade', async (cubeText) => host.applyGrade(await getResolve(), v.checkCube(cubeText), LUT_ROOT));
  h('setEnabled', async (on) => host.setEnabled(await getResolve(), v.checkBool(on, 'on')));
  h('save', async (text, kind) => {
    v.checkText(text); v.checkKind(kind);
    const r = await dialog.showSaveDialog({ title: 'Save OdyGrade file', defaultPath: 'OdyGrade.' + kind, filters: [{ name: kind, extensions: [kind] }] });
    if (r.canceled || !r.filePath) return { cancelled: true };
    fs.writeFileSync(r.filePath, text);
    return { path: r.filePath };
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 360, height: 760, useContentSize: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.on('close', () => app.quit());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault()); // fires only for navigations after the initial loadFile

  win.loadFile('ui/index.html');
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
