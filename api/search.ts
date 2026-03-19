import type { VercelRequest, VercelResponse } from '@vercel/node';

const TAVILY_API_URL = 'https://api.tavily.com/search';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  // Handle preflight request
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { q, num = '5' } = req.query;

  if (!q || typeof q !== 'string') {
    return res.status(400).json({ error: 'Query parameter "q" is required' });
  }

  const TAVILY_API_KEY = process.env.VITE_TAVILY_API_KEY;

  if (!TAVILY_API_KEY) {
    return res.status(500).json({ error: 'Tavily API key not configured on server' });
  }

  try {
    // Prepare request body for Tavily API
    const requestBody = {
      api_key: TAVILY_API_KEY,
      query: q,
      max_results: parseInt(Array.isArray(num) ? num[0] : num),
      search_depth: 'advanced',
      include_answer: true,
      include_raw_content: false,
    };

    // Perform search with Tavily API directly
    const response = await fetch(TAVILY_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`Tavily API request failed with status ${response.status}`);
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Tavily proxy error:', error);
    return res.status(500).json({ 
      error: 'Failed to fetch search results',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
