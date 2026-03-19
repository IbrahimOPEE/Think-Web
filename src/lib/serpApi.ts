// Use Vercel serverless function to avoid CORS issues
const SERP_API_URL = '/api/search';

export interface SearchResult {
  position: number;
  title: string;
  link: string;
  snippet: string;
  source?: string;
}

export interface SerpApiResponse {
  search_metadata: {
    status: string;
    query: string;
  };
  organic_results?: Array<{
    position: number;
    title: string;
    link: string;
    snippet: string;
    source?: string;
  }>;
  answer_box?: {
    answer?: string;
    snippet?: string;
    title?: string;
  };
  knowledge_graph?: {
    title?: string;
    description?: string;
  };
}

/**
 * Performs a web search using SerpAPI
 * @param query - The search query
 * @param numResults - Number of results to return (default: 5)
 * @returns Array of search results
 */
export async function performWebSearch(
  query: string,
  numResults: number = 5
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    num: numResults.toString(),
  });

  try {
    const response = await fetch(`${SERP_API_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `SerpAPI request failed: ${response.statusText}`);
    }

    const data: SerpApiResponse = await response.json();

    // Extract and format results
    const results: SearchResult[] = [];

    // Add answer box if available
    if (data.answer_box?.answer || data.answer_box?.snippet) {
      results.push({
        position: 0,
        title: data.answer_box.title || 'Quick Answer',
        link: '',
        snippet: data.answer_box.answer || data.answer_box.snippet || '',
        source: 'Answer Box',
      });
    }

    // Add knowledge graph if available
    if (data.knowledge_graph?.description) {
      results.push({
        position: 0,
        title: data.knowledge_graph.title || 'Knowledge Graph',
        link: '',
        snippet: data.knowledge_graph.description,
        source: 'Knowledge Graph',
      });
    }

    // Add organic results
    if (data.organic_results) {
      const organicResults = data.organic_results
        .slice(0, numResults)
        .map(result => ({
          position: result.position,
          title: result.title,
          link: result.link,
          snippet: result.snippet,
          source: result.source,
        }));
      
      results.push(...organicResults);
    }

    return results.slice(0, numResults);
  } catch (error) {
    console.error('SerpAPI search error:', error);
    throw error;
  }
}

/**
 * Formats search results into a readable text format for AI consumption
 * @param results - Array of search results
 * @returns Formatted string containing search results
 */
export function formatSearchResults(results: SearchResult[]): string {
  if (results.length === 0) {
    return 'No search results found.';
  }

  let formatted = 'Web Search Results:\n\n';

  results.forEach((result, index) => {
    formatted += `${index + 1}. ${result.title}\n`;
    if (result.source) {
      formatted += `   Source: ${result.source}\n`;
    }
    if (result.link) {
      formatted += `   URL: ${result.link}\n`;
    }
    formatted += `   ${result.snippet}\n\n`;
  });

  return formatted;
}

/**
 * Determines if a query requires web search based on keywords and context
 * @param query - The user's query
 * @returns Boolean indicating if web search is needed
 */
export function shouldPerformWebSearch(query: string): boolean {
  const lowerQuery = query.toLowerCase();
  
  // Keywords that indicate need for current information
  const webSearchKeywords = [
    'latest', 'recent', 'current', 'today', 'news', 'update',
    'what is happening', 'what happened', 'breaking',
    'weather', 'stock', 'price', 'score', 'result',
    'when is', 'when did', 'when will',
    'search for', 'look up', 'find information',
    'google', 'web search', 'search the web',
    'current events', 'trending', 'now',
  ];

  // Check if query contains any web search keywords
  return webSearchKeywords.some(keyword => lowerQuery.includes(keyword));
}
