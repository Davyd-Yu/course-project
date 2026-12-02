<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const phone = ref('');
const pin = ref('');
const error = ref<string | null>(null);
const submitting = ref(false);

function fillDemo(demoPhone: string) {
  phone.value = demoPhone;
  pin.value = '1234';
}

async function handleSubmit() {
  error.value = null;
  submitting.value = true;
  try {
    await auth.loginByPhone(phone.value, pin.value);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/cabinet';
    await router.replace(redirect);
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Не вдалося увійти в кабінет';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <div class="card login-card">
      <h1>Вхід у кабінет читача</h1>
      <p class="subtitle">
        Введіть номер телефону та персональний PIN-код, вказані при реєстрації в картотеці бібліотеки
      </p>

      <div v-if="error" class="alert-error" style="margin-bottom: 14px">{{ error }}</div>

      <form class="form" @submit.prevent="handleSubmit">
        <label for="phone-input">Номер телефону</label>
        <input
          id="phone-input"
          v-model="phone"
          type="text"
          required
          placeholder="+380501112233"
          class="input"
        />
        <label for="pin-input">PIN-код</label>
        <input
          id="pin-input"
          v-model="pin"
          type="password"
          required
          minlength="4"
          placeholder="••••"
          class="input"
        />
        <button type="submit" class="btn btn-primary" :disabled="submitting">
          {{ submitting ? 'Перевірка...' : 'Увійти' }}
        </button>
      </form>

      <div class="demo-box">
        <span>Демо-читачі для перевірки (PIN: <strong>1234</strong>):</span>
        <div class="demo-buttons">
          <button type="button" class="btn btn-outline btn-xs" @click="fillDemo('+380501112233')">
            +380501112233 (Студент)
          </button>
          <button type="button" class="btn btn-outline btn-xs" @click="fillDemo('+380672223344')">
            +380672223344 (Звичайний)
          </button>
          <button type="button" class="btn btn-outline btn-xs" @click="fillDemo('+380933334455')">
            +380933334455 (Пільговий)
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-wrap {
  display: flex;
  justify-content: center;
  padding: 40px 16px;
}

.login-card {
  width: 100%;
  max-width: 440px;
  padding: 28px;
}

h1 {
  margin: 0;
  font-size: 22px;
}

.subtitle {
  margin: 6px 0 20px;
  font-size: 14px;
  color: var(--text-muted);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form label {
  font-size: 13px;
  font-weight: 600;
}

.input {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 14px;
}

.demo-box {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-muted);
}

.demo-buttons {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-xs {
  padding: 6px 10px;
  font-size: 12px;
}
</style>
