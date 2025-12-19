'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMessageSquare, FiUsers, FiSearch, FiLogOut, FiUserPlus, FiX } from 'react-icons/fi';
import api from '@/services/api';
import { Input } from '../Input';
import { RootState } from '@/store/store';
import { Button } from '../Button';

interface SidebarProps {
  onSelectConversation: (conversation: any) => void;
  selectedConversationId?: string;
}

export default function Sidebar({ onSelectConversation, selectedConversationId }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<'conversations' | 'users'>('conversations');
  const [search, setSearch] = useState('');
  const [showQuickChat, setShowQuickChat] = useState(false);
  const [firstUserId, setFirstUserId] = useState('');
  const [secondUserId, setSecondUserId] = useState('');
  const [directChatId, setDirectChatId] = useState('');
  const { user } = useSelector((state: RootState) => state.auth);
  const queryClient = useQueryClient();

  const { data: conversations, isLoading: loadingConversations, error: conversationsError } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get('/chat');
      return res.data;
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const { data: users, isLoading: loadingUsers, error: usersError } = useQuery({
    queryKey: ['users', search],
    queryFn: async () => {
      const res = await api.get(`/auth/users?search=${search}`);
      return res.data;
    },
    enabled: activeTab === 'users' || showQuickChat,
    retry: 1,
    refetchOnWindowFocus: false,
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
      setDirectChatId('');
    },
  });

  const handleDirectChat = () => {
    if (directChatId.trim()) {
      createChatMutation.mutate(directChatId.trim());
    }
  };

  const createQuickChatMutation = useMutation({
    mutationFn: async ({ firstUserId, secondUserId }: { firstUserId: string; secondUserId: string }) => {
      // First, create a chat with the first user
      const res1 = await api.post('/chat', { userId: firstUserId });
      const conversation = res1.data;
      
      // If second user is different, we need to check if they're already in the conversation
      // For now, we'll just create/access the chat with the second user
      // Note: This assumes the API handles 1-on-1 chats. For group chats, you'd need a different endpoint
      if (secondUserId && secondUserId !== firstUserId) {
        // In a real scenario, you might want to create a group chat or handle this differently
        // For now, we'll just use the first user's conversation
        return conversation;
      }
      return conversation;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onSelectConversation(data);
      setActiveTab('conversations');
      setShowQuickChat(false);
      setFirstUserId('');
      setSecondUserId('');
    },
  });

  const handleQuickChat = () => {
    if (firstUserId) {
      createQuickChatMutation.mutate({ firstUserId, secondUserId: secondUserId || firstUserId });
    }
  };

  const getConversationName = (conv: any) => {
    if (conv.isGroup) return conv.groupName;
    const other = conv.participants.find((p: any) => p._id !== user?._id);
    return other?.username || 'Unknown User';
  };

  const getInitials = (name: string) => {
    return name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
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
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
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
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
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

      {/* Quick Chat Button */}
      <div className="border-b p-3">
        <button
          onClick={() => setShowQuickChat(!showQuickChat)}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2.5 text-sm font-medium text-white shadow-md hover:from-blue-700 hover:to-blue-800 transition-all"
        >
          <FiUserPlus size={18} />
          Quick Chat
        </button>
      </div>

      {/* Quick Chat Modal */}
      {showQuickChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="w-11/12 max-w-md rounded-lg bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">Start Quick Chat</h3>
              <button
                onClick={() => {
                  setShowQuickChat(false);
                  setFirstUserId('');
                  setSecondUserId('');
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <FiX size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Select First User
                </label>
                {loadingUsers ? (
                  <div className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-500">
                    Loading users...
                  </div>
                ) : (
                  <select
                    value={firstUserId}
                    onChange={(e) => setFirstUserId(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">Choose a user...</option>
                    {users && users.length > 0 ? (
                      users
                        .filter((u: any) => u._id !== user?._id)
                        .map((u: any) => (
                          <option key={u._id} value={u._id}>
                            {u.username} ({u.email})
                          </option>
                        ))
                    ) : (
                      <option value="" disabled>No users available</option>
                    )}
                  </select>
                )}
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Select Second User (Optional)
                </label>
                {loadingUsers ? (
                  <div className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-500">
                    Loading users...
                  </div>
                ) : (
                  <select
                    value={secondUserId}
                    onChange={(e) => setSecondUserId(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    disabled={!firstUserId}
                  >
                    <option value="">Same as first user</option>
                    {users && users.length > 0 ? (
                      users
                        .filter((u: any) => u._id !== user?._id && u._id !== firstUserId)
                        .map((u: any) => (
                          <option key={u._id} value={u._id}>
                            {u.username} ({u.email})
                          </option>
                        ))
                    ) : (
                      <option value="" disabled>No other users available</option>
                    )}
                  </select>
                )}
              </div>
              <Button
                onClick={handleQuickChat}
                isLoading={createQuickChatMutation.isPending}
                disabled={!firstUserId}
                className="w-full"
              >
                Start Chat
              </Button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Search */}
      {activeTab === 'users' && (
        <div className="p-4 border-b space-y-3">
          <div className="relative">
            <FiSearch className="absolute left-3 top-3 text-gray-400" />
            <Input
              placeholder="Search by name, email, or user ID..."
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          
          {/* Direct Chat by ID */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-700">Or chat directly by User ID:</p>
            <div className="flex gap-2">
              <Input
                placeholder="Enter User ID"
                className="flex-1 text-sm"
                value={directChatId}
                onChange={(e) => setDirectChatId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleDirectChat();
                  }
                }}
              />
              <Button
                onClick={handleDirectChat}
                disabled={!directChatId.trim() || createChatMutation.isPending}
                isLoading={createChatMutation.isPending}
                className="px-3 text-xs"
              >
                Chat
              </Button>
            </div>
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
              ) : conversationsError ? (
                <div className="p-4 text-center text-red-500">
                  <p>Error loading conversations</p>
                  <p className="text-xs mt-1">Please try refreshing the page</p>
                </div>
              ) : conversations?.length === 0 ? (
                <div className="p-4 text-center text-gray-500">No conversations yet</div>
              ) : (
                conversations?.map((conv: any) => (
                  <div
                    key={conv._id}
                    onClick={() => onSelectConversation(conv)}
                    className={`cursor-pointer px-4 py-3 transition-colors hover:bg-gray-50 ${
                      selectedConversationId === conv._id
                        ? 'bg-blue-50 border-l-4 border-blue-500'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white font-bold shadow-md">
                        {getInitials(getConversationName(conv))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="truncate font-semibold text-gray-900">
                          {getConversationName(conv)}
                        </h3>
                        <p className="truncate text-sm text-gray-500">
                          {conv.lastMessage?.content || 'No messages yet'}
                        </p>
                        {conv.lastMessage && (
                          <p className="mt-1 text-xs text-gray-400">
                            {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        )}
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
              ) : usersError ? (
                <div className="p-4 text-center text-red-500">
                  <p>Error loading users</p>
                  <p className="text-xs mt-1">Please try refreshing the page</p>
                </div>
              ) : users && users.length > 0 ? (
                users
                  .filter((u: any) => u._id !== user?._id)
                  .map((u: any) => (
                    <div
                      key={u._id}
                      onClick={() => createChatMutation.mutate(u._id)}
                      className="cursor-pointer px-4 py-3 transition-colors hover:bg-gray-50 active:bg-gray-100"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-green-600 text-white font-bold shadow-md">
                          {getInitials(u.username)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="truncate font-semibold text-gray-900">
                            {u.username}
                          </h3>
                          <p className="truncate text-sm text-gray-500">{u.email}</p>
                        </div>
                        <div className="flex-shrink-0">
                          <FiMessageSquare className="text-gray-400" size={18} />
                        </div>
                      </div>
                    </div>
                  ))
              ) : (
                <div className="p-4 text-center text-gray-500">No users found</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
