import axios from 'axios';

export interface ParsedApiError {
  status?: number;
  title: string;
  detail: string;
  fieldErrors: string[];
  correlationId?: string;
}

interface ProblemDetailsPayload {
  status?: number;
  title?: string;
  detail?: string;
  correlationId?: string;
  errors?: Record<string, string[]>;
}

export function parseApiError(error: unknown, fallback = 'Request failed.'): ParsedApiError {
  if (!axios.isAxiosError(error)) {
    return {
      title: 'Unexpected error',
      detail: error instanceof Error ? error.message : fallback,
      fieldErrors: [],
    };
  }

  if (!error.response) {
    return {
      title: 'Backend unreachable',
      detail: 'Could not reach WorkForceHub API. Ensure the backend server is running.',
      fieldErrors: [],
    };
  }

  const data = error.response.data as ProblemDetailsPayload | undefined;
  const fieldErrors = data?.errors
    ? Object.values(data.errors).flat().filter(Boolean)
    : [];

  return {
    status: error.response.status,
    title: data?.title || fallback,
    detail: data?.detail || error.message || fallback,
    fieldErrors,
    correlationId: data?.correlationId,
  };
}
