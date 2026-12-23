'use strict';
const { app, BrowserWindow, ipcMain, safeStorage } = require('electron');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { readFile, rm } = require('node:fs/promises');
const { checkUpdate, downloadUpdate } = require('./update/updater.cjs');
const { Outbox } = require('./offline/outbox.cjs');
const { ApiSession } = require('./offline/session.cjs');
const { incomingTransport } = require('./offline/customer_transport.cjs');
const { syncPending } = require('./offline/sync.cjs');
const { queueIncoming } = require('./offline/queue_incoming.cjs');
const { prepareIncoming } = require('./offline/incoming.cjs');
const { OfflineIdentity } = require('./offline/offline_identity.cjs');
const { AutoSync } = require('./offline/auto_sync.cjs');
const { reconnect } = require('./offline/reconnect.cjs');
const { downloadPendingBilties, searchPendingBilties } = require('./offline/delivery_snapshot.cjs');
const { queueDelivery } = require('./offline/queue_delivery.cjs');

// Development shell only: full offline workflows are not ready.
const api = new ApiSession('https://azadpakistangoods.com/api.php');
let queue, identity = null, principal = null, syncing = false, lookups = null, canCreateIncoming = false, canCreateDelivery = false;
const autoSync = new AutoSync(() => runSync());
function activeUser() {
  if (!principal || principal.expires && Date.now() >= principal.expires) throw new Error('Offline access expired. Sign in online.');
  return principal.id;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.whenReady().then(() => {
    queue = new Outbox(path.join(app.getPath('userData'), 'offline-queue.sqlite'));
    queue.recoverInterrupted();
    if (safeStorage.isEncryptionAvailable()) identity = new OfflineIdentity(path.join(app.getPath('userData'), 'offline-identity.sqlite'), safeStorage);
    const win = new BrowserWindow({ width: 1100, height: 760, minWidth: 680, minHeight: 500,
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event, url) => { if (url !== win.webContents.getURL()) event.preventDefault(); });
    win.loadFile(path.join(__dirname, 'ui', 'index.html'));
    app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  });
}

ipcMain.handle('login', async (_event, username, password) => {
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 100 || password.length > 128) throw new Error('Enter a valid username and password.');
  autoSync.stop(); principal = null; lookups = null; canCreateIncoming = false; canCreateDelivery = false;
  const result = await api.login(username, password);
  canCreateIncoming = result.profile.role === 'super_admin' || (result.profile.permissions || []).includes('incoming.create');
  canCreateDelivery = result.profile.role === 'super_admin' || (result.profile.permissions || []).includes('deliveries.create');
  if (!canCreateIncoming && !canCreateDelivery && identity) identity.remove(username);
  lookups = null;
  if (canCreateIncoming || canCreateDelivery) {
    const refs = await api.requestForUser(result.userId, 'lookups');
    if (refs.status === 200 && Array.isArray(refs.body?.stations) && Array.isArray(refs.body?.accounts)) {
      lookups = refs.body;
      if (canCreateDelivery) {
        try { lookups.delivery_snapshot = await downloadPendingBilties((action, payload, params) => api.requestForUser(result.userId, action, payload, params)); }
        catch { lookups.delivery_snapshot = null; }
      }
      if (identity) identity.provision(username, password, result.profile, lookups);
    }
  }
  principal = { id: result.userId, username, expires: null };
  autoSync.start();
  return { userId: result.userId, name: result.profile.full_name || result.profile.username, offline: false };
});
ipcMain.handle('login-offline', (_event, username, password) => {
  if (!identity) throw new Error('Offline sign-in is unavailable on this device.');
  autoSync.stop(); api.clear(); principal = null; lookups = null; canCreateIncoming = false; canCreateDelivery = false;
  const result = identity.authenticate(username, password);
  principal = { id: String(result.user.id), username, expires: result.expires };
  lookups = result.lookups;
  canCreateIncoming = result.user.role === 'super_admin' || result.user.permissions.includes('incoming.create');
  canCreateDelivery = result.user.role === 'super_admin' || result.user.permissions.includes('deliveries.create');
  return { userId: principal.id, name: result.user.full_name || result.user.username, offline: true, expires: result.expires };
});
ipcMain.handle('reconnect', async (_event, username, password) => {
  const userId = activeUser();
  if (syncing) throw new Error('Wait for sync to finish.');
  const result = await reconnect(api, userId, username, password);
  canCreateIncoming = result.profile.role === 'super_admin' || (result.profile.permissions || []).includes('incoming.create');
  canCreateDelivery = result.profile.role === 'super_admin' || (result.profile.permissions || []).includes('deliveries.create');
  if (!canCreateIncoming && !canCreateDelivery) { lookups = null; if (identity) identity.remove(username); }
  else if (identity && lookups) identity.provision(username, password, result.profile, lookups);
  principal.expires = null;
  principal.revision = undefined;
  // Keep the local principal and current form intact. The server rechecks the
  // current account permissions whenever a queued operation is submitted.
  autoSync.start();
  return { ok: true, canCreateIncoming };
});
ipcMain.handle('entries', () => queue.list(activeUser()));
ipcMain.handle('search-delivery-bilties', (_event, query) => {
  activeUser();
  if (!canCreateDelivery || !lookups?.delivery_snapshot || typeof query !== 'string' || query.length > 100) return null;
  return { downloadedAt: lookups.delivery_snapshot.downloadedAt, rows: searchPendingBilties(lookups.delivery_snapshot, query) };
});
ipcMain.handle('queue-delivery', (_event, input) => {
  const userId = activeUser();
  if (!canCreateDelivery || !lookups?.delivery_snapshot) throw new Error('A delivery snapshot and permission are required.');
  return queueDelivery(queue, userId, input, lookups.delivery_snapshot);
});
ipcMain.handle('entry-detail', (_event, id) => {
  if (typeof id !== 'string' || id.length > 100) throw new Error('Invalid entry.');
  return queue.detail(activeUser(), id);
});
ipcMain.handle('discard-conflicts', (_event, ids) => {
  const userId = activeUser();
  if (syncing) throw new Error('Wait for sync to finish.');
  queue.discardConflicts(userId, ids);
  if (api.userId === userId) autoSync.start();
});
ipcMain.handle('retry-entry', (_event, id) => {
  if (syncing) throw new Error('Wait for sync to finish.');
  if (typeof id !== 'string' || id.length > 100) throw new Error('Invalid entry.');
  queue.retryConflict(activeUser(), id);
  if (api.userId === principal.id) autoSync.start();
});
ipcMain.handle('incoming-lookups', () => activeUser() && canCreateIncoming && lookups ? {
  stations: lookups.stations.filter(x => x.status === 'A').map(({ id, name }) => ({ id, name })),
  customers: lookups.accounts.filter(x => x.status === 'A' && Number(x.customer) === 1).map(({ id, name }) => ({ id, name })),
} : null);
ipcMain.handle('queue-incoming', (_event, input) => {
  const userId = activeUser();
  if (!canCreateIncoming || !lookups) throw new Error('Sign in and download incoming-goods details first.');
  return queueIncoming(queue, userId, input, lookups);
});
ipcMain.handle('update-unsent-incoming', (_event, id, input) => {
  const userId = activeUser();
  if (!canCreateIncoming || !lookups || typeof id !== 'string' || id.length > 100) throw new Error('Incoming edit is unavailable.');
  if (!Array.isArray(input?.items) || input.items.some(item => typeof item.account_id !== 'string' || item.account_id.startsWith('offline-customer:') || item.account_id === '__new_temporary__')) throw new Error('Entries with new temporary customers cannot be edited here yet.');
  const payload = prepareIncoming(input, lookups);
  queue.updateUnsent(userId, id, 'save_shipment', payload);
});
async function runSync() {
  const userId = activeUser();
  if (api.userId !== userId) throw new Error('Sign in online to sync.');
  if (syncing) throw new Error('Sync is already running.');
  syncing = true;
  try {
    const owner = principal;
    const request = (action, payload, params) => api.requestForUser(userId, action, payload, params);
    const result = await syncPending(queue, userId, incomingTransport(request, id => queue.resolveCustomer(userId, id)), { continuePastConflicts: true });
    if (owner === principal && ['empty-or-blocked', 'conflict'].includes(result.stopped) && (canCreateIncoming || canCreateDelivery)) {
      const changes = await request('workspace_changes');
      if (changes.status === 401) return { ...result, stopped: 'authentication' };
      const revision = changes.body?.revision;
      if (changes.status === 200 && Number.isSafeInteger(revision) && revision !== owner.revision) {
        const refs = await request('lookups');
        if (refs.status !== 200 || !Array.isArray(refs.body?.stations) || !Array.isArray(refs.body?.accounts)) throw new Error('Unable to refresh workspace data.');
        const snapshot = canCreateDelivery ? await downloadPendingBilties(request) : null;
        const after = await request('workspace_changes');
        if (after.status !== 200 || after.body?.revision !== revision || (snapshot && snapshot.revision !== revision)) throw new Error('Workspace changed during refresh.');
        if (principal === owner) {
          const refreshed = { ...refs.body, delivery_snapshot: snapshot };
          identity?.refreshLookups(owner.username, userId, refreshed);
          lookups = refreshed;
          owner.revision = revision;
        }
      }
    }
    return result;
  }
  finally { syncing = false; }
}
ipcMain.handle('sync', runSync);
ipcMain.handle('sync-status', () => { activeUser(); return autoSync.snapshot(); });
ipcMain.handle('signout', () => { if (syncing) throw new Error('Wait for sync to finish.'); autoSync.stop(); api.clear(); principal = null; lookups = null; canCreateIncoming = false; canCreateDelivery = false; });
let availableUpdate = null, installingUpdate = false;
ipcMain.handle('check-update', async () => {
  const current = app.getVersion();
  if (process.platform !== 'win32' || process.arch !== 'x64' || !app.isPackaged && process.defaultApp) return { current, unsupported: true };
  const key = await readFile(path.join(__dirname, 'update', 'update-public.pem'));
  availableUpdate = await checkUpdate(current, key);
  return { current, available: availableUpdate?.version || null };
});
ipcMain.handle('install-update', async () => {
  if (!availableUpdate || installingUpdate || syncing) throw new Error('Check for updates and wait for sync to finish.');
  installingUpdate = true;
  let downloaded;
  try {
    downloaded = await downloadUpdate(availableUpdate);
    if (syncing) throw new Error('Sync is in progress. Try again when it finishes.');
    const child = spawn(downloaded.installer, ['/UPDATEPID=' + process.pid], { detached: true, stdio: 'ignore', windowsHide: true });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    child.unref();
    app.quit();
  } catch (error) {
    if (downloaded) await rm(downloaded.directory, { recursive: true, force: true });
    throw error;
  } finally { installingUpdate = false; }
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { autoSync.stop(); if (queue) queue.close(); if (identity) identity.close(); api.clear(); });
