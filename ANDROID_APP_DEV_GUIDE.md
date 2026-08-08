# openpilot C3 AGNOS 启动图修改器 - 安卓 APP 开发技术指南

本文档记录了桌面端工具的底层图像拼接、字节校验、分区偏移合成与 SSH/SFTP 自动化刷入全流程规范，方便安卓开发人员直接复照开发 Android App。

---

## 📐 1. 核心硬件与显示规范

- **目标设备**: openpilot comma 3 / 3X (Qualcomm Snapdragon 845 / AGNOS OS)
- **屏幕分辨率**: **1080 (宽) × 2160 (高)**
- **设备连网方式**: 手机连 C3 热点（默认 IP `192.168.43.1`）或 C3 连手机热点/局域网 Wi-Fi（如 `192.168.0.x`）
- **SSH 配置**: 默认端口 `22`，默认用户名 `comma`，默认密码 `comma` 或加载 `.ppk` / `.pem` / `id_rsa` 私钥文件。

---

## 🎨 2. 图像转码与 Partition 偏移合成算法

### 2.1 第一屏 BMP 算法（硬性标准）
必须将相册选择的任意图片裁剪/缩放到 `1080x2160`，并转码为 **24位未压缩 RGB BMP**：

- **分辨率**: `1080 x 2160`
- **Header 大小**: `54 字节` (14 B BITMAPFILEHEADER + 40 B BITMAPINFOHEADER)
- **RGB 像素字节阵列**: `1080 * 2160 * 3 = 6,998,400 字节`
- **像素字节排列顺序**: 从底向上 (Bottom-Up) 的 **BGR** 存储方式（无行对齐 Padding，因 1080 * 3 = 3240 已是 4 的倍数）。
- **校验判定**: 生成的 BMP 字节大小 **必须精确等于 6,998,454 字节** (6.67 MB)。

#### 54 字节 Header 结构 (Little-Endian 字节序):
```text
Offset 0x00 (2 B):  0x42, 0x4D ("BM")
Offset 0x02 (4 B):  6998454 (bfSize)
Offset 0x0A (4 B):  54 (bfOffBits)
Offset 0x0E (4 B):  40 (biSize)
Offset 0x12 (4 B):  1080 (biWidth)
Offset 0x16 (4 B):  2160 (biHeight, 正数表示 Bottom-Up)
Offset 0x1A (2 B):  1 (biPlanes)
Offset 0x1C (2 B):  24 (biBitCount)
Offset 0x1E (4 B):  0 (biCompression BI_RGB)
Offset 0x22 (4 B):  6998400 (biSizeImage)
```

---

### 2.2 `splash_custom.img` 分区镜像合成算法
将上面生成的 6,998,454 字节 BMP 拷贝嵌入标准分区基础 Buffer 模板中：

- **镜像总字节数**: **34,226,176 字节** (32.64 MB)
- **Header Magic**: ASCII `"SPLASH!!"` 写入前 8 字节 (0x00 - 0x07)
- **Header 维度字段**:
  - Width: `1080` (写入 0x08 - 0x0B)
  - Height: `2160` (写入 0x0C - 0x0F)
  - Offset: `16384` (即 `0x4000`，写入 0x10 - 0x13)
  - ImageSize: `6998454` (写入 0x14 - 0x17)
- **BMP 插入起始偏移量**: **`0x4000` (16,384 字节)**
- **数据拷贝**: 将 6,998,454 字节 BMP 直接从 `0x4000` 偏移起覆写。其余区域置为 0x00 字节填充。
- **校验判定**: 最终输出 `splash_custom.img` 文件大小 **必须精确等于 34,226,176 字节**！

---

### 2.3 第二屏 bg.jpg 处理
- 将用户选择的图片处理调整为 `1080x2160` 高品质 **JPEG** 格式，保存为 `bg.jpg`。

---

## ⚡ 3. 远程 SSH 交互与刷入流程

安卓端建立 SSH 连接后，自动执行以下阶段：

### 阶段 1：硬件诊断
执行命令检查设备节点：
```bash
ls -la /dev/disk/by-partlabel/splash
```
若返回包含 `splash` 分区节点则诊断通过。

---

### 阶段 2：强制原厂备份
在下发新启动图前，先在设备端备份原厂文件：
```bash
mkdir -p /data/agnos_logo_tool/backup
sudo dd if=/dev/disk/by-partlabel/splash of=/data/agnos_logo_tool/backup/splash_backup.img bs=1M
sudo cp /usr/comma/bg.jpg /data/agnos_logo_tool/backup/bg_backup.jpg 2>/dev/null || true
```

---

### 阶段 3：SFTP 文件下发
通过 SFTP 将安卓端生成的 3 个文件上传至设备的 `/data/agnos_logo_tool/` 目录：
1. `/data/agnos_logo_tool/splash_custom.img` (34,226,176 字节)
2. `/data/agnos_logo_tool/bg.jpg`
3. `/data/agnos_logo_tool/install_logo.sh`

---

### 阶段 4：远程执行安装与自动重启脚本 (`install_logo.sh`)

```bash
#!/bin/sh
set -e
echo "=== C3 AGNOS Boot Logo 安装中 ==="

# 挂载只读分区写权限
sudo mount -o remount,rw / 2>/dev/null || true
sudo mount -o remount,rw /usr 2>/dev/null || true

# 1. 写入第一屏 Splash
if [ -f /data/agnos_logo_tool/splash_custom.img ]; then
  SPLASH_SIZE=$(wc -c < /data/agnos_logo_tool/splash_custom.img)
  if [ "$SPLASH_SIZE" -eq 34226176 ]; then
    echo "正在写入 splash 分区..."
    sudo dd if=/data/agnos_logo_tool/splash_custom.img of=/dev/disk/by-partlabel/splash bs=1M status=progress
  else
    echo "错误: splash_custom.img 尺寸不符合 34226176 字节"
    exit 1
  fi
fi

# 2. 替换第二屏 bg.jpg
if [ -f /data/agnos_logo_tool/bg.jpg ]; then
  echo "正在替换 /usr/comma/bg.jpg..."
  sudo cp /data/agnos_logo_tool/bg.jpg /usr/comma/bg.jpg
  sudo chmod 0644 /usr/comma/bg.jpg
fi

# 3. 刷新系统磁盘缓存并重启
sync
echo "完成！正在重启 C3..."
sudo systemctl reboot -i || sudo reboot
```

下发执行指令：
```bash
sudo chmod +x /data/agnos_logo_tool/install_logo.sh && sudo sh /data/agnos_logo_tool/install_logo.sh
```

---

## 📲 4. 安卓 APP 开发推荐方案与常用开源库

### 推荐库选型：
1. **SSH 与 SFTP 通信**:
   - `JSch` (`com.jcraft:jsch:0.1.55`) 或 `SSHJ` (`com.hierynomus:sshj:0.35.0`)
   - 支持 `.ppk` (PuTTY) 密钥解析与 Standard RSA/OpenSSH 密钥认证。
2. **图像 Processing (Bitmap)**:
   - 使用 Android 原生 `Bitmap.createScaledBitmap()` 调整为 `1080x2160`。
   - 读取像素数组 `getPixels()` 转换为 BGR 底向上字节数组。
3. **压缩包生成 (可选恢复包导出功能)**:
   - Java `Apache Commons Compress` 或 `TarArchiveOutputStream` + `GzipCompressorOutputStream`。

---

## 🛡️ 5. 安全门禁（硬拦截规则）

在 APP 中提交刷入前，必须保证：
1. `custom.bmp` 尺寸为 **6,998,454 字节**。
2. `splash_custom.img` 尺寸为 **34,226,176 字节**。
3. 设备 SSH 已成功响应且 `/dev/disk/by-partlabel/splash` 分区节点存在。
4. 刷入前自动先进行原厂备份。

---
**作者：雨落倾城 糖炒小板栗**
