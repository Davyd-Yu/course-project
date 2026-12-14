<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
import { useThemeStore } from '@/stores/theme';

const themeStore = useThemeStore();
themeStore.init();
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <main class="container main-content">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-content {
  flex: 1;
  padding-top: 28px;
  padding-bottom: 48px;
}
</style>
