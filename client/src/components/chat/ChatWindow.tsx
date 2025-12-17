'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { FiSend } from 'react-icons/fi';
import api from '@/services/api';
import { getSocket } from '@/services/socket';
import { RootState } from '@/store/store';
import { Input } from '../Input';
import { Button } from '../Button';

interface ChatWindowProps {
  conversation: any;
}

export default function ChatWindow({ conversation }: ChatWindowProps) {
  const [newMessage, setNewMessage] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const { user } = useSelector((state: RootState) => state.auth);
  const socket = getSocket();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Fetch messages
  const { data: fetchedMessages, isLoading } = useQuery({
    queryKey: ['messages', conversation._id],
    queryFn: async () => {
      const res = await api.get(`/message/${conversation._id}`);
      return res.data;
    },
  });

  // Sync messages state with fetched data
  useEffect(() => {
    if (fetchedMessages) {
      setMessages(fetchedMessages);
      scrollToBottom();
    }
  }, [fetchedMessages]);

  // Socket connection
  useEffect(() => {
    if (!user) return;

    socket.connect();
    socket.emit('setup', user);
    socket.emit('join chat', conversation._id);

    const handleMessageReceived = (newMessageReceived: any) => {
      if (
        !conversation ||
        conversation._id !== newMessageReceived.conversation._id
      ) {
        // Give notification
      } else {
        setMessages((prev) => [...prev, newMessageReceived]);
        scrollToBottom();
      }
    };

    socket.on('message received', handleMessageReceived);

    return () => {
      socket.off('message received', handleMessageReceived);
    };
  }, [conversation._id, user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await api.post('/message', {
        content,
        chatId: conversation._id,
      });
      return res.data;
    },
    onSuccess: (data) => {
      socket.emit('new message', data);
      setMessages((prev) => [...prev, data]);
      setNewMessage('');
      queryClient.invalidateQueries({ queryKey: ['conversations'] }); // Update last message in sidebar
      scrollToBottom();
    },
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim()) {
      sendMessageMutation.mutate(newMessage);
    }
  };

  const getSenderName = (sender: any) => {
    return sender._id === user?._id ? 'You' : sender.username;
  };

  return (
    <div className="flex h-full flex-1 flex-col bg-gray-50">
      {/* Header */}
      <div className="border-b bg-white px-6 py-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-800">
          {conversation.isGroup
            ? conversation.groupName
            : conversation.participants.find((p: any) => p._id !== user?._id)
                ?.username}
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-gray-500">
            Loading messages...
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((m: any, i: number) => {
              const isMyMessage = m.sender._id === user?._id;
              return (
                <div
                  key={m._id || i}
                  className={`flex ${
                    isMyMessage ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg px-4 py-2 shadow-sm ${
                      isMyMessage
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-900'
                    }`}
                  >
                    {!isMyMessage && (
                      <p className="mb-1 text-xs font-bold text-gray-500">
                        {m.sender.username}
                      </p>
                    )}
                    <p className="text-sm">{m.content}</p>
                    <p
                      className={`mt-1 text-right text-xs ${
                        isMyMessage ? 'text-blue-200' : 'text-gray-400'
                      }`}
                    >
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t bg-white p-4">
        <form onSubmit={handleSend} className="flex gap-4">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
            className="flex-1"
          />
          <Button type="submit" isLoading={sendMessageMutation.isPending}>
            <FiSend className="mr-2" /> Send
          </Button>
        </form>
      </div>
    </div>
  );
}
