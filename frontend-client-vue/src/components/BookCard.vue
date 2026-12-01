<script setup lang="ts">
import { computed } from 'vue';
import { formatMoney } from '@/api/client';
import type { Book, ValueTier } from '@/api/types';

const props = defineProps<{ book: Book }>();

const tierInfo = computed(() => {
  const map: Record<ValueTier, { label: string; cls: string }> = {
    STANDARD: { label: 'Стандарт', cls: 'badge-neutral' },
    VALUABLE: { label: 'Цінне видання', cls: 'badge-warning' },
    RARE: { label: 'Рідкісна книга', cls: 'badge-primary' },
  };
  return map[props.book.valueTier];
});
</script>

<template>
  <RouterLink :to="`/books/${book.id}`" class="card book-card">
    <div class="card-top">
      <span class="badge badge-neutral">{{ book.genre }}</span>
      <span class="badge" :class="tierInfo.cls">{{ tierInfo.label }}</span>
    </div>

    <h3 class="book-title">{{ book.title }}</h3>
    <p class="book-author">{{ book.author }}</p>

    <div class="pricing">
      <div class="price-box">
        <span class="price-label">Застава</span>
        <span class="price-val">{{ formatMoney(book.depositAmount) }}</span>
      </div>
      <div class="price-box">
        <span class="price-label">Тариф прокату</span>
        <span class="price-val">{{ formatMoney(book.dailyRentalRate) }} / день</span>
      </div>
    </div>

    <div class="card-footer">
      <span v-if="book.availableCopies > 0" class="badge badge-success">
        Доступно {{ book.availableCopies }} з {{ book.totalCopies }}
      </span>
      <span v-else class="badge badge-danger">Немає в наявності</span>
      <span class="details-link">Детальніше →</span>
    </div>
  </RouterLink>
</template>

<style scoped>
.book-card {
  display: flex;
  flex-direction: column;
  padding: 20px;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.book-card:hover {
  transform: translateY(-2px);
  border-color: #bfdbfe;
  box-shadow: 0 8px 24px rgba(29, 78, 216, 0.08);
}

.card-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.book-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
}

.book-author {
  margin: 4px 0 16px;
  font-size: 13px;
  color: var(--text-muted);
}

.pricing {
  margin-top: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 12px;
  background: var(--bg);
  border-radius: 10px;
}

.price-box {
  display: flex;
  flex-direction: column;
}

.price-label {
  font-size: 11px;
  color: var(--text-muted);
}

.price-val {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}

.card-footer {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.details-link {
  font-size: 13px;
  font-weight: 600;
  color: var(--primary);
}
</style>
