export async function rerankWithJev(ranked, query, apiKey, limit = 150, onUsage = () => {}) {
  if (!apiKey || ranked.length < 2) return ranked;
  const candidates = ranked.slice(0, limit);
  const questions = Object.fromEntries(candidates.map(({file}, index) => [
    `f${index}`,
    {type: 'noul', instructions: `Must a programmer read this file to answer the request? ${file.file} (${file.symbols.join(', ')})`},
  ]));
  try {
    const response = await fetch('https://api.typesafe.ai/v1/systemone', {
      method: 'POST',
      headers: {authorization: `Bearer ${apiKey}`, 'content-type': 'application/json'},
      body: JSON.stringify({model: 'jev-latest', state: {request_being_typed: query}, questions}),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) return ranked;
    const result = await response.json();
    onUsage(result.usage || {});
    return candidates.map((entry, index) => ({...entry, jev: result.answers?.[`f${index}`]?.noul || 0}))
      .sort((left, right) => right.jev - left.jev || right.score - left.score)
      .concat(ranked.slice(limit));
  } catch {
    return ranked;
  }
}
