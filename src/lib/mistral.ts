import { SYSTEM_PROMPT } from './systemPrompt';

const MISTRAL_API_KEY = import.meta.env.VITE_MISTRAL_API_KEY;
const MISTRAL_API_URL = 'https://api.mistral.ai/v1/chat/completions';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Model selection based on mode
export const MISTRAL_MODELS = {
  fast: 'mistral-small-latest', // Fast model with higher rate limits
  quality: 'mistral-small-latest', // Good quality with better availability
};

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function sendMistralChatMessage(
  messages: Message[],
  mode: 'fast' | 'quality' = 'quality'
): Promise<ChatResponse> {
  if (!MISTRAL_API_KEY) {
    throw new Error('Mistral API key is not configured. Please add VITE_MISTRAL_API_KEY to your .env file.');
  }

  const model = MISTRAL_MODELS[mode];

  // Add system prompt to messages
  const messagesWithSystem = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    ...messages
  ];

  const response = await fetch(MISTRAL_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${MISTRAL_API_KEY}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: messagesWithSystem,
      temperature: 0.7,
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.message || `API request failed: ${response.statusText}`);
  }

  return response.json();
}

export async function streamMistralChatMessage(
  messages: Message[],
  onChunk: (content: string, isReasoning?: boolean) => void,
  mode: 'fast' | 'quality' = 'quality',
  retries: number = 3
): Promise<void> {
  if (!MISTRAL_API_KEY) {
    throw new Error('Mistral API key is not configured. Please add VITE_MISTRAL_API_KEY to your .env file.');
  }

  const model = MISTRAL_MODELS[mode];

  // Add system prompt to messages
  const messagesWithSystem = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    ...messages
  ];

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(MISTRAL_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${MISTRAL_API_KEY}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: messagesWithSystem,
          temperature: 0.7,
          max_tokens: 4000,
          stream: true,
        }),
      });

      if (response.status === 429 && attempt < retries) {
        // Rate limited - wait and retry with exponential backoff
        const waitTime = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
        console.log(`Rate limited. Retrying in ${waitTime / 1000}s...`);
        await delay(waitTime);
        continue;
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.message || `API request failed: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('Failed to get response reader');
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n').filter(line => line.trim() !== '');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta;
                
                // Handle content array (for Magistral reasoning models)
                if (delta?.content && Array.isArray(delta.content)) {
                  for (const contentItem of delta.content) {
                    if (contentItem.type === 'thinking' && contentItem.thinking) {
                      // Handle thinking chunks
                      for (const thinkItem of contentItem.thinking) {
                        if (thinkItem.type === 'text' && thinkItem.text) {
                          onChunk(thinkItem.text, true); // true = reasoning
                        }
                      }
                    } else if (contentItem.type === 'text' && contentItem.text) {
                      // Handle regular text chunks
                      onChunk(contentItem.text, false); // false = regular content
                    }
                  }
                }
                // Handle simple string content (for standard models)
                else if (delta?.content && typeof delta.content === 'string') {
                  onChunk(delta.content, false);
                }
              } catch (e) {
                // Skip invalid JSON
                console.warn('Failed to parse chunk:', e);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
      
      // Successfully completed - exit retry loop
      return;
      
    } catch (error) {
      if (attempt === retries) {
        // Last attempt failed - throw error
        throw error;
      }
      // Wait before retry
      const waitTime = Math.pow(2, attempt) * 1000;
      await delay(waitTime);
    }
  }
}
