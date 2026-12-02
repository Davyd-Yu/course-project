import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api, getStoredToken, setStoredToken } from '@/api/client';
import type { Reader } from '@/api/types';

export const useAuthStore = defineStore('auth', () => {
  const reader = ref<Reader | null>(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isAuthenticated = computed(() => Boolean(reader.value));

  async function init() {
    if (initialized.value) return;
    const token = getStoredToken();
    if (!token) {
      initialized.value = true;
      return;
    }

    loading.value = true;
    try {
      const me = await api.authMe();
      if (me.role === 'READER' && me.reader) {
        reader.value = me.reader;
      } else {
        setStoredToken(null);
      }
    } catch {
      setStoredToken(null);
      reader.value = null;
    } finally {
      loading.value = false;
      initialized.value = true;
    }
  }

  async function loginByPhone(phone: string, pin: string) {
    const res = await api.readerLogin(phone, pin);
    setStoredToken(res.token);
    reader.value = res.reader;
    initialized.value = true;
  }

  function logout() {
    setStoredToken(null);
    reader.value = null;
  }

  return {
    reader,
    initialized,
    loading,
    isAuthenticated,
    init,
    loginByPhone,
    logout,
  };
});
