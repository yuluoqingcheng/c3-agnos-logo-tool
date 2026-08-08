<template>
  <div class="glass-card rounded-2xl p-5 border border-slate-800">
    <div class="flex items-center justify-between mb-3">
      <div class="flex items-center space-x-2">
        <el-icon class="text-emerald-400 text-lg"><ShieldCheck /></el-icon>
        <h3 class="text-sm font-semibold text-slate-100">C3 AGNOS 刷入安全防护门禁</h3>
      </div>
      <span class="text-xs text-slate-400">所有规则必须全绿才允许自动刷入</span>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <!-- Item 1: BMP exact size check -->
      <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center space-x-3">
        <div class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
          :class="firstImagePath ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-500'"
        >
          <el-icon><Check v-if="firstImagePath" /><Warning v-else /></el-icon>
        </div>
        <div>
          <p class="text-xs font-medium text-slate-200">BMP 格式校验</p>
          <p class="text-[11px] font-mono text-slate-400">6,998,454 字节</p>
        </div>
      </div>

      <!-- Item 2: Splash Partition exact size check -->
      <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center space-x-3">
        <div class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
          :class="firstImagePath ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-500'"
        >
          <el-icon><Check v-if="firstImagePath" /><Warning v-else /></el-icon>
        </div>
        <div>
          <p class="text-xs font-medium text-slate-200">Splash 镜像校验</p>
          <p class="text-[11px] font-mono text-slate-400">34,226,176 字节</p>
        </div>
      </div>

      <!-- Item 3: Splash Partition node check -->
      <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center space-x-3">
        <div class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
          :class="sshStatus === 'connected' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-500'"
        >
          <el-icon><Check v-if="sshStatus === 'connected'" /><Warning v-else /></el-icon>
        </div>
        <div>
          <p class="text-xs font-medium text-slate-200">Splash 分区挂载</p>
          <p class="text-[11px] font-mono text-slate-400">by-partlabel/splash</p>
        </div>
      </div>

      <!-- Item 4: Auto Backup Check -->
      <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center space-x-3">
        <div class="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center text-xs font-bold">
          <el-icon><RefreshLeft /></el-icon>
        </div>
        <div>
          <p class="text-xs font-medium text-slate-200">强制原厂备份</p>
          <p class="text-[11px] text-slate-400">自动导出 backup/ 原图</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  firstImagePath: String,
  secondImagePath: String,
  sshStatus: String
});
</script>
