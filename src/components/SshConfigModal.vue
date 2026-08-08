<template>
  <el-dialog
    v-model="visible"
    title="C3 AGNOS 设备连接向导"
    width="560px"
    class="!bg-slate-900 !border !border-slate-800 !rounded-2xl shadow-2xl"
    :before-close="handleClose"
  >
    <!-- Hidden native file input fallback -->
    <input 
      type="file" 
      ref="nativeFileInput" 
      class="hidden" 
      @change="handleNativeFileSelect" 
    />

    <div class="space-y-5">
      <!-- Guided Steps Banner -->
      <div class="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-between text-xs">
        <div class="flex items-center space-x-2">
          <div class="w-6 h-6 rounded-full bg-sky-500 text-slate-950 font-bold flex items-center justify-center text-xs">1</div>
          <span class="font-medium text-sky-200">连入 C3 设备</span>
        </div>
        <span class="text-slate-500">➔</span>
        <div class="flex items-center space-x-2 opacity-60">
          <div class="w-6 h-6 rounded-full bg-slate-800 text-slate-400 font-bold flex items-center justify-center text-xs">2</div>
          <span class="text-slate-400">选择启动图</span>
        </div>
        <span class="text-slate-500">➔</span>
        <div class="flex items-center space-x-2 opacity-60">
          <div class="w-6 h-6 rounded-full bg-slate-800 text-slate-400 font-bold flex items-center justify-center text-xs">3</div>
          <span class="text-slate-400">自动刷入重启</span>
        </div>
      </div>

      <!-- IP & Port -->
      <div class="grid grid-cols-3 gap-3">
        <div class="col-span-2 space-y-1.5">
          <label class="text-xs font-medium text-slate-300">设备 IP 地址</label>
          <el-input 
            v-model="form.host" 
            placeholder="例如: 192.168.0.34" 
            size="large"
            class="custom-input"
          >
            <template #prefix>
              <el-icon class="text-sky-400"><Monitor /></el-icon>
            </template>
          </el-input>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-medium text-slate-300">SSH 端口</label>
          <el-input 
            v-model="form.port" 
            placeholder="22" 
            size="large"
            class="custom-input"
          />
        </div>
      </div>

      <!-- Username & Auth Type -->
      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-1.5">
          <label class="text-xs font-medium text-slate-300">SSH 用户名</label>
          <el-input 
            v-model="form.username" 
            placeholder="comma" 
            size="large"
            class="custom-input"
          >
            <template #prefix>
              <el-icon class="text-sky-400"><User /></el-icon>
            </template>
          </el-input>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-medium text-slate-300">认证方式</label>
          <el-select 
            v-model="form.authType" 
            size="large" 
            class="w-full custom-select"
          >
            <el-option label="PPK / 私钥文件" value="key" />
            <el-option label="口令密码" value="password" />
          </el-select>
        </div>
      </div>

      <!-- Key File Auth Fields -->
      <div v-if="form.authType === 'key'" class="space-y-3 p-4 rounded-xl bg-slate-950/60 border border-slate-800">
        <div class="space-y-1.5">
          <label class="text-xs font-medium text-slate-300 flex items-center justify-between">
            <span>选择私钥文件 (.ppk / .pem / id_rsa)</span>
            <span class="text-[11px] text-sky-400">支持 PuTTY PPK 与 OpenSSH</span>
          </label>
          
          <div class="flex items-center space-x-2">
            <el-input 
              v-model="form.privateKeyPath" 
              placeholder="点击浏览选择或拖拽/粘贴密钥绝对路径"
              size="default"
              class="custom-input flex-1 font-mono text-xs"
              @drop.prevent="handleFileDrop"
              @dragover.prevent
            >
              <template #prefix>
                <el-icon class="text-sky-400"><Key /></el-icon>
              </template>
            </el-input>

            <el-button 
              type="primary" 
              size="default" 
              @click="browseKeyFile"
              class="!bg-sky-600 hover:!bg-sky-500"
            >
              浏览...
            </el-button>
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-medium text-slate-300">密钥密码 (Passphrase, 若未加密可留空)</label>
          <el-input 
            v-model="form.passphrase" 
            type="password" 
            show-password
            placeholder="如果 PPK/私钥设置了加密密码请在此填写"
            size="default"
            class="custom-input"
          />
        </div>
      </div>

      <!-- Password Auth Field -->
      <div v-else class="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
        <label class="text-xs font-medium text-slate-300">设备登录密码</label>
        <el-input 
          v-model="form.password" 
          type="password" 
          show-password
          placeholder="默认为 comma 或留空" 
          size="large"
          class="custom-input"
        >
          <template #prefix>
            <el-icon class="text-sky-400"><Lock /></el-icon>
          </template>
        </el-input>
      </div>

      <!-- Test Status Result -->
      <div v-if="testResult" class="p-3.5 rounded-xl text-xs transition-all duration-200" :class="testResult.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'">
        <div class="flex items-center space-x-2 font-medium">
          <el-icon class="text-base"><Check v-if="testResult.success" /><Close v-else /></el-icon>
          <div>
            <p class="font-bold">{{ testResult.success ? '连接成功！设备已连通' : '连接失败' }}</p>
            <p class="opacity-90 font-mono mt-0.5">{{ testResult.message }}</p>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between pt-2">
        <el-button 
          type="primary" 
          :loading="testing"
          @click="runTestConnection"
          class="!bg-gradient-to-r !from-sky-500 !to-blue-600 hover:!from-sky-400 hover:!to-blue-500 !border-none !font-bold"
        >
          <el-icon class="mr-1.5"><Connection /></el-icon> 测试并连入 C3 设备
        </el-button>

        <div class="space-x-2">
          <el-button @click="handleClose" class="!bg-slate-800 !border-slate-700 !text-slate-300">取消</el-button>
          <el-button 
            type="success" 
            :disabled="!testResult?.success"
            @click="saveAndClose" 
            class="!bg-emerald-600 hover:!bg-emerald-500 !font-semibold"
          >
            保存并进入主界面
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, watch } from 'vue';

const props = defineProps({
  modelValue: Boolean,
  sshConfig: Object
});

const emit = defineEmits(['update:modelValue', 'update:sshConfig', 'testSsh']);

const visible = ref(props.modelValue);
const testing = ref(false);
const testResult = ref(null);
const nativeFileInput = ref(null);

const form = reactive({
  host: props.sshConfig.host || '192.168.0.34',
  port: props.sshConfig.port || 22,
  username: props.sshConfig.username || 'comma',
  authType: props.sshConfig.authType || 'key',
  privateKeyPath: props.sshConfig.privateKeyPath || '',
  passphrase: props.sshConfig.passphrase || '',
  password: props.sshConfig.password || 'comma'
});

watch(() => props.modelValue, (val) => {
  visible.value = val;
});

watch(() => props.sshConfig, (newConfig) => {
  if (newConfig) {
    Object.assign(form, newConfig);
  }
}, { deep: true });

async function browseKeyFile() {
  if (window.electronAPI && typeof window.electronAPI.selectFile === 'function') {
    try {
      const filePath = await window.electronAPI.selectFile({
        filters: [
          { name: '所有文件与私钥文件 (*)', extensions: ['*'] },
          { name: 'PuTTY 私钥文件 (*.ppk)', extensions: ['ppk'] },
          { name: 'PEM / OpenSSH 私钥 (*.pem, key)', extensions: ['pem', 'key', 'rsa', 'ed25519'] }
        ]
      });
      if (filePath) {
        form.privateKeyPath = filePath;
        return;
      }
    } catch (e) {
      console.error('Electron selectFile 错误:', e);
    }
  }

  // Fallback to native HTML file input
  if (nativeFileInput.value) {
    nativeFileInput.value.click();
  }
}

function handleNativeFileSelect(event) {
  const file = event.target.files?.[0];
  if (file) {
    form.privateKeyPath = file.path || file.name;
  }
}

function handleFileDrop(event) {
  const file = event.dataTransfer?.files?.[0];
  if (file && file.path) {
    form.privateKeyPath = file.path;
  }
}

async function runTestConnection() {
  testing.value = true;
  testResult.value = null;
  
  try {
    if (window.electronAPI && typeof window.electronAPI.testSsh === 'function') {
      const res = await window.electronAPI.testSsh({ ...form });
      testResult.value = res;
      emit('testSsh', res);
      if (res.success) {
        emit('update:sshConfig', { ...form });
      }
    } else {
      testResult.value = { success: false, message: '未找到桌面端 API，请在 Electron 桌面工具中运行。' };
    }
  } catch (err) {
    testResult.value = { success: false, message: `测试发生异常: ${err.message}` };
  } finally {
    testing.value = false;
  }
}

function saveAndClose() {
  emit('update:sshConfig', { ...form });
  handleClose();
}

function handleClose() {
  visible.value = false;
  emit('update:modelValue', false);
}
</script>
