import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import foregroundImage from './assets/foreground-image.png'
import { PromptBox } from './components/ui/chatgpt-prompt-input'
import GlassNavbar from './components/ui/glass-navbar'
import { streamMessageToMistral, Message as MistralMessage } from './services/mistralService'
import MarkdownRenderer from './components/MarkdownRenderer'
import { getChatHistory } from './services/chatHistoryService'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

// Define all possible suggestions
const allSuggestions = [
  { icon: '🎮', text: 'Clone Youtube' },
  { icon: '💰', text: 'Budget Planner' },
  { icon: '✍️', text: 'AI Pen' },
  { icon: '✨', text: 'Surprise Me' },
  { icon: '🎨', text: 'Design a Logo' },
  { icon: '📊', text: 'Analyze Data' },
  { icon: '🎵', text: 'Music Playlist' },
  { icon: '🍳', text: 'Recipe Ideas' },
  { icon: '💪', text: 'Workout Plan' },
  { icon: '📚', text: 'Book Summary' },
  { icon: '🌍', text: 'Travel Guide' },
  { icon: '🎯', text: 'Goal Tracker' },
  { icon: '🧠', text: 'Brain Teaser' },
  { icon: '📝', text: 'Write a Story' },
  { icon: '🔬', text: 'Science Facts' },
  { icon: '🎬', text: 'Movie Script' },
]

function App() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const [currentSuggestions, setCurrentSuggestions] = useState<typeof allSuggestions>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [chatHistory, setChatHistory] = useState<ReturnType<typeof getChatHistory>>([])

  useEffect(() => {
    // Enable dark mode for the component
    document.documentElement.classList.add('dark')
    // Load chat history
    setChatHistory(getChatHistory())
  }, [])

  useEffect(() => {
    // Function to get 4 random suggestions
    const getRandomSuggestions = () => {
      const shuffled = [...allSuggestions].sort(() => Math.random() - 0.5)
      return shuffled.slice(0, 4)
    }

    // Set initial suggestions
    setCurrentSuggestions(getRandomSuggestions())

    // Change suggestions every minute (60000ms)
    const interval = setInterval(() => {
      setCurrentSuggestions(getRandomSuggestions())
    }, 60000)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    // Scroll to bottom when messages change
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSendMessage = async (message: string) => {
    if (isAuthenticated) {
      // If logged in, navigate to chat screen
      navigate('/chat', { state: { message } })
      return
    }

    // If not logged in, handle chat on homepage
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
        {/* Sidebar */}
        <div className="w-64 bg-[#171717] flex flex-col">
          {/* Sidebar Header */}
          <div className="p-2 flex items-center justify-between mb-2">
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
              </svg>
            </button>
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {/* Main Navigation */}
          <div className="px-2 space-y-0">
            <button
              onClick={() => navigate('/')}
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
                    onClick={() => navigate('/chat', { state: { chatId: chat.id, messages: chat.messages } })}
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

        {/* Main Content Area */}
        <div className="flex-1 flex items-center justify-center relative -mt-20">
          <div className="w-full max-w-4xl px-4 relative z-10 flex flex-col items-center">
            <h1 
              className="text-6xl font-bold mb-12"
              style={{ 
                backgroundImage: 'linear-gradient(90deg, #C2F2CF 0%, #F7F7F7 50%, #C2F2CF 100%)',
                backgroundSize: '200% 100%',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                color: 'transparent',
                animation: 'gradient-shift 3s ease infinite',
                filter: 'drop-shadow(0 0 20px rgba(255, 255, 255, 0.1)) drop-shadow(0 0 30px rgba(255, 255, 255, 0.1)) drop-shadow(0 0 40px rgba(255, 255, 255, 0.1))',
              }}
            >
              Let's Think.
            </h1>
            <div className="w-full">
              <PromptBox onSend={handleSendMessage} />
              
              {/* Suggestion buttons */}
              <div className="flex items-center justify-center gap-3 mt-4 flex-wrap">
                {currentSuggestions.map((suggestion, index) => (
                  <button 
                    key={`${suggestion.text}-${index}`}
                    onClick={() => handleSendMessage(suggestion.text)}
                    className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-full text-gray-400 hover:text-gray-300 text-sm transition-all duration-300 ease-in-out"
                  >
                    <span className="text-base">{suggestion.icon}</span>
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {/* Foreground image */}
          <img 
            src={foregroundImage} 
            alt="Foreground" 
            className="absolute inset-0 w-full h-full object-cover pointer-events-none z-20"
            style={{ opacity: 0.1 }}
          />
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

  // If user is not logged in, show navbar layout with chat
  return (
    <div className="flex flex-col h-screen bg-[#111112]">
      <GlassNavbar />
      
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col mt-14 bg-[#111112]">
        {messages.length === 0 ? (
          // Show welcome screen when no messages
          <div className="flex-1 flex items-center justify-center relative -mt-32 pt-14">
            <div className="w-full max-w-4xl px-4 relative z-10 flex flex-col items-center">
              <h1 
                className="text-6xl font-bold mb-12"
                style={{ 
                  backgroundImage: 'linear-gradient(90deg, #C2F2CF 0%, #F7F7F7 50%, #C2F2CF 100%)',
                  backgroundSize: '200% 100%',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  color: 'transparent',
                  animation: 'gradient-shift 3s ease infinite',
                  filter: 'drop-shadow(0 0 20px rgba(255, 255, 255, 0.1)) drop-shadow(0 0 30px rgba(255, 255, 255, 0.1)) drop-shadow(0 0 40px rgba(255, 255, 255, 0.1))',
                }}
              >
                Let's Think.
              </h1>
              <div className="w-full">
                <PromptBox onSend={handleSendMessage} />
                
                {/* Suggestion buttons */}
                <div className="flex items-center justify-center gap-3 mt-4 flex-wrap">
                  {currentSuggestions.map((suggestion, index) => (
                    <button 
                      key={`${suggestion.text}-${index}`}
                      onClick={() => handleSendMessage(suggestion.text)}
                      className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-full text-gray-400 hover:text-gray-300 text-sm transition-all duration-300 ease-in-out"
                    >
                      <span className="text-base">{suggestion.icon}</span>
                      {suggestion.text}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Foreground image */}
            <img 
              src={foregroundImage} 
              alt="Foreground" 
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-20"
              style={{ opacity: 0.1 }}
            />
          </div>
        ) : (
          // Show chat messages
          <>
            <div className="flex-1 overflow-y-auto px-6 py-6 pt-4 pb-48 bg-[#111112]">
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((message) => (
                  <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {message.role === 'user' ? (
                      <div className="max-w-[60%]">
                        <div className="bg-[#2f2f2f] rounded-3xl px-4 py-3">
                          <div className="text-white whitespace-pre-wrap">{message.content}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-[70%]">
                        <div className="mb-3"><MarkdownRenderer content={message.content} /></div>
                        {message.content && (
                          <div className="flex items-center gap-2">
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
            </div>
            
            {/* Input Area - Fixed at bottom */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#111112]">
              <div className="max-w-3xl mx-auto">
                <PromptBox onSend={handleSendMessage} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default App
