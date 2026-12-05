import type {
  DailyRun,
  DailyRunResponse,
  ShareCommentPayload,
  ShareCommentResponse,
  SubmitRunPayload,
  SubmitRunResponse,
} from '../../shared/types.js';

export type ArchiveResponse = {
  runs: DailyRun[];
};

export async function fetchDailyState(): Promise<DailyRunResponse> {
  const res = await fetch('/api/daily');
  if (!res.ok) {
    throw new Error(`Failed to fetch daily state: HTTP ${res.status}`);
  }
  return res.json();
}

export async function submitRun(
  payload: SubmitRunPayload
): Promise<SubmitRunResponse> {
  const res = await fetch('/api/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to submit run: HTTP ${res.status}`);
  }
  return res.json();
}

export async function shareComment(
  payload: ShareCommentPayload
): Promise<ShareCommentResponse> {
  const res = await fetch('/api/share-comment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to share comment: HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchArchive(): Promise<ArchiveResponse> {
  const res = await fetch('/api/archive');
  if (!res.ok) {
    throw new Error(`Failed to fetch archive: HTTP ${res.status}`);
  }
  return res.json();
}
