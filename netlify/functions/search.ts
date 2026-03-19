import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';

const TAVILY_API_URL = 'https://api.tavily.com/search';

const handler: Handler = async (event: HandlerEvent, context: HandlerContext) => {
  // Enable CORS
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
  };

  // Handle preflight request
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  // Only allow GET requests
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const { q, num = '5' } = event.queryStringParameters || {};

  if (!q) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Query parameter "q" is required' }),
    };
  }

  const TAVILY_API_KEY = process.env.VITE_TAVILY_API_KEY;

  if (!TAVILY_API_KEY) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Tavily API key not configured on server' }),
    };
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
    
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(data),
    };
  } catch (error) {
    console.error('Tavily proxy error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ 
        error: 'Failed to fetch search results',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
    };
  }
};

export { handler };
