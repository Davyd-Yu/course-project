<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ApiError, api, formatMoney } from '@/api/client';
import type { BookDetail, ConditionState, ReaderCategory } from '@/api/types';

const route = useRoute();
const book = ref<BookDetail | null>(null);
const categories = ref<ReaderCategory[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const days = ref(14);

onMounted(async () => {
  const id = Number(route.params.id);
  try {
    const [b, cats] = await Promise.all([api.getBook(id), api.getCategories()]);
    book.value = b;
    categories.value = cats;
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Не вдалося завантажити дані книги';
  } finally {
    loading.value = false;
  }
});

const baseRentCost = computed(() => {
  if (!book.value) return 0;
  return book.value.dailyRentalRate * days.value;
});

function conditionLabel(c: ConditionState): string {
  const map: Record<ConditionState, string> = {
    GOOD: 'Добрий',
    WORN: 'Зношений',
    DAMAGED: 'Пошкоджений',
  };
  return map[c];
}
</script>

<template>
  <section class="detail-page">
    <RouterLink to="/" class="back-link">← Повернутися до каталогу</RouterLink>

    <div v-if="loading" class="muted-state">Завантаження інформації про книгу...</div>
    <div v-else-if="error" class="alert-error">{{ error }}</div>
    <template v-else-if="book">
      <div class="detail-grid">
        <div class="card info-card">
          <div class="badges">
            <span class="badge badge-neutral">{{ book.genre }}</span>
            <span class="badge badge-primary">{{ book.valueTier }}</span>
            <span v-if="book.availableCopies > 0" class="badge badge-success">
              У наявності: {{ book.availableCopies }} з {{ book.totalCopies }}
            </span>
            <span v-else class="badge badge-danger">Усі примірники видані</span>
          </div>

          <h1>{{ book.title }}</h1>
          <p class="author">Автор: <strong>{{ book.author }}</strong></p>

          <div class="metrics">
            <div class="metric">
              <span>Заставна вартість</span>
              <strong>{{ formatMoney(book.depositAmount) }}</strong>
            </div>
            <div class="metric">
              <span>Тариф прокату</span>
              <strong>{{ formatMoney(book.dailyRentalRate) }} / день</strong>
            </div>
          </div>

          <div class="desk-note">
            <strong>Як взяти книгу напрокат:</strong>
            оформлення видачі здійснює бібліотекар на стійці абонемента після внесення заставної
            суми. При поверненні книги ви сплачуєте лише вартість прокату за фактичний термін і
            отримуєте решту застави назад.
          </div>

          <h3>Примірники у фонді ({{ book.copies.length }})</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Інвентарний №</th>
                  <th>Наявність</th>
                  <th>Стан</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="copy in book.copies" :key="copy.id">
                  <td class="mono">{{ copy.inventoryCode }}</td>
                  <td>
                    <span :class="['badge', copy.isAvailable ? 'badge-success' : 'badge-warning']">
                      {{ copy.isAvailable ? 'Вільний' : 'На руках' }}
                    </span>
                  </td>
                  <td>{{ conditionLabel(copy.conditionState) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <aside class="card calc-card">
          <h2>Калькулятор вартості прокату</h2>
          <p class="calc-sub">Оцініть вартість читання книги перед візитом у бібліотеку</p>

          <div class="slider-box">
            <div class="slider-head">
              <label for="days-range">Термін прокату:</label>
              <strong>{{ days }} дн.</strong>
            </div>
            <input id="days-range" v-model.number="days" type="range" min="1" max="30" />
          </div>

          <div class="calc-summary">
            <div class="calc-row">
              <span>Застава при видачі (повертається):</span>
              <strong>{{ formatMoney(book.depositAmount) }}</strong>
            </div>
            <div class="calc-row">
              <span>Базова вартість ({{ days }} × {{ book.dailyRentalRate }} грн):</span>
              <strong>{{ formatMoney(baseRentCost) }}</strong>
            </div>
          </div>

          <h4>Вартість зі знижкою за категорією читача:</h4>
          <ul class="discount-list">
            <li v-for="cat in categories" :key="cat.id">
              <div>
                <strong>{{ cat.name }}</strong>
                <span class="disc-pct">−{{ cat.discountPercent }}%</span>
              </div>
              <span class="disc-price">
                {{ formatMoney(baseRentCost * (1 - cat.discountPercent / 100)) }}
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </template>
  </section>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.back-link {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
}

.detail-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 20px;
  align-items: start;
}

@media (max-width: 900px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}

.info-card,
.calc-card {
  padding: 24px;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.info-card h1 {
  margin: 0;
  font-size: 24px;
}

.author {
  margin: 6px 0 20px;
  color: var(--text-muted);
  font-size: 15px;
}

.metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 18px;
}

.metric {
  background: var(--bg);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
}

.metric span {
  font-size: 12px;
  color: var(--text-muted);
}

.metric strong {
  font-size: 20px;
  margin-top: 4px;
}

.desk-note {
  background: var(--primary-soft);
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 14px;
  font-size: 13px;
  color: #1e3a8a;
  margin-bottom: 22px;
}

.table-wrap {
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

tr:last-child td {
  border-bottom: none;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 600;
}

.calc-card h2 {
  margin: 0;
  font-size: 18px;
}

.calc-sub {
  margin: 4px 0 18px;
  font-size: 13px;
  color: var(--text-muted);
}

.slider-box {
  margin-bottom: 16px;
}

.slider-head {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  margin-bottom: 6px;
}

input[type='range'] {
  width: 100%;
}

.calc-summary {
  background: var(--bg);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  margin-bottom: 18px;
}

.calc-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.calc-card h4 {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--text-muted);
}

.discount-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.discount-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13px;
}

.disc-pct {
  margin-left: 6px;
  font-size: 11px;
  color: var(--success);
  font-weight: 700;
}

.disc-price {
  font-weight: 700;
  color: var(--primary);
}
</style>
