<template>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
    <!-- First Screen Card (Splash) -->
    <div class="glass-card rounded-2xl p-5 flex flex-col relative overflow-hidden group">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center space-x-2">
          <div class="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold text-xs border border-sky-500/20">
            1
          </div>
          <div>
            <h3 class="text-sm font-semibold text-slate-100">第一屏启动图 (Splash Partition)</h3>
            <p class="text-xs text-slate-400">最早显示的逗号 Logo 界面 (1080x2160 BMP)</p>
          </div>
        </div>
        <el-tag size="small" type="info" class="!bg-slate-800 !border-slate-700 !text-slate-300 font-mono">
          0x4000 偏移 / 34.22MB
        </el-tag>
      </div>

      <!-- Device Display Frame Preview (Fixed compact height h-[220px]) -->
      <div 
        @click="selectFirstImage"
        @drop.prevent="handleFirstDrop"
        @dragover.prevent
        class="relative h-[220px] w-full rounded-xl border-2 border-dashed border-slate-700/80 bg-slate-900/60 hover:border-sky-500/50 hover:bg-slate-900/90 transition-all duration-300 flex flex-col items-center justify-center cursor-pointer group/preview overflow-hidden"
      >
        <template v-if="firstPreview">
          <img 
            :src="firstPreview" 
            class="w-full h-full object-contain bg-black"
            alt="第一屏效果预览"
          />
          <div class="absolute inset-0 bg-slate-950/70 opacity-0 group-hover/preview:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center p-4 text-center">
            <el-icon class="text-3xl text-sky-400 mb-2"><Picture /></el-icon>
            <span class="text-xs text-slate-200 font-medium mb-1">点击或拖拽更换第一屏图片</span>
            <span class="text-[11px] text-slate-400 truncate max-w-full font-mono">{{ firstImagePath }}</span>
          </div>
        </template>

        <template v-else>
          <div class="flex flex-col items-center justify-center p-4 text-center space-y-2">
            <div class="w-10 h-10 rounded-full bg-sky-500/10 text-sky-400 flex items-center justify-center border border-sky-500/20 group-hover/preview:scale-110 transition-transform">
              <el-icon class="text-xl"><UploadFilled /></el-icon>
            </div>
            <div>
              <p class="text-xs font-medium text-slate-200">点击或拖拽上传第一屏图片</p>
              <p class="text-[11px] text-slate-400 mt-0.5">支持 PNG, JPG, WEBP, BMP</p>
            </div>
            <div class="px-2.5 py-0.5 rounded-md bg-slate-800/80 text-[10px] text-slate-400 font-mono border border-slate-700">
              自动转 1080x2160 24位 BMP (6,998,454 B)
            </div>
          </div>
        </template>
      </div>

      <!-- Footer Info & Controls -->
      <div class="mt-3 flex items-center justify-between pt-2 border-t border-slate-800/80">
        <div class="flex items-center space-x-2">
          <span class="text-xs text-slate-400">填充模式:</span>
          <el-radio-group v-model="fitMode" size="small" @change="(val) => emit('fitModeChange', val)" class="!bg-slate-800/50 p-0.5 rounded-lg border border-slate-700">
            <el-radio-button label="contain">等比留黑</el-radio-button>
            <el-radio-button label="cover">拉伸裁剪</el-radio-button>
          </el-radio-group>
        </div>

        <el-button 
          v-if="firstImagePath"
          type="danger" 
          link 
          size="small" 
          @click.stop="clearFirstImage"
        >
          清除图片
        </el-button>
      </div>
    </div>

    <!-- Second Screen Card (Background) -->
    <div class="glass-card rounded-2xl p-5 flex flex-col relative overflow-hidden group">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center space-x-2">
          <div class="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold text-xs border border-purple-500/20">
            2
          </div>
          <div>
            <h3 class="text-sm font-semibold text-slate-100">第二屏背景图 (bg.jpg)</h3>
            <p class="text-xs text-slate-400">AGNOS 动画后面显示的背景图片 (/usr/comma/bg.jpg)</p>
          </div>
        </div>
        <el-tag size="small" type="purple" class="!bg-purple-950/40 !border-purple-800/40 !text-purple-300 font-mono">
          JPEG 格式
        </el-tag>
      </div>

      <!-- Device Display Frame Preview (Fixed compact height h-[220px]) -->
      <div 
        @click="selectSecondImage"
        @drop.prevent="handleSecondDrop"
        @dragover.prevent
        class="relative h-[220px] w-full rounded-xl border-2 border-dashed border-slate-700/80 bg-slate-900/60 hover:border-purple-500/50 hover:bg-slate-900/90 transition-all duration-300 flex flex-col items-center justify-center cursor-pointer group/preview overflow-hidden"
      >
        <template v-if="secondPreview">
          <img 
            :src="secondPreview" 
            class="w-full h-full object-cover bg-black"
            alt="第二屏效果预览"
          />
          <div class="absolute inset-0 bg-slate-950/70 opacity-0 group-hover/preview:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center p-4 text-center">
            <el-icon class="text-3xl text-purple-400 mb-2"><Picture /></el-icon>
            <span class="text-xs text-slate-200 font-medium mb-1">点击或拖拽更换第二屏图片</span>
            <span class="text-[11px] text-slate-400 truncate max-w-full font-mono">{{ secondImagePath }}</span>
          </div>
        </template>

        <template v-else>
          <div class="flex flex-col items-center justify-center p-4 text-center space-y-2">
            <div class="w-10 h-10 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20 group-hover/preview:scale-110 transition-transform">
              <el-icon class="text-xl"><PictureFilled /></el-icon>
            </div>
            <div>
              <p class="text-xs font-medium text-slate-200">点击或拖拽上传第二屏图片</p>
              <p class="text-[11px] text-slate-400 mt-0.5">支持 PNG, JPG, WEBP, BMP</p>
            </div>
            <div class="px-2.5 py-0.5 rounded-md bg-slate-800/80 text-[10px] text-slate-400 font-mono border border-slate-700">
              自动优化为 /usr/comma/bg.jpg
            </div>
          </div>
        </template>
      </div>

      <!-- Footer Info & Controls -->
      <div class="mt-3 flex items-center justify-between pt-2 border-t border-slate-800/80">
        <span class="text-xs text-slate-400">将保存为 1080x2160 bg.jpg</span>

        <el-button 
          v-if="secondImagePath"
          type="danger" 
          link 
          size="small" 
          @click.stop="clearSecondImage"
        >
          清除图片
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  firstImagePath: String,
  secondImagePath: String
});

const emit = defineEmits(['update:firstImagePath', 'update:secondImagePath', 'fitModeChange']);

const fitMode = ref('contain');
const firstPreview = ref('');
const secondPreview = ref('');

watch(() => props.firstImagePath, async (newPath) => {
  if (newPath && window.electronAPI && typeof window.electronAPI.readDataUrl === 'function') {
    firstPreview.value = await window.electronAPI.readDataUrl(newPath);
  } else {
    firstPreview.value = '';
  }
}, { immediate: true });

watch(() => props.secondImagePath, async (newPath) => {
  if (newPath && window.electronAPI && typeof window.electronAPI.readDataUrl === 'function') {
    secondPreview.value = await window.electronAPI.readDataUrl(newPath);
  } else {
    secondPreview.value = '';
  }
}, { immediate: true });

async function selectFirstImage() {
  if (window.electronAPI && typeof window.electronAPI.selectFile === 'function') {
    const filePath = await window.electronAPI.selectFile({
      filters: [{ name: '图片文件 (*.png, *.jpg, *.webp, *.bmp)', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }]
    });
    if (filePath) {
      emit('update:firstImagePath', filePath);
    }
  }
}

async function selectSecondImage() {
  if (window.electronAPI && typeof window.electronAPI.selectFile === 'function') {
    const filePath = await window.electronAPI.selectFile({
      filters: [{ name: '图片文件 (*.png, *.jpg, *.webp, *.bmp)', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }]
    });
    if (filePath) {
      emit('update:secondImagePath', filePath);
    }
  }
}

function handleFirstDrop(event) {
  const file = event.dataTransfer?.files?.[0];
  if (file && file.path) {
    emit('update:firstImagePath', file.path);
  }
}

function handleSecondDrop(event) {
  const file = event.dataTransfer?.files?.[0];
  if (file && file.path) {
    emit('update:secondImagePath', file.path);
  }
}

function clearFirstImage() {
  emit('update:firstImagePath', '');
}

function clearSecondImage() {
  emit('update:secondImagePath', '');
}
</script>
