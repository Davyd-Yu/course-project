<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ApiError, api } from '@/api/client';
import type { Book } from '@/api/types';
import BookCard from '@/components/BookCard.vue';

const books = ref<Book[]>([]);
const genres = ref<string[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

const search = ref('');
const selectedGenre = ref('');
const authorFilter = ref('');
const onlyAvailable = ref(false);

async function loadCatalog() {
  loading.value = true;
  error.value = null;
  try {
    const [booksRes, genresRes] = await Promise.all([api.getBooks(), api.getGenres()]);
    books.value = booksRes;
    genres.value = genresRes;
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Не вдалося завантажити каталог';
  } finally {
    loading.value = false;
  }
}

onMounted(loadCatalog);

const filteredBooks = computed(() => {
  const q = search.value.trim().toLowerCase();
  const a = authorFilter.value.trim().toLowerCase();
  return books.value.filter((b) => {
    if (q) {
      const ok =
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q);
      if (!ok) return false;
    }
    if (selectedGenre.value && b.genre !== selectedGenre.value) return false;
    if (a && !b.author.toLowerCase().includes(a)) return false;
    if (onlyAvailable.value && b.availableCopies <= 0) return false;
    return true;
  });
});

function resetFilters() {
  search.value = '';
  selectedGenre.value = '';
  authorFilter.value = '';
  onlyAvailable.value = false;
}
</script>

<template>
  <section class="catalog-page">
    <div class="hero card">
      <div>
        <h1>Каталог книг абонемента</h1>
        <p>
          Обирайте книги для прокату, переглядайте заставну вартість та добові тарифи.
          Студенти та пільгові категорії читачів отримують автоматичні знижки!
        </p>
      </div>
      <div class="hero-stats">
        <div class="stat-pill">
          <strong>{{ books.length }}</strong>
          <span>видань</span>
        </div>
        <div class="stat-pill">
          <strong>{{ books.reduce((s, b) => s + b.availableCopies, 0) }}</strong>
          <span>вільних примірників</span>
        </div>
      </div>
    </div>

    <div class="filters card">
      <input
        v-model="search"
        type="text"
        placeholder="Пошук за назвою, автором чи жанром..."
        class="input"
      />
      <select v-model="selectedGenre" class="input">
        <option value="">Усі жанри</option>
        <option v-for="g in genres" :key="g" :value="g">{{ g }}</option>
      </select>
      <input
        v-model="authorFilter"
        type="text"
        placeholder="Фільтр за автором..."
        class="input"
      />
      <label class="toggle">
        <input v-model="onlyAvailable" type="checkbox" />
        <span>Тільки доступні</span>
      </label>
      <button type="button" class="btn btn-outline" @click="resetFilters">Скинути</button>
    </div>

    <div v-if="error" class="alert-error">{{ error }}</div>
    <div v-else-if="loading" class="muted-state">Завантаження каталогу книг...</div>
    <div v-else-if="filteredBooks.length === 0" class="muted-state card">
      За обраними фільтрами книг не знайдено.
    </div>
    <div v-else class="grid">
      <BookCard v-for="book in filteredBooks" :key="book.id" :book="book" />
    </div>
  </section>
</template>

<style scoped>
.catalog-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero {
  padding: 26px 28px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
  background: linear-gradient(135deg, #ffffff 0%, #eff6ff 100%);
}

.hero h1 {
  margin: 0;
  font-size: 26px;
}

.hero p {
  margin: 8px 0 0;
  color: var(--text-muted);
  max-width: 640px;
  font-size: 14px;
}

.hero-stats {
  display: flex;
  gap: 12px;
}

.stat-pill {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 110px;
}

.stat-pill strong {
  font-size: 22px;
  color: var(--primary);
}

.stat-pill span {
  font-size: 12px;
  color: var(--text-muted);
}

.filters {
  padding: 16px;
  display: grid;
  grid-template-columns: 2fr 1.2fr 1.2fr auto auto;
  gap: 12px;
  align-items: center;
}

@media (max-width: 900px) {
  .filters {
    grid-template-columns: 1fr;
  }
}

.input {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 14px;
  background: var(--surface);
}

.input:focus {
  outline: 2px solid #bfdbfe;
  border-color: var(--primary);
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 18px;
}
</style>
