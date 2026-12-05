export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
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
