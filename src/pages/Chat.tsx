import React from 'react';
import { ChatInterface } from '@/components/ChatInterface';

const Chat = () => {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8 text-center">AI Chat Assistant</h1>
      <ChatInterface />
    </div>
  );
};

export default Chat;