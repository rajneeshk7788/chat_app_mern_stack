'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMessageSquare, FiUsers, FiSearch, FiLogOut } from 'react-icons/fi';
import api from '@/services/api';
import { Input } from '../Input';
import { RootState } from '@/store/store';

interface SidebarProps {
  onSelectConversation: (conversation: any) => void;
  selectedConversationId?: string;
}

export default function Sidebar({ onSelectConversation, selectedConversationId }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<'conversations' | 'users'>('conversations');
  const [search, setSearch] = useState('');
  const { user } = useSelector((state: RootState) => state.auth);
  const queryClient = useQueryClient();

  const { data: conversations, isLoading: loadingConversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get('/chat');
      return res.data;
    },
  });

  const { data: users, isLoading: loadingUsers } = useQuery({
    queryKey: ['users', search],
    queryFn: async () => {
      const res = await api.get(`/auth/users?search=${search}`);
      return res.data;
    },
    enabled: activeTab === 'users',
  });

  const createChatMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await api.post('/chat', { userId });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onSelectConversation(data);
      setActiveTab('conversations');
    },
  });

  const getConversationName = (conv: any) => {
    if (conv.isGroup) return conv.groupName;
    const other = conv.participants.find((p: any) => p._id !== user?._id);
    return other?.username || 'Unknown User';
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  };

  return (
    <div className="flex h-full w-80 flex-col border-r bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-4">
        <h1 className="text-xl font-bold text-gray-800">Tree Chat</h1>
        <button onClick={handleLogout} className="text-gray-500 hover:text-red-500">
          <FiLogOut size={20} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        <button
          className={`flex-1 py-3 text-sm font-medium ${
            activeTab === 'conversations'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('conversations')}
        >
          <div className="flex items-center justify-center gap-2">
            <FiMessageSquare /> Chats
          </div>
        </button>
        <button
          className={`flex-1 py-3 text-sm font-medium ${
            activeTab === 'users'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('users')}
        >
          <div className="flex items-center justify-center gap-2">
            <FiUsers /> Users
          </div>
        </button>
      </div>

      {/* Search */}
      {activeTab === 'users' && (
        <div className="p-4 border-b">
          <div className="relative">
            <FiSearch className="absolute left-3 top-3 text-gray-400" />
            <Input
              placeholder="Search users..."
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'conversations' ? (
            <motion.div
              key="conversations"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
            >
              {loadingConversations ? (
                <div className="p-4 text-center text-gray-500">Loading chats...</div>
              ) : conversations?.length === 0 ? (
                <div className="p-4 text-center text-gray-500">No conversations yet</div>
              ) : (
                conversations?.map((conv: any) => (
                  <div
                    key={conv._id}
                    onClick={() => onSelectConversation(conv)}
                    className={`cursor-pointer px-4 py-3 hover:bg-gray-50 ${
                      selectedConversationId === conv._id ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold">
                        {getConversationName(conv)[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <h3 className="truncate font-medium text-gray-900">
                          {getConversationName(conv)}
                        </h3>
                        <p className="truncate text-sm text-gray-500">
                          {conv.lastMessage?.content || 'No messages yet'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          ) : (
            <motion.div
              key="users"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              {loadingUsers ? (
                <div className="p-4 text-center text-gray-500">Loading users...</div>
              ) : (
                users?.map((u: any) => (
                  <div
                    key={u._id}
                    onClick={() => createChatMutation.mutate(u._id)}
                    className="cursor-pointer px-4 py-3 hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-600 font-bold">
                        {u.username[0]?.toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-medium text-gray-900">{u.username}</h3>
                        <p className="text-sm text-gray-500">{u.email}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
