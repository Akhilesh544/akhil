import React, { useState } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Card } from './ui/card';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function ChatInterface() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    // Add user message to chat
    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081';

      // include location and geoData from localStorage as a single instructive system message
      const location = (() => { try { return localStorage.getItem('location') || null } catch(e){ return null } })();
      const geoData = (() => { try { const v = localStorage.getItem('geoData'); return v ? JSON.parse(v) : null } catch(e){ return null } })();

      const systemMessages = [] as {role:string, content:string}[];
      // Build a clear system instruction so the model must use the provided context
      if (location || geoData) {
        const parts: string[] = [];
        if (location) parts.push(`Location: ${location}`);
        if (geoData) parts.push(`GeoData: ${JSON.stringify(geoData)}`);
        const systemContent = `You are an expert renewable energy assistant. Use the following location-specific context when answering user questions and tailor recommendations accordingly: ${parts.join('; ')}. If a value is missing, ask the user for the missing information.`;
        systemMessages.push({ role: 'system', content: systemContent });
      } else {
        // no context available — instruct the model to ask for location and geo data
        systemMessages.push({ role: 'system', content: 'You are an expert renewable energy assistant. The user has not provided location or geo data. Ask the user to provide their location (city/pincode or coordinates) and fetch geo data before making location-specific recommendations.' });
      }

      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-20b',
          messages: [
            ...systemMessages,
            ...[...messages, userMessage].map(({ role, content }) => ({ role, content }))
          ]
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Request failed with status ${response.status}`);
      }

      const data = await response.json();
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.choices[0].message.content,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error:', error);
      // Add error message to chat
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Sorry, there was an error processing your request.' },
      ]);
    }

    setIsLoading(false);
    setInput('');
  };

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="space-y-4">
        {messages.map((message, index) => (
          <Card key={index} className="p-4">
            <p className="font-semibold">{message.role === 'user' ? 'You:' : 'Assistant:'}</p>
            <p className="mt-2 whitespace-pre-wrap">{message.content}</p>
          </Card>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col space-y-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message here..."
          rows={4}
          className="resize-none"
        />
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Sending...' : 'Send Message'}
        </Button>
      </form>
    </div>
  );
}