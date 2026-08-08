<div align="center">

# 🚀 openpilot C3 AGNOS 启动图自动修改工具

**专注于 comma 3 / 3X (C3 AGNOS) 第一屏与第二屏启动图一键自动化转码、校准、安全备份、刷入与恢复的跨平台桌面端应用**

[![Electron](https://img.shields.io/badge/Electron-31.1.0-47848F?style=for-the-badge&logo=electron)](https://www.electronjs.org/)
[![Vue 3](https://img.shields.io/badge/Vue.js-3.4-4FC08D?style=for-the-badge&logo=vuedotjs)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.3-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![Element Plus](https://img.shields.io/badge/Element%20Plus-2.7-409EFF?style=for-the-badge&logo=element)](https://element-plus.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](#-开源协议)

</div>

---

## 💬 作者寄语 & 开源宣言

> 「我喜欢写代码，乐此不疲；我喜欢做开源，以此为乐。」
> 
> —— **雨落倾城 糖炒小板栗**

---

## 📸 应用界面预览

| 🎨 主界面与智能连接向导 | ⚡ 一键刷入控制台与硬件诊断 |
| :---: | :---: |
| ![首页界面预览](png/首页.png) | ![功能与诊断预览](png/功能.png) |

---

## ✨ 核心特性

- 📱 **设备连接向导 (Guided Connection Wizard)**
  - 启动时自动开启向导指引，三步轻松完成 IP、端口 `22`、`comma` 账号及鉴权配置，支持一键硬件与分区检查。

- 🔑 **全格式 SSH / PPK 密钥无缝支持**
  - **PuTTY PPK 转换**：内置纯 JS PuTTY PPK (v2 & v3) 格式解析转换引擎，无需任何原生依赖包，直接加载 `.ppk` 文件。
  - **OpenSSH / PEM 私钥**：支持直接加载 `id_rsa`、`id_ed25519` 或 `.pem` 密钥文件，支持明文或加密短语 (Passphrase) 解密。
  - **交互体验优化**：支持系统文件选择器、手动粘贴路径以及**访达/资源管理器直接拖拽私钥文件**。

- 🎨 **启动图自动化合成引擎**
  - **第一屏 (Splash Partition)**：上传图片自动调整为 `1080 x 2160` 分辨率、24 位未压缩 RGB BMP（精确 **6,998,454 字节**），并精准注入模板 `0x4000` (16,384 字节) 偏移处，生成标准 **34,226,176 字节** (32.64 MB) 的 `splash_custom.img` 分区镜像。
  - **第二屏 (Background bg.jpg)**：自动转码为高品质 `/usr/comma/bg.jpg` 并裁剪匹配 AGNOS 界面比例。
  - **预览模式**：提供`等比留黑 (contain)`与`拉伸裁剪 (cover)`实时转换。

- 🛡️ **五重安全门禁与原厂自动备份**
  - **硬性尺寸校验**：`splash_custom.img`（必须 34,226,176 字节）与 `custom.bmp`（必须 6,998,454 字节）尺寸不匹配强行拦截刷入。
  - **原厂备份**：刷入前自动读取当前设备的 `/dev/disk/by-partlabel/splash` 分区及 `/usr/comma/bg.jpg`，导出备份至 `/data/agnos_logo_tool/backup/`。

- 📦 **一键离线恢复包 (Restore Pack)**
  - 导出 `agnos_c3_logo_restore_pack.tar.gz` 恢复压缩包，并附带云端 1 行命令远程自动复原支持。

---

## 🛠️ 技术栈架构

```mermaid
graph TD
    Renderer["Vue 3 + Element Plus + Tailwind CSS 界面"] --> |IPC API| Main["Electron 31 Main Process"]
    Main --> ImageEngine["Node.js 图像处理引擎 (Sharp + Pure Buffer)"]
    Main --> SSHEngine["Node.js SSH 引擎 (ssh2 + PPK Parser)"]
    Main --> PackEngine["恢复包打包引擎 (archiver)"]
    
    ImageEngine --> SplashImg["splash_custom.img (34226176 B)"]
    ImageEngine --> BgJpg["bg.jpg (1080x2160)"]
    
    SSHEngine --> C3Device["openpilot comma 3 / 3X (AGNOS)"]
    C3Device --> BackupDir["/data/agnos_logo_tool/backup/"]
    C3Device --> FlashScript["sudo sh /data/agnos_logo_tool/install_logo.sh"]
```

---

## 🚀 快速开始

### 依赖环境
- **Node.js**: `v20.18.0+` 或 `v22.x` (推荐 LTS)
- **Package Manager**: `npm`

### 安装与运行开发环境

```bash
# 克隆项目仓库
git clone https://github.com/your-username/c3-agnos-logo-tool.git
cd c3-agnos-logo-tool

# 安装依赖包
npm install

# 启动开发服务 (自动唤起 Electron 桌面窗口)
npm run dev
```

### 多平台打包构建

```bash
# 打包当前系统应用
npm run build

# 打包 macOS 专属应用 (.dmg / .zip)
npm run build:mac

# 打包 Windows 专属应用 (.exe NSIS 安装包 / Portable 便携包)
npm run build:win
```

---

## 🌐 线上服务器单行远程恢复命令

如果你需要将启动图恢复包部署在公网服务器，设备端命令行一键复原逻辑如下：

```bash
cd /data && rm -rf agnos_c3_logo_restore_pack agnos_c3_logo_restore_pack.tar.gz && wget --no-check-certificate -O agnos_c3_logo_restore_pack.tar.gz 'https://openpilot.yuluoqc.xyz/autosh/openpilotstartpng/one/agnos_c3_logo_restore_pack.tar.gz' && tar -xzf agnos_c3_logo_restore_pack.tar.gz && cd agnos_c3_logo_restore_pack && sudo sh install_logo.sh
```

---

## 📜 开源协议

本项目基于 [MIT License](LICENSE) 协议开源。

**Copyright © 2026 All rights reserved | 雨落倾城 糖炒小板栗**
