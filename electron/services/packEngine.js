import archiver from 'archiver';
import fs from 'fs';
import path from 'path';

/**
 * Generates agnos_c3_logo_restore_pack.tar.gz
 */
export function generateRestorePack({ splashBuffer, bgBuffer, installScriptStr, outputPath }) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    const archive = archiver('tar', {
      gzip: true,
      gzipOptions: { level: 9 }
    });

    output.on('close', () => {
      resolve({
        path: outputPath,
        size: archive.pointer()
      });
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);

    // Add splash_custom.img
    if (splashBuffer) {
      archive.append(splashBuffer, { name: 'agnos_c3_logo_restore_pack/splash_custom.img' });
    }

    // Add bg.jpg
    if (bgBuffer) {
      archive.append(bgBuffer, { name: 'agnos_c3_logo_restore_pack/bg.jpg' });
    }

    // Add install_logo.sh
    if (installScriptStr) {
      archive.append(installScriptStr, {
        name: 'agnos_c3_logo_restore_pack/install_logo.sh',
        mode: 0o755
      });
    }

    archive.finalize();
  });
}

export const DEFAULT_INSTALL_SCRIPT = `#!/bin/sh
set -e
echo "=========================================="
echo "  C3 AGNOS Boot Logo Automatic Installer  "
echo "=========================================="

# 1. Mount read-write
sudo mount -o remount,rw / 2>/dev/null || true
sudo mount -o remount,rw /usr 2>/dev/null || true

# 2. Flash 1st screen splash
if [ -f splash_custom.img ] || [ -f /data/agnos_logo_tool/splash_custom.img ]; then
  IMG_PATH="splash_custom.img"
  [ -f /data/agnos_logo_tool/splash_custom.img ] && IMG_PATH="/data/agnos_logo_tool/splash_custom.img"
  
  SPLASH_SIZE=$(wc -c < "$IMG_PATH")
  if [ "$SPLASH_SIZE" -eq 34226176 ]; then
    echo "[1/4] Flashing 1st Screen Splash (splash_custom.img -> /dev/disk/by-partlabel/splash)..."
    sudo dd if="$IMG_PATH" of=/dev/disk/by-partlabel/splash bs=1M status=progress
  else
    echo "ERROR: Invalid splash_custom.img size: $SPLASH_SIZE (expected 34226176 bytes)"
    exit 1
  fi
fi

# 3. Replace 2nd screen bg.jpg
if [ -f bg.jpg ] || [ -f /data/agnos_logo_tool/bg.jpg ]; then
  BG_PATH="bg.jpg"
  [ -f /data/agnos_logo_tool/bg.jpg ] && BG_PATH="/data/agnos_logo_tool/bg.jpg"
  
  echo "[2/4] Replacing 2nd Screen Background ($BG_PATH -> /usr/comma/bg.jpg)..."
  sudo cp "$BG_PATH" /usr/comma/bg.jpg
  sudo chmod 0644 /usr/comma/bg.jpg
fi

# 4. Sync & Reboot
echo "[3/4] Syncing disk buffers..."
sync

echo "[4/4] Process completed successfully! Rebooting device..."
sudo systemctl reboot -i || sudo reboot
`;
