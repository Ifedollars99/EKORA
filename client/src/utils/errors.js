export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.message) return data.message;
  if (typeof data?.error === 'string') return data.error;
  const status = error?.response?.status;
  if (status >= 500) return 'Something went wrong on our side. Please try again.';
  if (!error?.response) {
    return 'We could not reach the server. Check your connection and try again.';
  }
  return error?.message || fallback;
}

export function apiErrorCode(error) {
  return error?.response?.data?.code || null;
}

export function apiErrorDetails(error) {
  return error?.response?.data?.details || null;
}

export function fieldErrors(error) {
  const details = apiErrorDetails(error);
  if (!details || typeof details !== 'object') return {};
  return details;
}
