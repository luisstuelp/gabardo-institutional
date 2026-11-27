export type ContactStatus = 'new' | 'in_progress' | 'completed' | 'archived';

export interface ContactMessageRecord {
  id: string;
  created_at: string;
  updated_at: string;
  status: ContactStatus;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  sector: string | null;
  interest: string | null;
  subject: string;
  message: string;
  privacy_accepted: boolean;
  raw_data: Record<string, unknown>;
}

async function readError(response: Response, fallback: string) {
  const error = await response.json().catch(() => ({ error: fallback }));
  return new Error(typeof error.error === 'string' ? error.error : fallback);
}

export async function fetchContacts(status?: ContactStatus) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const response = await fetch(`/api/admin/contacts${params.size ? `?${params.toString()}` : ''}`, { cache: 'no-store' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar as mensagens de contato.');
  const data = (await response.json()) as { contacts?: ContactMessageRecord[] };
  return data.contacts ?? [];
}

export async function fetchContactById(id: string) {
  const response = await fetch(`/api/admin/contacts/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar a mensagem.');
  return (await response.json()) as ContactMessageRecord;
}

export async function updateContactStatus(id: string, status: ContactStatus) {
  const response = await fetch(`/api/admin/contacts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel atualizar a mensagem.');
  return (await response.json()) as ContactMessageRecord;
}

export async function deleteContact(id: string) {
  const response = await fetch(`/api/admin/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel excluir a mensagem.');
}
