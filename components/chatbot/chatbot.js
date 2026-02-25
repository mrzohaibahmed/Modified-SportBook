"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/contexts/auth-context"

export function Chatbot() {
  const { user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([
    { type: "bot", text: "Hi! I'm here to help you with booking sports facilities. How can I assist you today?" },
  ])
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [conversationHistory, setConversationHistory] = useState([])
  const messagesEndRef = useRef(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return

    const userMessage = inputValue.trim()
    setInputValue("")
    setIsLoading(true)

    // Add user message to UI immediately
    const userMsg = { type: "user", text: userMessage }
    setMessages(prev => [...prev, userMsg])

    // Update conversation history for context
    const updatedHistory = [
      ...conversationHistory,
      { role: 'user', content: userMessage }
    ]

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userMessage,
          userId: user?.uid || null,
          conversationHistory: updatedHistory,
        }),
      })

      const data = await response.json()

      if (data.success) {
        // Format the response (replace \\n with actual line breaks)
        const formattedResponse = data.message.replace(/\\n/g, '\n')
        
        const botMsg = { type: "bot", text: formattedResponse }
        setMessages(prev => [...prev, botMsg])

        // Update conversation history
        setConversationHistory([
          ...updatedHistory,
          { role: 'assistant', content: formattedResponse }
        ])
      } else {
        const errorMsg = { type: "bot", text: data.message || "Sorry, I encountered an error. Please try again." }
        setMessages(prev => [...prev, errorMsg])
      }
    } catch (error) {
      console.error("Chatbot error:", error)
      const errorMsg = { type: "bot", text: "Sorry, I'm having trouble connecting. Please try again later." }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <>
      {/* Chatbot Toggle Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className="rounded-full w-14 h-14 bg-orange hover:bg-orange/90 text-white shadow-lg"
        >
          💬
        </Button>
      </div>

      {/* Chatbot Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-80 max-w-[calc(100vw-2rem)]">
          <Card className="shadow-2xl">
            <CardHeader className="bg-navy text-white rounded-t-lg">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">SportBook Assistant</CardTitle>
                <Button
                  onClick={() => setIsOpen(false)}
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/20"
                >
                  ✕
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="h-64 overflow-y-auto p-4 space-y-3">
                {messages.map((message, index) => (
                  <div key={index} className={`flex ${message.type === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[80%] p-3 rounded-lg text-sm whitespace-pre-wrap ${
                        message.type === "user" ? "bg-orange text-white" : "bg-muted-gray text-gray-800"
                      }`}
                    >
                      {message.text}
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-muted-gray text-gray-800 p-3 rounded-lg text-sm">
                      <span className="animate-pulse">Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
              <div className="p-4 border-t">
                <div className="flex gap-2">
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Type your message..."
                    onKeyPress={handleKeyPress}
                    disabled={isLoading}
                    className="flex-1"
                  />
                  <Button 
                    onClick={handleSendMessage} 
                    size="sm" 
                    className="bg-orange hover:bg-orange/90"
                    disabled={isLoading || !inputValue.trim()}
                  >
                    {isLoading ? "..." : "Send"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
