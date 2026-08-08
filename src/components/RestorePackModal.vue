<template>
  <el-dialog
    v-model="visible"
    title="生成与导出 AGNOS C3 启动图恢复包"
    width="580px"
    class="!bg-slate-900 !border !border-slate-800 !rounded-2xl shadow-2xl"
    :before-close="handleClose"
  >
    <div class="space-y-4">
      <p class="text-xs text-slate-300 leading-relaxed">
        恢复包将当前选择的第一屏/第二屏及自动刷入脚本打包为 <code class="font-mono text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded">agnos_c3_logo_restore_pack.tar.gz</code>。你可以保存至电脑本地，或上传至服务器用于快速恢复。
      </p>

      <!-- 1-line Restore Command Preview Box -->
      <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-slate-200">服务器一条命令远程恢复脚本：</span>
          <el-button 
            type="primary" 
            link 
            size="small"
            @click="copyCommand"
          >
            复制恢复命令
          </el-button>
        </div>
        
        <div class="p-2.5 rounded-lg bg-black font-mono text-[11px] text-sky-400 break-all select-all border border-slate-900 leading-normal">
          {{ restoreCommand }}
        </div>
      </div>

      <!-- Export Result Badge -->
      <div v-if="exportResult" class="p-3 rounded-lg text-xs" :class="exportResult.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'">
        <div class="flex items-center space-x-2 font-medium">
          <el-icon><Check v-if="exportResult.success" /><Close v-else /></el-icon>
          <span v-if="exportResult.success">恢复包导出成功！导出位置: {{ exportResult.path }}</span>
          <span v-else>导出失败: {{ exportResult.error }}</span>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-end space-x-2 pt-2">
        <el-button @click="handleClose" class="!bg-slate-800 !border-slate-700 !text-slate-300">关闭</el-button>
        <el-button 
          type="warning" 
          :loading="exporting"
          @click="startExport" 
          class="!bg-amber-500 hover:!bg-amber-400 !text-slate-950 font-semibold"
        >
          <el-icon class="mr-1"><FolderAdd /></el-icon> 导出到电脑...
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

const props = defineProps({
  modelValue: Boolean,
  firstImagePath: String,
  secondImagePath: String
});

const emit = defineEmits(['update:modelValue']);

const visible = ref(props.modelValue);
const exporting = ref(false);
const exportResult = ref(null);

const restoreCommand = "cd /data && rm -rf agnos_c3_logo_restore_pack agnos_c3_logo_restore_pack.tar.gz && wget --no-check-certificate -O agnos_c3_logo_restore_pack.tar.gz 'https://openpilot.yuluoqc.xyz/autosh/openpilotstartpng/one/agnos_c3_logo_restore_pack.tar.gz' && tar -xzf agnos_c3_logo_restore_pack.tar.gz && cd agnos_c3_logo_restore_pack && sudo sh install_logo.sh";

watch(() => props.modelValue, (val) => {
  visible.value = val;
});

async function startExport() {
  if (!props.firstImagePath && !props.secondImagePath) {
    ElMessage.warning('请先在主界面选择第一屏或第二屏图片');
    return;
  }

  if (window.electronAPI) {
    const savePath = await window.electronAPI.saveFile({
      defaultPath: 'agnos_c3_logo_restore_pack.tar.gz',
      filters: [{ name: 'Archive', extensions: ['tar.gz'] }]
    });

    if (savePath) {
      exporting.value = true;
      exportResult.value = null;
      const res = await window.electronAPI.exportRestorePack({
        firstImagePath: props.firstImagePath,
        secondImagePath: props.secondImagePath,
        outputPath: savePath
      });
      exportResult.value = res;
      exporting.value = false;
    }
  }
}

function copyCommand() {
  navigator.clipboard.writeText(restoreCommand);
  ElMessage.success('恢复命令已复制到剪贴板');
}

function handleClose() {
  visible.value = false;
  emit('update:modelValue', false);
}
</script>
