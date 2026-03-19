// Chat history management with localStorage
import { createWorker } from 'tesseract.js';
import { streamChatMessage, sendChatMessage } from './gemini';
import { sendMistralChatMessage } from './mistral';

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
}

export interface Chat {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY_PREFIX = 'think_chat_history';

// Get storage key for a specific user
function getStorageKey(userId?: string): string {
  if (!userId) {
    // Fallback to legacy key if no userId provided
    return STORAGE_KEY_PREFIX;
  }
  return `${STORAGE_KEY_PREFIX}_${userId}`;
}

// Get all chats from localStorage for a specific user
export function getAllChats(userId?: string): Chat[] {
  try {
    const stored = localStorage.getItem(getStorageKey(userId));
    if (!stored) return [];
    return JSON.parse(stored);
  } catch (error) {
    console.error('Error loading chats:', error);
    return [];
  }
}

// Save a chat to localStorage for a specific user
export function saveChat(chat: Chat, userId?: string): void {
  try {
    const chats = getAllChats(userId);
    const existingIndex = chats.findIndex(c => c.id === chat.id);
    
    if (existingIndex >= 0) {
      chats[existingIndex] = chat;
    } else {
      chats.unshift(chat); // Add to beginning
    }
    
    // Keep only last 50 chats
    const trimmedChats = chats.slice(0, 50);
    localStorage.setItem(getStorageKey(userId), JSON.stringify(trimmedChats));
  } catch (error) {
    console.error('Error saving chat:', error);
  }
}

// Get a specific chat by ID for a specific user
export function getChatById(id: string, userId?: string): Chat | null {
  const chats = getAllChats(userId);
  return chats.find(c => c.id === id) || null;
}

// Delete a chat for a specific user
export function deleteChat(id: string, userId?: string): void {
  try {
    const chats = getAllChats(userId);
    const filtered = chats.filter(c => c.id !== id);
    localStorage.setItem(getStorageKey(userId), JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting chat:', error);
  }
}

// Generate a short title from the first user message (max 3 words)
export function generateChatTitle(firstMessage: string): string {
  // Remove extra whitespace and extract first 3 words
  const cleaned = firstMessage.trim().replace(/\s+/g, ' ');
  
  // Split into words and take first 3
  const words = cleaned.split(' ');
  const titleWords = words.slice(0, 3);
  
  // Join the words and add ellipsis if there were more than 3 words
  const title = titleWords.join(' ');
  return words.length > 3 ? title + '...' : title;
}

// Generate an AI-powered title using the user's query (max 3 words)
export function generateAIChatTitle(userQuery: string): string {
  try {
    // Clean the query by removing extra whitespace
    const cleaned = userQuery.trim().replace(/\s+/g, ' ');
    
    // Remove question marks and other punctuation at the end
    const cleanQuery = cleaned.replace(/[?!.]+$/, '');
    
    // Split into words
    const words = cleanQuery.split(' ');
    
    // Remove common question words and take first 3 meaningful words
    const questionWords = ['what', 'how', 'why', 'when', 'where', 'who', 'is', 'are', 'do', 'does', 'can', 'could', 'would', 'should', 'will', 'the', 'a', 'an'];
    const meaningfulWords = words.filter(word => 
      !questionWords.includes(word.toLowerCase().replace(/[^a-zA-Z]/g, ''))
    );
    
    // Take first 3 meaningful words or first 3 words if not enough meaningful words
    const titleWords = meaningfulWords.length > 0 
      ? meaningfulWords.slice(0, 3)
      : words.slice(0, 3);
    
    // Clean and capitalize words
    const cleanWords = titleWords.map(word => {
      // Remove punctuation and capitalize first letter
      const cleanWord = word.replace(/[^a-zA-Z]/g, '');
      return cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();
    });
    
    let title = cleanWords.join(' ');
    
    // Ensure we have a title (fallback)
    if (!title) {
      title = 'Chat';
    }
    
    return title;
  } catch (error) {
    console.error('Error generating AI chat title:', error);
    // Fallback to simple title generation
    const words = userQuery.trim().split(' ');
    const titleWords = words.slice(0, 3);
    return titleWords.join(' ') || 'New Chat';
  }
}

// Generate an AI-powered title using an LLM to create a more meaningful title
export async function generateAIChatTitleWithLLM(firstUserMessage: string): Promise<string> {
  try {
    // Create a prompt for the AI to generate a concise, meaningful title
    const prompt = `Generate a concise, meaningful title (3-4 words) for a chat conversation based on this first message: "${firstUserMessage}"
    
    Rules:
    - Make it descriptive but concise
    - Use title case (capitalize first letter of each word)
    - No quotes or special characters
    - Focus on the main topic or intent
    - Keep it professional
    
    Examples:
    - "Python Programming Help"
    - "Math Problem Solving"
    - "Travel Itinerary Planning"
    - "Recipe Ideas"
    
    Title:`;

    // Try to call the Mistral AI model to generate a title
    try {
      const messages = [
        { role: 'user' as const, content: prompt }
      ];
      
      const response = await sendMistralChatMessage(messages, 'fast');
      const aiTitle = response.choices[0]?.message?.content?.trim();
      
      // Validate and clean the AI-generated title
      if (aiTitle && aiTitle.length > 0) {
        // Remove any quotes or special characters
        let cleanTitle = aiTitle.replace(/^["']|["']$/g, '').trim();
        
        // Ensure it's not too long (max 50 characters)
        if (cleanTitle.length > 50) {
          cleanTitle = cleanTitle.substring(0, 47) + '...';
        }
        
        // Ensure it's not empty
        if (cleanTitle.length > 0) {
          return cleanTitle;
        }
      }
    } catch (apiError) {
      // If API call fails, continue with fallback algorithm
      console.warn('AI title generation failed, using fallback algorithm:', apiError);
    }
    
    // Fallback to enhanced algorithm
    const cleaned = firstUserMessage.trim().replace(/\s+/g, ' ');
    
    // Remove question marks and other punctuation at the end
    const cleanQuery = cleaned.replace(/[?!.]+$/, '');
    
    // Split into words
    const words = cleanQuery.split(' ');
    
    // Remove common question words and take first 4 meaningful words
    const questionWords = ['what', 'how', 'why', 'when', 'where', 'who', 'is', 'are', 'do', 'does', 'can', 'could', 'would', 'should', 'will', 'the', 'a', 'an', 'to', 'for', 'of', 'in', 'on', 'at', 'by', 'with'];
    const meaningfulWords = words.filter(word => 
      !questionWords.includes(word.toLowerCase().replace(/[^a-zA-Z]/g, ''))
    );
    
    // Take first 4 meaningful words or first 4 words if not enough meaningful words
    const titleWords = meaningfulWords.length > 0 
      ? meaningfulWords.slice(0, 4)
      : words.slice(0, 4);
    
    // Clean and capitalize words
    const cleanWords = titleWords.map(word => {
      // Remove punctuation and capitalize first letter
      const cleanWord = word.replace(/[^a-zA-Z0-9]/g, '');
      return cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();
    });
    
    let title = cleanWords.join(' ');
    
    // Ensure we have a title (fallback)
    if (!title) {
      title = 'Chat';
    }
    
    return title;
  } catch (error) {
    console.error('Error generating AI chat title with LLM:', error);
    // Fallback to simple title generation
    return generateAIChatTitle(firstUserMessage);
  }
}

// Process file for AI consumption with OCR for images
export async function processFileForAI(file: File): Promise<string> {
  try {
    let content = '';
    
    // Handle different file types
    if (file.type.startsWith('image/')) {
      // For images, extract text using OCR
      content = await extractTextFromImage(file);
    } else if (file.type === 'application/pdf') {
      // For PDFs, we'll note that a PDF was attached
      content = `[PDF Document: ${file.name} (${(file.size / 1024).toFixed(2)} KB)]`;
    } else if (file.type.includes('spreadsheet') || file.name.endsWith('.csv') || file.name.endsWith('.xls') || file.name.endsWith('.xlsx')) {
      // For spreadsheets, note the file type
      content = `[Spreadsheet: ${file.name} (${(file.size / 1024).toFixed(2)} KB)]`;
    } else if (file.type.includes('document') || file.name.endsWith('.doc') || file.name.endsWith('.docx')) {
      // For documents, note the file type
      content = `[Document: ${file.name} (${(file.size / 1024).toFixed(2)} KB)]`;
    } else {
      // For text files, try to read the content
      const textContent = await readFileContent(file);
      content = `[File: ${file.name} (${(file.size / 1024).toFixed(2)} KB)]\n${textContent.substring(0, 2000)}`; // Limit to 2000 characters
      
      if (textContent.length > 2000) {
        content += '... (content truncated)';
      }
    }
    
    return content;
  } catch (error) {
    console.error('Error processing file for AI:', error);
    return `[Error reading file: ${file.name}]`;
  }
}

// Extract text from image using OCR
async function extractTextFromImage(file: File): Promise<string> {
  try {
    // Create a Tesseract worker with English language
    const worker = await createWorker('eng');
    
    // Process the image file
    const { data: { text } } = await worker.recognize(file);
    
    // Clean up the worker
    await worker.terminate();
    
    // Return formatted OCR result
    const cleanText = text.trim();
    if (cleanText) {
      return `[Image File: ${file.name}]
[File Size: ${(file.size / 1024).toFixed(2)} KB]
[Image Type: ${file.type}]
[OCR Extracted Text: ${cleanText.substring(0, 2000)}${cleanText.length > 2000 ? '... (truncated)' : ''}]`;
    } else {
      return `[Image File: ${file.name}]
[File Size: ${(file.size / 1024).toFixed(2)} KB]
[Image Type: ${file.type}]
[No text detected in image]`;
    }
  } catch (error) {
    console.error('OCR processing error:', error);
    return `[Image File: ${file.name}]
[File Size: ${(file.size / 1024).toFixed(2)} KB]
[Image Type: ${file.type}]
[OCR Error: Failed to extract text from image]`;
  }
}

// Read file content as text
function readFileContent(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      resolve(e.target?.result as string || '');
    };
    reader.onerror = (e) => {
      reject(new Error('Failed to read file'));
    };
    reader.readAsText(file);
  });
}

// Read file as base64
function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') {
        // Remove the data URL prefix (e.g., "data:image/png;base64,")
        const base64Data = result.split(',')[1] || result;
        resolve(base64Data);
      } else {
        reject(new Error('Failed to read file as base64'));
      }
    };
    reader.onerror = (e) => {
      reject(new Error('Failed to read file'));
    };
    reader.readAsDataURL(file);
  });
}

// Generate unique chat ID
export function generateChatId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
