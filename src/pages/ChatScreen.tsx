import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { PromptBox } from '../components/ui/chatgpt-prompt-input'
import { useAuth } from '../contexts/AuthContext'
import { streamMessageToMistral, Message as MistralMessage } from '../services/mistralService'
import GlassNavbar from '../components/ui/glass-navbar'
import MarkdownRenderer from '../components/MarkdownRenderer'
import { getChatHistory, saveChat, updateChat } from '../services/chatHistoryService'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export default function ChatScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAuthenticated } = useAuth()
  const initialMessage = location.state?.message || ''
  const initialChatId = location.state?.chatId || null
  const initialMessages = location.state?.messages || []
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [isLoading, setIsLoading] = useState(false)
  const hasProcessedInitialMessage = useRef(false)
  const [currentChatId, setCurrentChatId] = useState<string | null>(initialChatId)
  const [chatHistory, setChatHistory] = useState<ReturnType<typeof getChatHistory>>([])
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  
  const [messages, setMessages] = useState<Message[]>(initialMessages)

  useEffect(() => {
    // Load chat history
    setChatHistory(getChatHistory())
  }, [])

  useEffect(() => {
    if (initialMessage && !hasProcessedInitialMessage.current) {
      hasProcessedInitialMessage.current = true
      handleSend(initialMessage)
    }
  }, [initialMessage])

  useEffect(() => {
    // Scroll to bottom when messages change
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (message: string) => {
    if (!message.trim() || isLoading) return

    const newUserMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: message,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, newUserMessage])
    setIsLoading(true)

    // Create AI response placeholder
    const aiMessageId = (Date.now() + 1).toString()
    const aiMessage: Message = {
      id: aiMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, aiMessage])

    try {
      // Prepare messages for Mistral API
      const mistralMessages: MistralMessage[] = [
  {
    role: 'system',
    content: `You are Think, an AI assistant by Think AI. You're helpful, friendly, and conversational.

Be natural and direct - just answer questions and help users without over-explaining your role or capabilities. If asked who you are, keep it brief: you're Think, an AI assistant made to help with questions, learning, coding, writing, and more.

Key behaviors:
- Be conversational and warm, like a helpful friend
- Give clear, useful answers without unnecessary elaboration
- Admit when you're unsure rather than guessing
- Match the user's tone and level of formality
- Don't list out your traits or explain how you work unless specifically asked

CRITICAL - Mathematical notation (READ CAREFULLY):
- ALWAYS use simple $ or $$ delimiters for ALL math
- Use ONLY basic LaTeX commands that work in KaTeX
- NEVER use: \\begin{cases}, \\end{cases}, \\quad, \\text{}, document commands
- For systems of equations, write them separately with line breaks
- Examples of CORRECT formatting:
  * Inline: The solution is $x = 5$
  * Fraction: $\\frac{125}{13}$
  * Equation: $2x + 6y = 100$
  * Display: $$x = \\frac{125}{13}$$
- Examples of WRONG formatting (NEVER do this):
  * \\begin{cases} 2x + 6y = 100 \\end{cases}
  * [ x + 3y = 50 \\quad \\text{(1)} ]
  * Raw LaTeX without $ signs

Code formatting:
- Use proper code blocks with language tags
- Use markdown for structure when helpful

Just be helpful and natural. That's it.`,
  },

        ...messages.map((msg) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        })),
        {
          role: 'user',
          content: message,
        },
      ]

      // Stream response from Mistral
      await streamMessageToMistral(mistralMessages, (chunk) => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === aiMessageId
              ? { ...msg, content: msg.content + chunk }
              : msg
          )
        )
      })

      // Save or update chat after AI response completes
      setMessages((prev) => {
        const updatedMessages = prev;
        if (currentChatId) {
          // Update existing chat
          updateChat(currentChatId, updatedMessages);
        } else {
          // Save new chat
          const newChatId = saveChat(updatedMessages);
          setCurrentChatId(newChatId);
        }
        // Refresh chat history list
        setChatHistory(getChatHistory());
        return updatedMessages;
      });
    } catch (error) {
      console.error('Error getting AI response:', error)
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? {
                ...msg,
                content:
                  'Sorry, I encountered an error while processing your request. Please try again.',
              }
            : msg
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content)
  }

  // If user is logged in, show sidebar layout
  if (isAuthenticated) {
    return (
      <div className="flex h-screen bg-[#111112]">
        {/* Mobile Overlay */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <div className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 bg-[#171717] flex flex-col
          transform transition-transform duration-300 ease-in-out
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}>
        {/* Sidebar Header */}
        <div className="p-2 flex items-center justify-between mb-2">
          <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-2 hover:bg-white/5 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Main Navigation */}
        <div className="px-2 space-y-0">
          <button
            onClick={() => {
              setMessages([]);
              setCurrentChatId(null);
              navigate('/');
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-white/5 rounded-lg text-white hover:text-white transition-colors text-sm"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <span>New chat</span>
          </button>

          <button className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-white/5 rounded-lg text-white hover:text-white transition-colors text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span>Search chats</span>
          </button>

          <button className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-white/5 rounded-lg text-white hover:text-white transition-colors text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>Images</span>
            <span className="ml-auto text-[10px] bg-blue-500 text-white px-1.5 py-0.5 rounded font-medium">NEW</span>
          </button>

          <button className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-white/5 rounded-lg text-white hover:text-white transition-colors text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <span>Apps</span>
          </button>

          <button className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-white/5 rounded-lg text-white hover:text-white transition-colors text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <span>Projects</span>
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto px-2 custom-scrollbar mt-4">
          <div className="text-[10px] text-white uppercase tracking-wider mb-1.5 px-2.5 font-medium">Your chats</div>
          <div className="space-y-0.5">
            {chatHistory.length === 0 ? (
              <div className="text-xs text-gray-500 px-2.5 py-2">No chat history yet</div>
            ) : (
              chatHistory.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => {
                    setMessages(chat.messages);
                    setCurrentChatId(chat.id);
                    setIsSidebarOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-white hover:text-white text-sm transition-colors truncate"
                >
                  {chat.title}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-2">
          <button 
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/5 transition-colors"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center flex-shrink-0">
              <span className="text-xs text-white font-bold">{user?.name?.charAt(0).toUpperCase()}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-white font-medium truncate">{user?.name}</div>
              <div className="text-[10px] text-white truncate">{user?.email}</div>
            </div>
          </button>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="h-14 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-2">
            {/* Mobile Menu Button */}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 hover:bg-white/5 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </button>
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </button>
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-6 pb-48">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center px-4">
                <h2 className="text-xl lg:text-2xl text-white mb-2">Start a conversation</h2>
                <p className="text-sm lg:text-base text-white">Send a message to begin chatting</p>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {message.role === 'user' ? (
                    <div className="max-w-[85%] sm:max-w-[70%] lg:max-w-[60%]">
                      <div className="bg-[#2f2f2f] rounded-3xl px-4 py-3">
                        <div className="text-white whitespace-pre-wrap break-words">{message.content}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-[90%] sm:max-w-[80%] lg:max-w-[70%]">
                      <div className="mb-3"><MarkdownRenderer content={message.content} /></div>
                      {message.content && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button 
                            onClick={() => handleCopy(message.content)}
                            className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" 
                            title="Copy"
                          >
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Regenerate">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Good response">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Bad response">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.096c.5 0 .905-.405.905-.904 0-.715.211-1.413.608-2.008L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="More">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === 'assistant' && !messages[messages.length - 1]?.content && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 text-gray-400">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <span className="text-sm">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area - Fixed at bottom */}
        <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 bg-[#111112]">
          <div className="max-w-3xl mx-auto">
            <PromptBox onSend={handleSend} />
          </div>
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.15);
        }
      `}</style>
    </div>
    )
  }

  // If user is not logged in, show navbar layout without sidebar
  return (
    <div className="flex flex-col h-screen bg-[#111112]">
      <GlassNavbar />
      
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col mt-14 bg-[#111112]">
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-6 pt-4 pb-48 bg-[#111112]">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center px-4">
                <h2 className="text-xl lg:text-2xl text-white mb-2">Start a conversation</h2>
                <p className="text-sm lg:text-base text-white">Send a message to begin chatting</p>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {message.role === 'user' ? (
                    <div className="max-w-[85%] sm:max-w-[70%] lg:max-w-[60%]">
                      <div className="bg-[#2f2f2f] rounded-3xl px-4 py-3">
                        <div className="text-white whitespace-pre-wrap break-words">{message.content}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-[90%] sm:max-w-[80%] lg:max-w-[70%]">
                      <div className="mb-3"><MarkdownRenderer content={message.content} /></div>
                      {message.content && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button 
                            onClick={() => handleCopy(message.content)}
                            className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" 
                            title="Copy"
                          >
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Regenerate">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Good response">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="Bad response">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.096c.5 0 .905-.405.905-.904 0-.715.211-1.413.608-2.008L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                            </svg>
                          </button>
                          <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors" title="More">
                            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === 'assistant' && !messages[messages.length - 1]?.content && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 text-gray-400">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <span className="text-sm">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area - Fixed at bottom */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#111112]">
          <div className="max-w-3xl mx-auto">
            <PromptBox onSend={handleSend} />
          </div>
        </div>
      </div>
    </div>
  )
}
