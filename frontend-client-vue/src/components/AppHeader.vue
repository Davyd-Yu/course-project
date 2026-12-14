<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { THEMES, type ThemeId, useThemeStore } from '@/stores/theme';

const auth = useAuthStore();
const themeStore = useThemeStore();
const router = useRouter();

function handleLogout() {
  auth.logout();
  router.push('/');
}

function handleThemeChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  themeStore.applyTheme(target.value as ThemeId);
}
</script>

<template>
  <header class="header">
    <div class="container header-inner">
      <RouterLink to="/" class="brand">
        <span class="brand-icon">📚</span>
        <div>
          <div class="brand-title">Абонемент бібліотеки</div>
          <div class="brand-sub">Портал читача</div>
        </div>
      </RouterLink>

      <nav class="nav">
        <select
          class="theme-select"
          aria-label="Стиль оформлення"
          :value="themeStore.current"
          @change="handleThemeChange"
        >
          <option v-for="t in THEMES" :key="t.id" :value="t.id">
            {{ t.label }}
          </option>
        </select>

        <RouterLink to="/" class="nav-link" active-class="nav-link-active">
          Каталог книг
        </RouterLink>

        <template v-if="auth.isAuthenticated && auth.reader">
          <RouterLink to="/cabinet" class="nav-link" active-class="nav-link-active">
            Мій кабінет
          </RouterLink>
          <span class="user-pill">
            {{ auth.reader.fullName.split(' ')[0] }} · {{ auth.reader.category.name }}
          </span>
          <button type="button" class="btn btn-outline btn-sm" @click="handleLogout">
            Вийти
          </button>
        </template>

        <template v-else>
          <RouterLink to="/login" class="btn btn-primary btn-sm">
            Вхід у кабінет
          </RouterLink>
        </template>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 20;
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 70px;
  flex-wrap: wrap;
  padding-top: 8px;
  padding-bottom: 8px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-icon {
  font-size: 26px;
  line-height: 1;
}

.brand-title {
  font-weight: 700;
  font-size: 16px;
  color: var(--text);
}

.brand-sub {
  font-size: 12px;
  color: var(--text-muted);
}

.nav {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.nav-link {
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-muted);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-link:hover {
  background: var(--surface-alt);
  color: var(--text);
}

.nav-link-active {
  background: var(--primary-soft);
  color: var(--primary);
}

.user-pill {
  font-size: 12px;
  font-weight: 600;
  background: var(--surface-alt);
  color: var(--text);
  padding: 6px 12px;
  border-radius: 999px;
}

.btn-sm {
  padding: 7px 14px;
  font-size: 13px;
}
</style>
