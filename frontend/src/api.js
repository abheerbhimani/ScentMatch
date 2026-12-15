// The API calls (API.md §1). The frontend renders responses; it never scores.

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error', details = [] } = {}) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request(path, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  let res
  try {
    res = await fetch(path, { ...options, signal: controller.signal })
  } catch {
    throw new ApiError('We couldn’t reach ScentMatch. Check your connection and try again.')
  } finally {
    clearTimeout(timer)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const e = body?.error
    throw new ApiError(e?.message ?? 'Something went wrong. Please try again.', {
      status: res.status,
      code: e?.code ?? 'internal_error',
      details: e?.details ?? [],
    })
  }
  return body
}

export const getQuiz = () => request('/api/quiz')

export const getRecommendations = (answers) =>
  request('/api/recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: Object.fromEntries(Object.entries(answers).map(([q, option]) => [q, [option]])),
    }),
  })

export const getFragrances = () => request('/api/fragrances')
