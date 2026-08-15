import { env } from '../config';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function aiAvailable(): boolean {
  return Boolean(env.featherlessApiKey) && !env.forceDeterministic;
}

export function modelName(): string {
  return env.featherlessModel;
}

// Minimal OpenAI-compatible chat completion against Featherless.ai.
export async function chatCompletion(messages: ChatMessage[], jsonMode = true): Promise<string> {
  const res = await fetch(`${env.featherlessBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.featherlessApiKey}`,
    },
    body: JSON.stringify({
      model: env.featherlessModel,
      messages,
      temperature: 0.2,
      max_tokens: env.featherlessMaxTokens,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(env.featherlessTimeoutMs),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Featherless ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error('Featherless returned empty content');
  return content;
}

// Strip ```json fences and locate the first JSON object.
export function parseJsonLoose<T>(raw: string): T {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start !== -1 && end > start) s = s.slice(start, end + 1);
  return JSON.parse(s) as T;
}
