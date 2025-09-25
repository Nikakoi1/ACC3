/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["accessibility", "clarity-over-complexity"]
 * @standards: ["wcag-aa-accessibility", "component-documentation"]
 * @last-updated: 2024-12-20
 */

"use client"

import * as React from "react"
import { 
  Bot, 
  Send, 
  Loader2, 
  MessageSquare, 
  X, 
  Trash2, 
  Download,
  Copy,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  Globe,
  Settings,
  ChevronRight,
  BookOpen
} from "lucide-react"
import { cn } from "@/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useContextualAI, type AIMessage } from "@/lib/hooks/useContextualAI"
import { useAIContext, type AIContextType } from "@/lib/contexts/AIContext"
import { useLanguageSettings } from "@/lib/hooks/useLanguageSettings"
import { LanguageToggle } from "@/components/ui/language-switcher"

interface AIPanelProps {
  isOpen?: boolean
  onClose?: () => void
  organizationId?: string
  className?: string
}

const AIPanel = React.forwardRef<HTMLDivElement, AIPanelProps>(
  ({ isOpen = true, onClose, organizationId, className }, ref) => {
    const [inputValue, setInputValue] = React.useState('')
    const [showSettings, setShowSettings] = React.useState(false)
    
    const scrollAreaRef = React.useRef<HTMLDivElement>(null)
    const inputRef = React.useRef<HTMLInputElement>(null)

    // AI Context Integration
    const { state: aiState } = useAIContext()
    const {
      isLoading,
      isStreaming,
      error,
      streamingResponse,
      conversationHistory,
      currentContext,
      sendMessage,
      askForHelp,
      explainConcept,
      getSuggestions,
      cancelRequest
    } = useContextualAI(organizationId)

    // Language Settings
    const { currentLanguage, setLanguage } = useLanguageSettings(organizationId)

    // Auto-focus input when panel opens
    React.useEffect(() => {
      if (isOpen && inputRef.current) {
        inputRef.current.focus()
      }
    }, [isOpen])

    // Scroll to bottom when new messages arrive
    React.useEffect(() => {
      if (scrollAreaRef.current) {
        scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
      }
    }, [conversationHistory, streamingResponse])

    const handleSendMessage = async () => {
      if (!inputValue.trim() || isLoading) return

      const message = inputValue.trim()
      setInputValue('')
      
      try {
        await sendMessage(message)
      } catch (error) {
        console.error('Failed to send message:', error)
      }
    }

    const copyMessage = (content: string) => {
      navigator.clipboard.writeText(content)
      // TODO: Add toast notification
    }

    const exportConversation = () => {
      const content = conversationHistory
        .map(msg => `${msg.role.toUpperCase()}: ${msg.content}`)
        .join('\n\n')
      
      const blob = new Blob([content], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ai-conversation-${Date.now()}.txt`
      a.click()
      URL.revokeObjectURL(url)
    }

    const handleKeyPress = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSendMessage()
      }
    }

    const handleQuickAction = (action: string) => {
      setInputValue(action)
      inputRef.current?.focus()
    }

    const contextualSuggestions = getSuggestions()

    if (!isOpen) return null

    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-col h-full bg-background border-l border-border",
          "w-80 md:w-96",
          className
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center space-x-2">
            <Bot className="h-5 w-5 text-primary" />
            <span className="font-semibold">AI Assistant</span>
            <span className="text-xs text-muted-foreground px-2 py-1 bg-accent rounded-full">
              {currentContext.replace('-', ' ')}
            </span>
          </div>
          <div className="flex items-center space-x-1">
            <LanguageToggle
              currentLanguage={currentLanguage}
              onLanguageChange={setLanguage}
              size="sm"
              className="h-8"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className="h-8 w-8 p-0"
              title="AI Settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={exportConversation}
              disabled={conversationHistory.length === 0}
              className="h-8 w-8 p-0"
              title="Export conversation"
            >
              <Download className="h-4 w-4" />
            </Button>
            {onClose && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 w-8 p-0"
                title="Close AI panel"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Context Info */}
        <div className="px-4 py-2 bg-muted/50 border-b border-border">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2">
              <BookOpen className="h-3 w-3" />
              <span>Context: {aiState.contextData.section || currentContext}</span>
            </div>
            <div className="flex items-center space-x-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => askForHelp()}
                className="h-6 px-2 text-xs"
                title="Get help with current context"
              >
                Help
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => explainConcept()}
                className="h-6 px-2 text-xs"
                title="Explain current concept"
              >
                Explain
              </Button>
            </div>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="px-4 py-2 bg-destructive/10 border-b border-border">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 p-4 overflow-y-auto" ref={scrollAreaRef}>
          {conversationHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <Bot className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {currentLanguage === 'ka' ? 'AI ასისტენტი მზადაა' : 'AI Assistant Ready'}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {currentLanguage === 'ka' 
                  ? `მკითხეთ ყველაფერი ${currentContext === 'general' ? 'ბუღალტრული' : currentContext} მონაცემების შესახებ`
                  : `Ask me anything about your ${currentContext === 'general' ? 'accounting' : currentContext} data.`
                }
              </p>
              <div className="grid grid-cols-1 gap-2 w-full max-w-xs">
                {contextualSuggestions.slice(0, 3).map((suggestion, index) => (
                  <Button 
                    key={index}
                    variant="outline" 
                    size="sm"
                    onClick={() => handleQuickAction(suggestion)}
                    className="text-left justify-start text-xs"
                  >
                    <MessageSquare className="h-3 w-3 mr-2" />
                    {suggestion.length > 25 ? `${suggestion.slice(0, 25)}...` : suggestion}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {conversationHistory.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    message.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                      message.role === 'user'
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    )}
                  >
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    
                    {/* Message actions */}
                    <div className="flex items-center justify-between mt-2 pt-1">
                      <span className="text-xs opacity-70">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                      <div className="flex items-center space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyMessage(message.content)}
                          className="h-5 w-5 p-0 opacity-70 hover:opacity-100"
                          title="Copy message"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                        {message.role === 'assistant' && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 w-5 p-0 opacity-70 hover:opacity-100"
                              title="Good response"
                            >
                              <ThumbsUp className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 w-5 p-0 opacity-70 hover:opacity-100"
                              title="Poor response"
                            >
                              <ThumbsDown className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Streaming response */}
              {isStreaming && streamingResponse && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] bg-muted text-foreground rounded-lg px-3 py-2 text-sm">
                    <div className="whitespace-pre-wrap">{streamingResponse}</div>
                    <div className="flex items-center mt-2">
                      <Loader2 className="h-3 w-3 animate-spin mr-2" />
                      <span className="text-xs opacity-70">Generating...</span>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Typing indicator */}
              {isLoading && !isStreaming && (
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground rounded-lg px-3 py-2 text-sm">
                    <div className="flex items-center space-x-1">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {currentLanguage === 'ka' ? 'AI ფიქრობს...' : 'AI is thinking...'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Contextual suggestions */}
        {conversationHistory.length > 0 && contextualSuggestions.length > 0 && (
          <div className="px-4 py-2 border-t border-border bg-muted/30">
            <div className="text-xs font-medium mb-2 text-muted-foreground">
              {currentLanguage === 'ka' ? 'შეგეძლოთ ასევე სცადოთ:' : 'You might also try:'}
            </div>
            <div className="flex flex-wrap gap-1">
              {contextualSuggestions.slice(0, 3).map((suggestion, index) => (
                <Button
                  key={index}
                  variant="ghost"
                  size="sm"
                  onClick={() => handleQuickAction(suggestion)}
                  className="h-6 px-2 text-xs"
                >
                  {suggestion.length > 20 ? `${suggestion.slice(0, 20)}...` : suggestion}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-border">
          <div className="flex space-x-2">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={currentLanguage === 'ka' 
                ? "მკითხეთ ყველაფერი ბუღალტრული მონაცემების შესახებ..."
                : "Ask me anything about your accounting data..."
              }
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isLoading}
              size="sm"
              className="px-3"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          
          {/* Cancel button during loading */}
          {(isLoading || isStreaming) && (
            <div className="flex justify-center mt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={cancelRequest}
                className="h-7 px-3 text-xs"
              >
                {currentLanguage === 'ka' ? 'გაუქმება' : 'Cancel'}
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }
)

AIPanel.displayName = "AIPanel"

export { AIPanel }
export type { AIPanelProps }