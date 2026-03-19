// Tavily API configuration
const TAVILY_API_URL = 'https://api.tavily.com/search';
const TAVILY_API_KEY = import.meta.env.VITE_TAVILY_API_KEY;

export interface SearchResult {
  position: number;
  title: string;
  link: string;
  snippet: string;
  source?: string;
}

export interface TavilySearchResponse {
  query: string;
  answer?: string;
  images: string[];
  results: Array<{
    title: string;
    url: string;
    content: string;
    score: number;
    raw_content?: string;
  }>;
  response_time: number;
}

/**
 * Performs a web search using Tavily API
 * @param query - The search query
 * @param numResults - Number of results to return (default: 5)
 * @returns Array of search results
 */
export async function performWebSearch(
  query: string,
  numResults: number = 5
): Promise<SearchResult[]> {
  try {
    const requestBody = {
      api_key: TAVILY_API_KEY,
      query: query,
      max_results: numResults,
      search_depth: 'advanced',
      include_answer: true,
      include_raw_content: false,
    };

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

    // Extract and format results
    const results: SearchResult[] = [];

    // Add answer if available
    if (data.answer) {
      results.push({
        position: 0,
        title: 'Quick Answer',
        link: '',
        snippet: data.answer,
        source: 'Tavily Answer',
      });
    }

    // Add search results
    if (data.results) {
      const searchResults = data.results
        .slice(0, numResults)
        .map((result: any, index: number) => ({
          position: index + 1,
          title: result.title,
          link: result.url,
          snippet: result.content,
          source: result.url,
        }));
      
      results.push(...searchResults);
    }

    return results.slice(0, numResults);
  } catch (error) {
    console.error('Tavily search error:', error);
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