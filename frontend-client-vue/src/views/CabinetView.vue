<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ApiError, api, formatDateTime, formatMoney } from '@/api/client';
import type { ReaderCabinet } from '@/api/types';

const cabinet = ref<ReaderCabinet | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const markingRead = ref(false);

async function loadCabinet() {
  loading.value = true;
  error.value = null;
  try {
    cabinet.value = await api.getCabinet();
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Не вдалося завантажити кабінет';
  } finally {
    loading.value = false;
  }
}

onMounted(loadCabinet);

const unreadCount = computed(
  () => cabinet.value?.notifications.filter((n) => !n.isRead).length ?? 0
);

function daysRemaining(expectedDateStr: string): number {
  const today = new Date();
  const utcToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const parts = expectedDateStr.split('-').map(Number);
  const target = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target - utcToday) / 86_400_000);
}

async function markAllRead() {
  markingRead.value = true;
  try {
    await api.markNotificationsRead();
    await loadCabinet();
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Помилка оновлення сповіщень';
  } finally {
    markingRead.value = false;
  }
}
</script>

<template>
  <section class="cabinet-page">
    <div v-if="loading" class="muted-state">Завантаження персонального кабінету...</div>
    <div v-else-if="error" class="alert-error">{{ error }}</div>
    <template v-else-if="cabinet">
      <div class="top-grid">
        <div class="card profile-card">
          <div class="profile-head">
            <div>
              <h1>{{ cabinet.reader.fullName }}</h1>
              <p class="muted">{{ cabinet.reader.phone }} · {{ cabinet.reader.email ?? 'e-mail не вказано' }}</p>
              <p class="muted">{{ cabinet.reader.address }}</p>
            </div>
            <span class="badge badge-primary">
              {{ cabinet.reader.category.name }} (−{{ cabinet.reader.category.discountPercent }}%)
            </span>
          </div>
        </div>

        <div class="card deposit-card">
          <span class="dep-label">Застави за активними книгами</span>
          <strong class="dep-value">{{ formatMoney(cabinet.depositsHeld) }}</strong>
          <span class="dep-sub">Активних видач: {{ cabinet.activeLoans.length }}</span>
        </div>
      </div>

      <div class="card section-card">
        <div class="section-head">
          <h2>Активні прокати</h2>
          <RouterLink to="/" class="btn btn-outline btn-sm">До каталогу</RouterLink>
        </div>

        <div v-if="cabinet.activeLoans.length === 0" class="empty-msg">
          Наразі у вас немає книг на руках.
        </div>
        <div v-else class="active-list">
          <div v-for="loan in cabinet.activeLoans" :key="loan.id" class="loan-item">
            <div>
              <div class="loan-title">{{ loan.book.title }}</div>
              <div class="loan-meta">
                {{ loan.book.author }} · Інв. № {{ loan.copy.inventoryCode }} · Видано: {{ loan.issueDate }}
              </div>
              <div class="loan-meta">
                Очікуване повернення: <strong>{{ loan.expectedReturnDate }}</strong> · Застава:{' '}
                <strong>{{ formatMoney(loan.depositPaid) }}</strong>
              </div>
            </div>

            <div>
              <span v-if="loan.status === 'OVERDUE' || loan.overdueDays > 0" class="badge badge-danger">
                Прострочено на {{ loan.overdueDays }} дн.
              </span>
              <span v-else class="badge badge-success">
                Залишилось {{ Math.max(0, daysRemaining(loan.expectedReturnDate)) }} дн.
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="card section-card">
        <div class="section-head">
          <h2>
            Сповіщення
            <span v-if="unreadCount > 0" class="badge badge-warning">{{ unreadCount }} нових</span>
          </h2>
          <button
            v-if="unreadCount > 0"
            type="button"
            class="btn btn-outline btn-sm"
            :disabled="markingRead"
            @click="markAllRead"
          >
            Позначити прочитаними
          </button>
        </div>

        <div v-if="cabinet.notifications.length === 0" class="empty-msg">Сповіщень поки немає.</div>
        <ul v-else class="notif-list">
          <li
            v-for="n in cabinet.notifications"
            :key="n.id"
            :class="['notif-item', { unread: !n.isRead }]"
          >
            <div class="notif-body">
              <span v-if="!n.isRead" class="dot" aria-label="Непрочитане" />
              <span>{{ n.message }}</span>
            </div>
            <span class="notif-time">{{ formatDateTime(n.createdAt) }}</span>
          </li>
        </ul>
      </div>

      <div class="card section-card">
        <h2>Історія завершених прокатів ({{ cabinet.history.length }})</h2>
        <div v-if="cabinet.history.length === 0" class="empty-msg">
          Історія попередніх звернень порожня.
        </div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Книга</th>
                <th>Період</th>
                <th>Базова вартість</th>
                <th>Знижка</th>
                <th>Штрафи</th>
                <th>Сплачено</th>
                <th>Повернуто застави</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="h in cabinet.history" :key="h.id">
                <td>
                  <strong>{{ h.book.title }}</strong>
                  <div class="muted-xs">{{ h.copy.inventoryCode }}</div>
                </td>
                <td>{{ h.issueDate }} → {{ h.actualReturnDate }}</td>
                <td>{{ formatMoney(h.baseRentalCost) }}</td>
                <td>−{{ formatMoney(h.discountAmount) }}</td>
                <td>{{ formatMoney(h.overdueFine + h.damageFine) }}</td>
                <td><strong>{{ formatMoney(h.finalTotalPaid) }}</strong></td>
                <td class="refund">{{ formatMoney(h.depositRefunded) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.cabinet-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.top-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 18px;
}

@media (max-width: 800px) {
  .top-grid {
    grid-template-columns: 1fr;
  }
}

.profile-card,
.deposit-card,
.section-card {
  padding: 22px 24px;
}

.profile-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.profile-card h1 {
  margin: 0 0 6px;
  font-size: 22px;
}

.muted {
  margin: 2px 0;
  font-size: 13px;
  color: var(--text-muted);
}

.deposit-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: linear-gradient(135deg, #ffffff 0%, #fffbeb 100%);
}

.dep-label {
  font-size: 12px;
  color: var(--text-muted);
}

.dep-value {
  font-size: 26px;
  margin: 4px 0;
}

.dep-sub {
  font-size: 12px;
  color: var(--text-muted);
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.section-card h2 {
  margin: 0;
  font-size: 18px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.active-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.loan-item {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.loan-title {
  font-weight: 700;
  font-size: 15px;
}

.loan-meta {
  font-size: 13px;
  color: var(--text-muted);
  margin-top: 2px;
}

.notif-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notif-item {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
}

.notif-item.unread {
  background: var(--primary-soft);
  border-color: #bfdbfe;
}

.notif-body {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--primary);
  flex-shrink: 0;
}

.notif-time {
  font-size: 12px;
  color: var(--text-muted);
}

.table-wrap {
  margin-top: 12px;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 10px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

th,
td {
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}

th {
  background: var(--bg);
  color: var(--text-muted);
  font-size: 12px;
}

.muted-xs {
  font-size: 11px;
  color: var(--text-muted);
}

.refund {
  color: var(--success);
  font-weight: 700;
}

.empty-msg {
  font-size: 14px;
  color: var(--text-muted);
  padding: 10px 0;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 13px;
}
</style>
