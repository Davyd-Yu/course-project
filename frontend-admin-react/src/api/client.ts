import type {
  Book,
  BookCopy,
  BookDetail,
  DamageInput,
  DamagePreset,
  DashboardStats,
  FinancialTransactionItem,
  Loan,
  LoanStatus,
  Reader,
  ReaderCategory,
  ReaderDetail,
  Report,
  Settings,
  Settlement,
  StaffRole,
  StaffUser,
  ValueTier,
} from './types';

const TOKEN_KEY = 'library_admin_jwt';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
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
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('uk-UA');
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

  if (response.status === 204) {
    return undefined as T;
  }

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
    const errObj = (data ?? {}) as { error?: string; details?: unknown };
    throw new ApiError(
      response.status,
      errObj.error || `Помилка запиту (${response.status})`,
      errObj.details
    );
  }

  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: StaffUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: () => request<{ role: StaffRole | 'READER'; user?: StaffUser }>('/auth/me'),

  getDashboard: () => request<DashboardStats>('/dashboard'),

  getBooks: (params?: { search?: string; genre?: string; onlyAvailable?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.genre) qs.set('genre', params.genre);
    if (params?.onlyAvailable) qs.set('onlyAvailable', 'true');
    const query = qs.toString();
    return request<Book[]>(`/books${query ? `?${query}` : ''}`);
  },

  getBook: (id: number) => request<BookDetail>(`/books/${id}`),

  getGenres: () => request<string[]>('/genres'),

  createBook: (payload: {
    title: string;
    author: string;
    genre: string;
    valueTier: ValueTier;
    depositAmount: number;
    dailyRentalRate: number;
    copiesCount: number;
  }) =>
    request<Book>('/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBook: (
    id: number,
    payload: {
      title: string;
      author: string;
      genre: string;
      valueTier: ValueTier;
      depositAmount: number;
      dailyRentalRate: number;
    }
  ) =>
    request<Book>(`/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteBook: (id: number) =>
    request<void>(`/books/${id}`, {
      method: 'DELETE',
    }),

  addBookCopies: (id: number, count: number) =>
    request<BookCopy[]>(`/books/${id}/copies`, {
      method: 'POST',
      body: JSON.stringify({ count }),
    }),

  getCategories: () => request<ReaderCategory[]>('/categories'),

  createCategory: (payload: {
    code: string;
    name: string;
    discountPercent: number;
    description?: string | null;
  }) =>
    request<ReaderCategory>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (
    id: number,
    payload: { name: string; discountPercent: number; description?: string | null }
  ) =>
    request<ReaderCategory>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getDamageTypes: () => request<DamagePreset[]>('/damage-types'),

  getReaders: (search?: string) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    const query = qs.toString();
    return request<Reader[]>(`/readers${query ? `?${query}` : ''}`);
  },

  getReader: (id: number) => request<ReaderDetail>(`/readers/${id}`),

  createReader: (payload: {
    fullName: string;
    address: string;
    phone: string;
    email?: string | null;
    categoryId: number;
    pin?: string;
  }) =>
    request<Reader>('/readers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateReader: (
    id: number,
    payload: {
      fullName: string;
      address: string;
      phone: string;
      email?: string | null;
      categoryId: number;
      pin?: string;
    }
  ) =>
    request<Reader>(`/readers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getLoans: (params?: { status?: LoanStatus; readerId?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.readerId) qs.set('readerId', String(params.readerId));
    const query = qs.toString();
    return request<Loan[]>(`/loans${query ? `?${query}` : ''}`);
  },

  issueLoan: (payload: { readerId: number; bookId: number; days: number }) =>
    request<Loan>('/loans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  checkOverdue: () =>
    request<{ updated: number }>('/loans/check-overdue', {
      method: 'POST',
    }),

  quoteReturn: (loanId: number, payload: { damages: DamageInput[]; returnDate?: string }) =>
    request<Settlement>(`/loans/${loanId}/quote`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  confirmReturn: (loanId: number, payload: { damages: DamageInput[]; returnDate?: string }) =>
    request<{ loan: Loan; settlement: Settlement }>(`/loans/${loanId}/return`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReport: (type: 'inventory' | 'overdue' | 'finance') => request<Report>(`/reports/${type}`),

  getSettings: () => request<Settings>('/settings'),

  updateSettings: (payload: Partial<Settings>) =>
    request<Settings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getTransactions: (limit = 50) =>
    request<FinancialTransactionItem[]>(`/transactions?limit=${limit}`),
};
