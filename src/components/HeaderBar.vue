<template>
  <header class="glass-panel px-6 py-4 flex items-center justify-between border-b border-slate-800/80 sticky top-0 z-30">
    <div class="flex items-center space-x-4">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
        <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
        </svg>
      </div>
      <div>
        <h1 class="text-lg font-bold text-slate-100 flex items-center gap-2">
          C3 AGNOS 启动图自动修改工具
          <span class="text-xs px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 font-mono">v1.0</span>
        </h1>
        <div class="flex items-center space-x-2 text-xs text-slate-400">
          <span>comma 3 / 3X 智能刷入引擎</span>
          <span>•</span>
          <span class="text-slate-300">作者: <strong class="text-sky-400 font-medium">雨落倾城</strong></span>
        </div>
      </div>
    </div>

    <!-- Right Controls & Status -->
    <div class="flex items-center space-x-3">
      <!-- Device Connection Status Badge -->
      <div 
        @click="$emit('openSshConfig')"
        class="flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-all duration-200"
        :class="statusBadgeClass"
      >
        <span class="w-2 h-2 rounded-full animate-pulse" :class="statusDotClass"></span>
        <span>{{ statusText }}</span>
        <span class="font-mono text-[11px] opacity-75">({{ sshConfig.host }})</span>
      </div>

      <el-button 
        type="primary" 
        plain 
        size="default"
        class="!bg-slate-800/60 !border-slate-700 hover:!border-sky-500"
        @click="$emit('openSshConfig')"
      >
        <el-icon class="mr-1"><Setting /></el-icon> 连接向导
      </el-button>

      <el-button 
        type="warning" 
        plain
        size="default"
        class="!bg-amber-500/10 !border-amber-500/30 !text-amber-400 hover:!bg-amber-500/20"
        @click="$emit('openRestorePack')"
      >
        <el-icon class="mr-1"><Box /></el-icon> 离线恢复包
      </el-button>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  sshConfig: Object,
  sshStatus: String // 'idle' | 'connecting' | 'connected' | 'error'
});

defineEmits(['openSshConfig', 'openRestorePack']);

const statusBadgeClass = computed(() => {
  switch (props.sshStatus) {
    case 'connected':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20';
    case 'connecting':
      return 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20';
    case 'error':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20';
    default:
      return 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-800';
  }
});

const statusDotClass = computed(() => {
  switch (props.sshStatus) {
    case 'connected': return 'bg-emerald-400';
    case 'connecting': return 'bg-amber-400';
    case 'error': return 'bg-rose-400';
    default: return 'bg-slate-500';
  }
});

const statusText = computed(() => {
  switch (props.sshStatus) {
    case 'connected': return '设备连通';
    case 'connecting': return '连接中...';
    case 'error': return '连接异常';
    default: return '点击开启连接向导';
  }
});
</script>
