export type JobApplicationStatus = 'new' | 'in_review' | 'contacted' | 'rejected' | 'hired' | 'archived';

export interface JobApplicationRecord {
  id: string;
  created_at: string;
  updated_at: string;
  status: JobApplicationStatus;
  name: string;
  email: string;
  phone: string | null;
  position_interest: string | null;
  message: string;
  resume_filename: string;
  resume_size_bytes: number | null;
  privacy_accepted: boolean;
  raw_data: Record<string, unknown>;
}

async function readError(response: Response, fallback: string) {
  const error = await response.json().catch(() => ({ error: fallback }));
  return new Error(typeof error.error === 'string' ? error.error : fallback);
}

export async function fetchJobApplications(status?: JobApplicationStatus) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const response = await fetch(`/api/admin/job-applications${params.size ? `?${params.toString()}` : ''}`, {
    cache: 'no-store',
  });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar as candidaturas.');
  const data = (await response.json()) as { applications?: JobApplicationRecord[] };
  return data.applications ?? [];
}

export async function fetchJobApplicationById(id: string) {
  const response = await fetch(`/api/admin/job-applications/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel carregar a candidatura.');
  return (await response.json()) as JobApplicationRecord;
}

export async function updateJobApplicationStatus(id: string, status: JobApplicationStatus) {
  const response = await fetch(`/api/admin/job-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel atualizar a candidatura.');
  return (await response.json()) as JobApplicationRecord;
}

export async function deleteJobApplication(id: string) {
  const response = await fetch(`/api/admin/job-applications/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) throw await readError(response, 'N\u00e3o foi poss\u00edvel excluir a candidatura.');
}
