interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatHistory {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const STORAGE_KEY = 'think_chat_history';

export function getChatHistory(): ChatHistory[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const parsed = JSON.parse(stored);
    return parsed.map((chat: any) => ({
      ...chat,
      createdAt: new Date(chat.createdAt),
      updatedAt: new Date(chat.updatedAt),
      messages: chat.messages.map((msg: any) => ({
        ...msg,
        timestamp: new Date(msg.timestamp),
      })),
    }));
  } catch (error) {
    console.error('Error loading chat history:', error);
    return [];
  }
}

export function saveChat(messages: ChatMessage[]): string {
  try {
    const history = getChatHistory();
    const chatId = Date.now().toString();
    
    // Generate title from first user message
    const firstUserMessage = messages.find(m => m.role === 'user');
    const title = firstUserMessage 
      ? firstUserMessage.content.slice(0, 50) + (firstUserMessage.content.length > 50 ? '...' : '')
      : 'New Chat';
    
    const newChat: ChatHistory = {
      id: chatId,
      title,
      messages,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    history.unshift(newChat); // Add to beginning
    
    // Keep only last 50 chats
    const trimmedHistory = history.slice(0, 50);
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedHistory));
    return chatId;
  } catch (error) {
    console.error('Error saving chat:', error);
    return '';
  }
}

export function updateChat(chatId: string, messages: ChatMessage[]) {
  try {
    const history = getChatHistory();
    const chatIndex = history.findIndex(c => c.id === chatId);
    
    if (chatIndex !== -1) {
      history[chatIndex].messages = messages;
      history[chatIndex].updatedAt = new Date();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    }
  } catch (error) {
    console.error('Error updating chat:', error);
  }
}

export function deleteChat(chatId: string) {
  try {
    const history = getChatHistory();
    const filtered = history.filter(c => c.id !== chatId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting chat:', error);
  }
}

export function getChat(chatId: string): ChatHistory | null {
  const history = getChatHistory();
  return history.find(c => c.id === chatId) || null;
}
