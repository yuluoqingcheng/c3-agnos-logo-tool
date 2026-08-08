import { Client } from 'ssh2';
import fs from 'fs';
import path from 'path';
import { convertPpkToPem } from './ppkParser.js';

/**
 * Parses private key file content (supporting both PuTTY .ppk and standard PEM/OpenSSH keys)
 */
export function preparePrivateKey(keyPathOrContent, passphrase) {
  if (!keyPathOrContent || typeof keyPathOrContent !== 'string') {
    throw new Error('未提供私钥文件路径！');
  }

  let keyStr = keyPathOrContent.trim();

  // If it's a file path on disk
  if (fs.existsSync(keyStr)) {
    keyStr = fs.readFileSync(keyStr, 'utf8');
  } else if (!keyStr.includes('-----BEGIN') && !keyStr.includes('PuTTY-User-Key-File')) {
    throw new Error(`私钥文件不存在，请检查路径: ${keyPathOrContent}`);
  }

  // Check if it's a PuTTY PPK file
  if (keyStr.includes('PuTTY-User-Key-File-2') || keyStr.includes('PuTTY-User-Key-File-3')) {
    try {
      const pemKey = convertPpkToPem(keyStr);
      return pemKey;
    } catch (err) {
      throw new Error(`PPK 密钥解析转换失败: ${err.message}`);
    }
  }

  // Standard OpenSSH / PEM key
  return keyStr;
}

/**
 * Creates and connects an SSH client
 */
export function connectSsh(config) {
  return new Promise((resolve, reject) => {
    const conn = new Client();

    const connectOptions = {
      host: (config.host || '192.168.0.34').trim(),
      port: parseInt(config.port || 22, 10),
      username: (config.username || 'comma').trim(),
      readyTimeout: 5000,
      keepaliveInterval: 3000
    };

    if (config.authType === 'key') {
      if (!config.privateKeyPath || !config.privateKeyPath.trim()) {
        return reject(new Error('您选择了【PPK/私钥文件】认证，但尚未选择密钥文件！请点击“浏览...”按钮选择 .ppk 或 .pem 文件。'));
      }
      try {
        connectOptions.privateKey = preparePrivateKey(config.privateKeyPath, config.passphrase);
        if (config.passphrase) {
          connectOptions.passphrase = config.passphrase;
        }
      } catch (err) {
        return reject(err);
      }
    } else {
      connectOptions.password = config.password || '';
    }

    conn.on('ready', () => {
      resolve(conn);
    });

    conn.on('error', (err) => {
      reject(new Error(`SSH 连接失败 (${connectOptions.host}:${connectOptions.port}): ${err.message}`));
    });

    try {
      conn.connect(connectOptions);
    } catch (err) {
      reject(new Error(`发起 SSH 连接异常: ${err.message}`));
    }
  });
}

/**
 * Execute command over SSH with log streaming
 */
export function execSshCommand(conn, command, onLog) {
  return new Promise((resolve, reject) => {
    if (onLog) onLog(`> 执行命令: ${command}\n`);

    conn.exec(command, (err, stream) => {
      if (err) return reject(err);

      let stdoutData = '';
      let stderrData = '';

      stream.on('close', (code, signal) => {
        if (code === 0) {
          resolve(stdoutData);
        } else {
          reject(new Error(`Exit code ${code}: ${stderrData || stdoutData}`));
        }
      });

      stream.on('data', (data) => {
        const text = data.toString();
        stdoutData += text;
        if (onLog) onLog(text);
      });

      stream.stderr.on('data', (data) => {
        const text = data.toString();
        stderrData += text;
        if (onLog) onLog(`[ERR] ${text}`);
      });
    });
  });
}

/**
 * Upload local file to remote target via SFTP
 */
export function uploadFileSftp(conn, localBufferOrPath, remotePath, onProgress) {
  return new Promise((resolve, reject) => {
    conn.sftp((err, sftp) => {
      if (err) return reject(err);

      const writeStream = sftp.createWriteStream(remotePath);

      writeStream.on('close', () => {
        resolve();
      });

      writeStream.on('error', (err) => {
        reject(err);
      });

      if (Buffer.isBuffer(localBufferOrPath)) {
        writeStream.end(localBufferOrPath);
      } else if (typeof localBufferOrPath === 'string' && fs.existsSync(localBufferOrPath)) {
        const readStream = fs.createReadStream(localBufferOrPath);
        readStream.pipe(writeStream);
      } else {
        reject(new Error('SFTP 上传输入无效'));
      }
    });
  });
}

/**
 * Run C3 Hardware & AGNOS OS Safety Diagnostics
 */
export async function diagnoseDevice(config, onLog) {
  const conn = await connectSsh(config);
  try {
    if (onLog) onLog('🔍 开始设备硬件与 AGNOS 分区安全检查...\n');

    // 1. Check splash partition
    const checkSplashCmd = 'ls -la /dev/disk/by-partlabel/splash';
    const splashOut = await execSshCommand(conn, checkSplashCmd, onLog);
    
    // 2. Check /usr/comma/bg.jpg or bg path
    const checkBgCmd = 'ls -la /usr/comma/bg.jpg 2>/dev/null || echo "BG_NOT_FOUND"';
    const bgOut = await execSshCommand(conn, checkBgCmd, onLog);

    if (onLog) onLog('✅ 设备诊断通过：已找到 /dev/disk/by-partlabel/splash 启动图分区\n');

    return {
      success: true,
      hasSplash: true,
      hasBg: !bgOut.includes('BG_NOT_FOUND'),
      message: '设备连通且支持并完全兼容！'
    };
  } finally {
    conn.end();
  }
}
