<template>
  <div class="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none overflow-y-auto overflow-x-hidden">
    <!-- Top Header -->
    <HeaderBar 
      :ssh-config="sshConfig"
      :ssh-status="sshStatus"
      @open-ssh-config="showSshModal = true"
      @open-restore-pack="showRestoreModal = true"
    />

    <!-- Main Workspace -->
    <main class="flex-1 p-6 max-w-7xl w-full mx-auto space-y-5">
      <!-- Guided Connection Banner (When not connected) -->
      <div 
        v-if="sshStatus !== 'connected'"
        class="p-4 rounded-2xl bg-gradient-to-r from-sky-950/80 via-slate-900 to-slate-900 border border-sky-500/30 flex flex-wrap items-center justify-between gap-4 shadow-lg shadow-sky-950/20"
      >
        <div class="flex items-center space-x-3">
          <div class="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center border border-sky-500/20 animate-pulse">
            <el-icon class="text-xl"><Connection /></el-icon>
          </div>
          <div>
            <h3 class="text-sm font-bold text-slate-100 flex items-center gap-2">
              第一步：连接 C3 设备向导
              <span class="text-[11px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">必读向导</span>
            </h3>
            <p class="text-xs text-slate-300 mt-0.5">请先开启设备连接向导，输入 C3 设备 IP (如 192.168.0.34) 与 PPK 密钥进行连通测试</p>
          </div>
        </div>

        <el-button 
          type="primary"
          size="default"
          @click="showSshModal = true"
          class="!bg-gradient-to-r !from-sky-500 !to-blue-600 hover:!from-sky-400 hover:!to-blue-500 !border-none !font-bold"
        >
          <el-icon class="mr-1.5"><Key /></el-icon> 开启连接向导
        </el-button>
      </div>

      <!-- 1st & 2nd Screen Image Pickers -->
      <ImageSection 
        v-model:first-image-path="firstImagePath"
        v-model:second-image-path="secondImagePath"
        @fit-mode-change="(mode) => fitMode = mode"
      />

      <!-- Safety Check & Guardrails -->
      <SafetyCheckBadge 
        :first-image-path="firstImagePath"
        :second-image-path="secondImagePath"
        :ssh-status="sshStatus"
      />

      <!-- Operational Pipeline Bar -->
      <div class="glass-card rounded-2xl p-5 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center space-x-3">
          <div class="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center border border-sky-500/20">
            <el-icon class="text-xl"><Cpu /></el-icon>
          </div>
          <div>
            <h4 class="text-sm font-bold text-slate-100">一键刷入控制台</h4>
            <p class="text-xs text-slate-400">将自动校验图片、格式化 BMP/Splash、安全备份原厂分区并刷入重启</p>
          </div>
        </div>

        <div class="flex items-center space-x-3">
          <!-- Test Connection Button -->
          <el-button 
            size="large"
            plain
            :loading="sshStatus === 'connecting'"
            @click="testConnection"
            class="!bg-slate-900 !border-slate-700 hover:!border-sky-500 !text-slate-200"
          >
            <el-icon class="mr-1.5"><Connection /></el-icon> 测试设备连接
          </el-button>

          <!-- Primary Flash Action Button -->
          <el-button 
            type="primary"
            size="large"
            :loading="flashing"
            :disabled="!canFlash"
            @click="startFlashing"
            class="!h-11 !px-6 !rounded-xl !bg-gradient-to-r !from-sky-500 !to-blue-600 hover:!from-sky-400 hover:!to-blue-500 !border-none !font-bold shadow-lg shadow-sky-500/25"
          >
            <el-icon class="mr-2 text-lg"><Flash /></el-icon> 刷入设备并自动重启
          </el-button>
        </div>
      </div>

      <!-- Realtime Terminal Console -->
      <TerminalLog 
        :logs="logs" 
        @clear="logs = ''"
      />
    </main>

    <!-- Footer Copyright -->
    <footer class="py-6 text-center border-t border-slate-900/80 mt-auto bg-slate-950/80">
      <div class="max-w-7xl mx-auto px-6 flex flex-col items-center space-y-1.5 text-xs text-slate-400">
        <div class="flex items-center space-x-2">
          <span>openpilot C3 AGNOS 启动图工具</span>
          <span>•</span>
          <span>作者：<strong class="text-sky-400">雨落倾城</strong></span>
        </div>
        <p class="text-slate-500 font-mono text-[11px]">
          Copyright © 2026 All rights reserved | 雨落倾城 糖炒小板栗
        </p>
      </div>
    </footer>

    <!-- Modals -->
    <SshConfigModal 
      v-model="showSshModal"
      :ssh-config="sshConfig"
      @update:ssh-config="(val) => Object.assign(sshConfig, val)"
      @test-ssh="onTestSshResult"
    />

    <RestorePackModal 
      v-model="showRestoreModal"
      :first-image-path="firstImagePath"
      :second-image-path="secondImagePath"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import HeaderBar from './components/HeaderBar.vue';
import ImageSection from './components/ImageSection.vue';
import SafetyCheckBadge from './components/SafetyCheckBadge.vue';
import TerminalLog from './components/TerminalLog.vue';
import SshConfigModal from './components/SshConfigModal.vue';
import RestorePackModal from './components/RestorePackModal.vue';

const firstImagePath = ref('');
const secondImagePath = ref('');
const fitMode = ref('contain');

const sshConfig = reactive({
  host: '192.168.0.34',
  port: 22,
  username: 'comma',
  authType: 'key',
  privateKeyPath: '',
  passphrase: '',
  password: 'comma'
});

const sshStatus = ref('idle'); // 'idle' | 'connecting' | 'connected' | 'error'
const flashing = ref(false);
const logs = ref('');

const showSshModal = ref(false);
const showRestoreModal = ref(false);

let unsubscribeLog = null;

onMounted(() => {
  if (window.electronAPI) {
    unsubscribeLog = window.electronAPI.onLog((text) => {
      logs.value += text;
    });
  }

  // Auto open connection wizard on first launch
  setTimeout(() => {
    if (sshStatus.value !== 'connected') {
      showSshModal.value = true;
    }
  }, 400);
});

onUnmounted(() => {
  if (unsubscribeLog) unsubscribeLog();
});

const canFlash = computed(() => {
  return (firstImagePath.value || secondImagePath.value) && !flashing.value && sshStatus.value === 'connected';
});

function onTestSshResult(result) {
  if (result.success) {
    sshStatus.value = 'connected';
    ElMessage.success('SSH 连接与设备诊断成功！按步骤选择图片即可一键刷入。');
  } else {
    sshStatus.value = 'error';
    ElMessage.error(`连接失败: ${result.message}`);
  }
}

async function testConnection() {
  sshStatus.value = 'connecting';
  if (window.electronAPI) {
    const res = await window.electronAPI.testSsh({ ...sshConfig });
    onTestSshResult(res);
  }
}

async function startFlashing() {
  if (sshStatus.value !== 'connected') {
    ElMessage.warning('请先点击“开启连接向导”或“测试设备连接”连通 C3 设备！');
    showSshModal.value = true;
    return;
  }

  if (!firstImagePath.value && !secondImagePath.value) {
    ElMessage.warning('请至少选择一张启动图！');
    return;
  }

  try {
    await ElMessageBox.confirm(
      '确定要刷入新的启动图并自动重启 C3 设备吗？系统将在刷入前自动将原厂 splash 与 bg.jpg 备份至设备 /data/agnos_logo_tool/backup/ 目录。',
      '确认刷入与重启',
      {
        confirmButtonText: '确认刷入并重启',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: '!bg-sky-500 !border-sky-500'
      }
    );

    flashing.value = true;
    if (window.electronAPI) {
      const res = await window.electronAPI.flashDevice({
        sshConfig: { ...sshConfig },
        firstImagePath: firstImagePath.value,
        secondImagePath: secondImagePath.value,
        fitMode: fitMode.value
      });

      if (res.success) {
        ElMessage.success('启动图已成功刷入，C3 设备正在自动重启！');
        sshStatus.value = 'connected';
      } else {
        ElMessage.error(`刷入失败: ${res.error}`);
        sshStatus.value = 'error';
      }
    }
  } catch (cancel) {
    // User cancelled confirm box
  } finally {
    flashing.value = false;
  }
}
</script>
