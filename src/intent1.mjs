export async function suggestIntent(prompt, apiKey, fetchImpl = fetch) {
  if (!apiKey || !prompt.trim()) return null;
  try {
    const response = await fetchImpl('https://api.ai-autocomplete.com/api/suggest', {
      method: 'POST',
      headers: {authorization: `Bearer ${apiKey}`, 'content-type': 'application/json'},
      body: JSON.stringify({prompt}),
      signal: AbortSignal.timeout(800),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}
