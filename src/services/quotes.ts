import type { Tables } from '@/integrations/supabase/type';

export type QuoteRecord = Tables<'quotes'>;
export type QuoteStatus = QuoteRecord['status'];

async function readError(response: Response, fallback: string) {
  const error = await response.json().catch(() => ({ error: fallback }));
  return new Error(typeof error.error === 'string' ? error.error : fallback);
}

export async function fetchQuotes(status?: QuoteStatus) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);

  const response = await fetch(`/api/admin/quotes${params.size ? `?${params.toString()}` : ''}`, {
    cache: 'no-store',
  });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar os or\u00e7amentos.');

  const data = (await response.json()) as { quotes?: QuoteRecord[] };
  return data.quotes ?? [];
}

export async function fetchQuoteById(id: string) {
  const response = await fetch(`/api/admin/quotes/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar o or\u00e7amento.');
  return (await response.json()) as QuoteRecord;
}

export async function deleteQuote(id: string) {
  const response = await fetch(`/api/admin/quotes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel excluir o or\u00e7amento.');
}

export async function updateQuoteStatus(id: string, status: QuoteStatus) {
  const response = await fetch(`/api/admin/quotes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel atualizar o or\u00e7amento.');
  return (await response.json()) as QuoteRecord;
}
