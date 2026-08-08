import { app, BrowserWindow, ipcMain, dialog, screen } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  processFirstScreen,
  buildSplashCustomImg,
  processSecondScreen,
  SPLASH_IMG_SIZE,
  BMP_EXACT_SIZE
} from './services/bmpEngine.js';
import { connectSsh, execSshCommand, uploadFileSftp, diagnoseDevice } from './services/sshEngine.js';
import { generateRestorePack, DEFAULT_INSTALL_SCRIPT } from './services/packEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  // Calculate dynamic responsive initial window size (88% of screen work area, bounded dynamically)
  const windowWidth = Math.min(1320, Math.max(900, Math.floor(screenWidth * 0.88)));
  const windowHeight = Math.min(960, Math.max(680, Math.floor(screenHeight * 0.88)));

  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    minWidth: 880,
    minHeight: 600,
    center: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#090d16',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Helper for sending live terminal log to UI
function sendLog(text) {
  if (mainWindow) {
    mainWindow.webContents.send('log:stream', text);
  }
}

// Dialog File Selection IPC
ipcMain.handle('dialog:selectFile', async (event, options = {}) => {
  try {
    const targetWin = BrowserWindow.getFocusedWindow() || mainWindow;
    const result = await dialog.showOpenDialog(targetWin, {
      properties: ['openFile', 'showHiddenFiles'],
      filters: options.filters && options.filters.length > 0 ? options.filters : [
        { name: '所有文件', extensions: ['*'] }
      ]
    });
    if (!result.canceled && result.filePaths.length > 0) {
      return result.filePaths[0];
    }
  } catch (err) {
    console.error('showOpenDialog 错误:', err);
  }
  return null;
});

// Local Image Data URL Reader (Bypasses Chromium file:// restriction)
ipcMain.handle('file:readDataUrl', async (event, filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      const ext = path.extname(filePath).toLowerCase();
      let mime = 'image/png';
      if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
      else if (ext === '.webp') mime = 'image/webp';
      else if (ext === '.bmp') mime = 'image/bmp';
      else if (ext === '.gif') mime = 'image/gif';

      const buf = fs.readFileSync(filePath);
      return `data:${mime};base64,${buf.toString('base64')}`;
    }
  } catch (err) {
    console.error('file:readDataUrl 错误:', err);
  }
  return '';
});

// Dialog Save File IPC
ipcMain.handle('dialog:saveFile', async (event, options = {}) => {
  try {
    const targetWin = BrowserWindow.getFocusedWindow() || mainWindow;
    const result = await dialog.showSaveDialog(targetWin, {
      defaultPath: options.defaultPath || 'agnos_c3_logo_restore_pack.tar.gz',
      filters: options.filters || [{ name: 'Archive', extensions: ['tar.gz', 'tgz'] }]
    });
    if (!result.canceled && result.filePath) {
      return result.filePath;
    }
  } catch (err) {
    console.error('showSaveDialog 错误:', err);
  }
  return null;
});

// Image Processing IPC
ipcMain.handle('engine:processImages', async (event, { firstImagePath, secondImagePath, fitMode = 'contain' }) => {
  try {
    let bmpBuffer = null;
    let splashBuffer = null;
    let bgBuffer = null;

    if (firstImagePath && fs.existsSync(firstImagePath)) {
      const inputBuffer = fs.readFileSync(firstImagePath);
      bmpBuffer = await processFirstScreen(inputBuffer, { fit: fitMode });
      splashBuffer = buildSplashCustomImg(bmpBuffer);
    }

    if (secondImagePath && fs.existsSync(secondImagePath)) {
      const inputBuffer = fs.readFileSync(secondImagePath);
      bgBuffer = await processSecondScreen(inputBuffer, { fit: 'cover' });
    }

    return {
      success: true,
      bmpSize: bmpBuffer ? bmpBuffer.length : 0,
      splashSize: splashBuffer ? splashBuffer.length : 0,
      bgSize: bgBuffer ? bgBuffer.length : 0,
      isValid: (splashBuffer ? splashBuffer.length === SPLASH_IMG_SIZE : true) && (bmpBuffer ? bmpBuffer.length === BMP_EXACT_SIZE : true)
    };
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
});

// SSH Diagnostic Connection Test IPC
ipcMain.handle('ssh:test', async (event, sshConfig) => {
  try {
    sendLog(`\n🔌 正在连接设备 SSH (${sshConfig.host}:${sshConfig.port || 22})...\n`);
    const diagResult = await diagnoseDevice(sshConfig, sendLog);
    return diagResult;
  } catch (err) {
    sendLog(`❌ SSH 连接测试失败: ${err.message}\n`);
    return {
      success: false,
      message: err.message
    };
  }
});

// SSH Flash Device Pipeline IPC
ipcMain.handle('ssh:flash', async (event, { sshConfig, firstImagePath, secondImagePath, fitMode = 'contain' }) => {
  let conn = null;
  try {
    sendLog('\n🚀 启动 C3 AGNOS 启动图刷入流程...\n');

    // 1. Process Images & Check Sizes
    sendLog('🎨 [1/5] 图像格式转换与严格大小校验...\n');
    let splashBuffer = null;
    let bgBuffer = null;

    if (firstImagePath && fs.existsSync(firstImagePath)) {
      const firstInput = fs.readFileSync(firstImagePath);
      const bmpBuffer = await processFirstScreen(firstInput, { fit: fitMode });
      
      if (bmpBuffer.length !== BMP_EXACT_SIZE) {
        throw new Error(`第一屏 BMP 尺寸错误 (${bmpBuffer.length} B), 必须精确等于 ${BMP_EXACT_SIZE} 字节`);
      }
      
      splashBuffer = buildSplashCustomImg(bmpBuffer);
      if (splashBuffer.length !== SPLASH_IMG_SIZE) {
        throw new Error(`第一屏 Partition 镜像尺寸错误 (${splashBuffer.length} B), 必须精确等于 ${SPLASH_IMG_SIZE} 字节`);
      }
      sendLog(`  └─ 第一屏已成功生成: splash_custom.img (${splashBuffer.length} 字节)\n`);
    }

    if (secondImagePath && fs.existsSync(secondImagePath)) {
      const secondInput = fs.readFileSync(secondImagePath);
      bgBuffer = await processSecondScreen(secondInput, { fit: 'cover' });
      sendLog(`  └─ 第二屏已成功生成: bg.jpg (${bgBuffer.length} 字节)\n`);
    }

    if (!splashBuffer && !bgBuffer) {
      throw new Error('未选择任何图片！请至少选择第一屏或第二屏图片。');
    }

    // 2. Connect SSH
    sendLog('🔑 [2/5] 连接 SSH 设备鉴权中...\n');
    conn = await connectSsh(sshConfig);
    sendLog('  └─ SSH 鉴权成功！已连入 C3 设备。\n');

    // 3. Backup original files
    sendLog('📦 [3/5] 安全门禁：正在备份 C3 当前第一屏与第二屏图片...\n');
    await execSshCommand(conn, 'mkdir -p /data/agnos_logo_tool/backup', sendLog);

    if (splashBuffer) {
      sendLog('  └─ 备份原厂第一屏 Splash 分区...\n');
      await execSshCommand(
        conn,
        'sudo dd if=/dev/disk/by-partlabel/splash of=/data/agnos_logo_tool/backup/splash_backup.img bs=1M',
        sendLog
      );
    }

    if (bgBuffer) {
      sendLog('  └─ 备份原厂第二屏 bg.jpg...\n');
      await execSshCommand(
        conn,
        'sudo cp /usr/comma/bg.jpg /data/agnos_logo_tool/backup/bg_backup.jpg 2>/dev/null || true',
        sendLog
      );
    }

    // 4. SFTP Upload
    sendLog('📤 [4/5] 正在通过 SFTP 上传刷入包到设备 /data/agnos_logo_tool/...\n');
    if (splashBuffer) {
      sendLog('  └─ 上传 splash_custom.img ...\n');
      await uploadFileSftp(conn, splashBuffer, '/data/agnos_logo_tool/splash_custom.img');
    }
    if (bgBuffer) {
      sendLog('  └─ 上传 bg.jpg ...\n');
      await uploadFileSftp(conn, bgBuffer, '/data/agnos_logo_tool/bg.jpg');
    }

    sendLog('  └─ 上传 install_logo.sh 自动化刷入脚本...\n');
    await uploadFileSftp(conn, Buffer.from(DEFAULT_INSTALL_SCRIPT), '/data/agnos_logo_tool/install_logo.sh');

    // 5. Remote Execute & Reboot
    sendLog('⚡ [5/5] 执行自动刷入与系统重启指令...\n');
    await execSshCommand(
      conn,
      'sudo chmod +x /data/agnos_logo_tool/install_logo.sh && sudo sh /data/agnos_logo_tool/install_logo.sh',
      sendLog
    );

    sendLog('\n🎉 【成功】刷入指令已下发，C3 AGNOS 设备正在自动重启应用新启动图！\n');
    return { success: true };
  } catch (err) {
    sendLog(`\n❌ 刷入过程出错中断: ${err.message}\n`);
    return { success: false, error: err.message };
  } finally {
    if (conn) conn.end();
  }
});

// Export Restore Pack IPC
ipcMain.handle('engine:exportRestorePack', async (event, { firstImagePath, secondImagePath, outputPath, fitMode = 'contain' }) => {
  try {
    sendLog('\n📦 正在生成 C3 AGNOS 启动图恢复包 (.tar.gz)...\n');

    let splashBuffer = null;
    let bgBuffer = null;

    if (firstImagePath && fs.existsSync(firstImagePath)) {
      const bmpBuffer = await processFirstScreen(fs.readFileSync(firstImagePath), { fit: fitMode });
      splashBuffer = buildSplashCustomImg(bmpBuffer);
    }

    if (secondImagePath && fs.existsSync(secondImagePath)) {
      bgBuffer = await processSecondScreen(fs.readFileSync(secondImagePath), { fit: 'cover' });
    }

    const packResult = await generateRestorePack({
      splashBuffer,
      bgBuffer,
      installScriptStr: DEFAULT_INSTALL_SCRIPT,
      outputPath
    });

    sendLog(`✅ 恢复包导出成功！保存位置: ${packResult.path} (${(packResult.size / 1024 / 1024).toFixed(2)} MB)\n`);
    return { success: true, path: packResult.path, size: packResult.size };
  } catch (err) {
    sendLog(`❌ 恢复包生成失败: ${err.message}\n`);
    return { success: false, error: err.message };
  }
});
