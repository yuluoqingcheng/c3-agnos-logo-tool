<template>
  <div class="glass-card rounded-2xl p-4 flex flex-col border border-slate-800">
    <div class="flex items-center justify-between mb-3 px-1">
      <div class="flex items-center space-x-2">
        <div class="flex space-x-1.5 mr-2">
          <div class="w-3 h-3 rounded-full bg-rose-500/80"></div>
          <div class="w-3 h-3 rounded-full bg-amber-500/80"></div>
          <div class="w-3 h-3 rounded-full bg-emerald-500/80"></div>
        </div>
        <span class="text-xs font-mono font-medium text-slate-300">终端输出控制台 (Live SSH / Flashing Logs)</span>
      </div>

      <div class="flex items-center space-x-2">
        <el-button 
          size="small" 
          link 
          class="!text-slate-400 hover:!text-slate-200" 
          @click="copyLogs"
        >
          复制日志
        </el-button>
        <el-button 
          size="small" 
          link 
          class="!text-slate-400 hover:!text-slate-200" 
          @click="$emit('clear')"
        >
          清空
        </el-button>
      </div>
    </div>

    <!-- Terminal Content Box -->
    <div 
      ref="logContainer"
      class="h-44 overflow-y-auto bg-slate-950/90 rounded-xl p-3 font-mono text-[12px] leading-relaxed text-slate-300 border border-slate-900 shadow-inner select-text"
    >
      <div v-if="!logs" class="text-slate-600 italic select-none">
        > 等待测试连接或下发刷入指令...
      </div>
      <pre v-else class="whitespace-pre-wrap break-all">{{ logs }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue';
import { ElMessage } from 'element-plus';

const props = defineProps({
  logs: String
});

defineEmits(['clear']);

const logContainer = ref(null);

watch(() => props.logs, () => {
  nextTick(() => {
    if (logContainer.value) {
      logContainer.value.scrollTop = logContainer.value.scrollHeight;
    }
  });
});

function copyLogs() {
  if (props.logs) {
    navigator.clipboard.writeText(props.logs);
    ElMessage.success('已复制终端控制台日志');
  }
}
</script>
