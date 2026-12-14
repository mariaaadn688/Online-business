export async function readJsonSafe<T>(
  res: Response,
  fallbackError: string,
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(fallbackError);
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error(fallbackError);
  }
}
