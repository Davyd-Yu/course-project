import type { Book, BookDetail, Reader, ReaderCabinet, ReaderCategory } from './types';

const TOKEN_KEY = 'library_reader_jwt';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function formatMoney(amount: number): string {
  return `${amount.toFixed(2)} грн`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('uk-UA');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errObj = (data ?? {}) as { error?: string };
    throw new ApiError(response.status, errObj.error || `Помилка запиту (${response.status})`);
  }

  return data as T;
}

export const api = {
  getBooks: (params?: {
    search?: string;
    genre?: string;
    author?: string;
    onlyAvailable?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.genre) qs.set('genre', params.genre);
    if (params?.author) qs.set('author', params.author);
    if (params?.onlyAvailable) qs.set('onlyAvailable', 'true');
    const query = qs.toString();
    return request<Book[]>(`/books${query ? `?${query}` : ''}`);
  },

  getBook: (id: number) => request<BookDetail>(`/books/${id}`),

  getGenres: () => request<string[]>('/genres'),

  getCategories: () => request<ReaderCategory[]>('/categories'),

  readerLogin: (phone: string, pin: string) =>
    request<{ token: string; reader: Reader }>('/auth/reader-login', {
      method: 'POST',
      body: JSON.stringify({ phone, pin }),
    }),

  authMe: () => request<{ role: string; reader?: Reader }>('/auth/me'),

  getCabinet: () => request<ReaderCabinet>('/me'),

  markNotificationsRead: () =>
    request<{ updated: number }>('/me/notifications/read', {
      method: 'POST',
    }),
};
