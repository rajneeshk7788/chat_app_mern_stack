'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { FiSend, FiMoreVertical, FiUser, FiPaperclip, FiImage, FiVideo, FiFile, FiX, FiTrash2 } from 'react-icons/fi';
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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileType, setFileType] = useState<'image' | 'video' | 'file' | null>(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const { user } = useSelector((state: RootState) => state.auth);
  const socket = getSocket();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Get the other user in the conversation
  const otherUser = conversation?.participants?.find(
    (p: any) => p._id !== user?._id
  );

  // Fetch messages
  const { data: fetchedMessages, isLoading, error: messagesError } = useQuery({
    queryKey: ['messages', conversation._id],
    queryFn: async () => {
      const res = await api.get(`/message/${conversation._id}`);
      return res.data;
    },
    enabled: !!conversation?._id,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  // Sync messages state with fetched data
  useEffect(() => {
    if (fetchedMessages) {
      setMessages(fetchedMessages);
      scrollToBottom();
    }
  }, [fetchedMessages]);

  // Close attachment menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        attachmentMenuRef.current &&
        !attachmentMenuRef.current.contains(event.target as Node) &&
        !(event.target as HTMLElement).closest('button[type="button"]')
      ) {
        setShowAttachmentMenu(false);
      }
    };

    if (showAttachmentMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAttachmentMenu]);

  // Socket connection
  useEffect(() => {
    if (!user || !conversation?._id) return;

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

    const handleMessageDeleted = (data: any) => {
      if (data.conversationId === conversation._id) {
        setMessages((prev) => prev.filter((m) => m._id !== data.messageId));
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      }
    };

    socket.on('message deleted', handleMessageDeleted);

    return () => {
      socket.off('message received', handleMessageReceived);
      socket.off('message deleted', handleMessageDeleted);
    };
  }, [conversation?._id, user]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, file, type }: { content?: string; file?: File; type: string }) => {
      if (file) {
        // Create FormData for file upload
        const formData = new FormData();
        formData.append('file', file);
        formData.append('chatId', conversation._id);
        formData.append('type', type);
        if (content) {
          formData.append('content', content);
        }

        const res = await api.post('/message/upload', formData);
        return res.data;
      } else {
        // Text message
        const res = await api.post('/message', {
          content,
          chatId: conversation._id,
          type: 'text',
        });
        return res.data;
      }
    },
    onSuccess: (data) => {
      socket.emit('new message', data);
      setMessages((prev) => [...prev, data]);
      setNewMessage('');
      setSelectedFile(null);
      setFilePreview(null);
      setFileType(null);
      setShowAttachmentMenu(false);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      scrollToBottom();
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    const type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file';
    setFileType(type);

    if (type === 'image' || type === 'video') {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
    setShowAttachmentMenu(false);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
    setFileType(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFile) {
      sendMessageMutation.mutate({
        content: newMessage.trim() || undefined,
        file: selectedFile,
        type: fileType || 'file',
      });
    } else if (newMessage.trim()) {
      sendMessageMutation.mutate({
        content: newMessage.trim(),
        type: 'text',
      });
    }
  };

  const deleteMessageMutation = useMutation({
    mutationFn: async (messageId: string) => {
      const res = await api.delete(`/message/delete/${messageId}`);
      return res.data;
    },
    onSuccess: (data) => {
      // Remove message from local state
      setMessages((prev) => prev.filter((m) => m._id !== data.messageId));
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['messages', conversation._id] });
      // Emit socket event to notify other users
      socket.emit('message deleted', { messageId: data.messageId, conversationId: conversation._id });
    },
    onError: (error: any) => {
      alert(error.response?.data?.message || 'Failed to delete message');
    },
  });

  const handleDeleteMessage = (messageId: string) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      deleteMessageMutation.mutate(messageId);
    }
  };

  const getFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatMessageTime = (date: string) => {
    const messageDate = new Date(date);
    const now = new Date();
    const diffInHours = (now.getTime() - messageDate.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return messageDate.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } else {
      return messageDate.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  };

  const getInitials = (name: string) => {
    return name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
  };

  if (!conversation) {
    return null;
  }

  return (
    <div className="flex h-full flex-1 flex-col bg-[#e5ddd5]">
      {/* WhatsApp-like Header */}
      <div className="border-b bg-[#075e54] px-4 py-3 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-300 text-gray-700 font-semibold text-sm">
              {conversation.isGroup
                ? getInitials(conversation.groupName)
                : otherUser
                ? getInitials(otherUser.username)
                : 'U'}
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {conversation.isGroup
                  ? conversation.groupName
                  : otherUser?.username || 'Unknown User'}
              </h2>
              {!conversation.isGroup && otherUser && (
                <p className="text-xs text-[#b2f5ea]">online</p>
              )}
              {conversation.isGroup && (
                <p className="text-xs text-[#b2f5ea]">
                  {conversation.participants?.length || 0} participants
                </p>
              )}
            </div>
          </div>
          <button className="p-2 text-white hover:bg-[#0a4d42] rounded-full transition-colors">
            <FiMoreVertical size={20} />
          </button>
        </div>
      </div>

      {/* Messages - WhatsApp style background */}
      <div 
        className="flex-1 overflow-y-auto px-4 py-2"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3Cpattern id='grid' width='100' height='100' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 100 0 L 0 0 0 100' fill='none' stroke='%23d4d4d4' stroke-width='0.5'/%3E%3C/pattern%3E%3C/defs%3E%3Crect width='100' height='100' fill='url(%23grid)'/%3E%3C/svg%3E")`,
          backgroundSize: '50px 50px',
          // opacity: 0.05,
        }}
      >
        <div className="relative">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
              <p className="mt-4 text-gray-500">Loading messages...</p>
            </div>
          </div>
        ) : messagesError ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center text-red-500">
              <p className="text-lg font-medium">Error loading messages</p>
              <p className="text-sm mt-2">Please try refreshing the page</p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center text-gray-500">
              <FiUser className="mx-auto mb-4 h-12 w-12 text-gray-400" />
              <p className="text-lg font-medium">No messages yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {messages.map((m: any, i: number) => {
              // Determine if this message is from the current user
              // Handle both string and object ID comparisons
              const senderId = typeof m.sender === 'string' 
                ? m.sender 
                : (m.sender?._id || (m.sender as any)?.id);
              const currentUserId = user?._id;
              const isMyMessage = senderId && currentUserId && String(senderId) === String(currentUserId);
              
              // Show avatar for other user's messages (left side)
              const prevSenderId = i > 0 && messages[i - 1] 
                ? (typeof messages[i - 1].sender === 'string' 
                    ? messages[i - 1].sender 
                    : (messages[i - 1].sender?._id || (messages[i - 1].sender as any)?.id))
                  : null;
              const showAvatar = !isMyMessage && (i === 0 || prevSenderId !== senderId);
              
              const showDateSeparator =
                i === 0 ||
                new Date(m.createdAt).toDateString() !==
                  new Date(messages[i - 1].createdAt).toDateString();

              const senderName = typeof m.sender === 'string' 
                ? 'User' 
                : m.sender?.username || 'Unknown User';

              return (
                <div key={m._id || i}>
                  {showDateSeparator && (
                    <div className="my-3 flex items-center justify-center">
                      <div className="rounded-full bg-white/80 px-3 py-1 text-xs text-gray-600 shadow-sm">
                        {new Date(m.createdAt).toLocaleDateString([], {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </div>
                    </div>
                  )}
                  <div
                    className={`flex gap-2 px-1 ${
                      isMyMessage ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {/* Avatar for other user's messages (left side) */}
                    {!isMyMessage && (
                      <div className="flex-shrink-0 pt-1">
                        {showAvatar ? (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-300 text-gray-700 text-xs font-semibold">
                            {getInitials(senderName)}
                          </div>
                        ) : (
                          <div className="w-8"></div>
                        )}
                      </div>
                    )}
                    
                    {/* Message bubble - WhatsApp style */}
                    <div
                      className={`flex max-w-[65%] sm:max-w-[70%] flex-col ${
                        isMyMessage ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!isMyMessage && showAvatar && (
                        <p className="mb-1 px-2 text-xs font-semibold text-[#075e54]">
                          {senderName}
                        </p>
                      )}
                      <div
                        className={`group relative rounded-lg px-2 py-1 shadow-sm ${
                          isMyMessage
                            ? 'bg-[#dcf8c6] text-gray-900'
                            : 'bg-white text-gray-900'
                        }`}
                        onMouseEnter={() => setHoveredMessageId(m._id)}
                        onMouseLeave={() => setHoveredMessageId(null)}
                      >
                        {/* Delete button - only show for own messages on hover */}
                        {isMyMessage && hoveredMessageId === m._id && (
                          <button
                            onClick={() => handleDeleteMessage(m._id)}
                            className="absolute -right-8 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white opacity-90 hover:bg-red-600 hover:opacity-100 transition-all"
                            title="Delete message"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        )}
                        {/* Render based on message type */}
                        {m.type === 'image' && m.content ? (
                          <div className="mb-1">
                            <img
                              src={m.content}
                              alt="Shared image"
                              className="max-w-full rounded-lg"
                              style={{ maxHeight: '300px', objectFit: 'contain' }}
                            />
                            {m.metadata?.caption && (
                              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap break-words">
                                {m.metadata.caption}
                              </p>
                            )}
                          </div>
                        ) : m.type === 'video' && m.content ? (
                          <div className="mb-1">
                            <video
                              src={m.content}
                              controls
                              className="max-w-full rounded-lg"
                              style={{ maxHeight: '300px' }}
                            >
                              Your browser does not support the video tag.
                            </video>
                            {m.metadata?.caption && (
                              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap break-words">
                                {m.metadata.caption}
                              </p>
                            )}
                          </div>
                        ) : m.type === 'file' ? (
                          <div className="mb-1 flex items-center gap-2">
                            <FiFile className="text-gray-600" size={20} />
                            <div className="flex-1">
                              <a
                                href={m.content}
                                download
                                className="text-sm font-medium text-blue-600 hover:underline"
                              >
                                {m.metadata?.fileName || 'Download file'}
                              </a>
                              {m.metadata?.fileSize && (
                                <p className="text-xs text-gray-500">
                                  {m.metadata.fileSize}
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {m.content}
                          </p>
                        )}
                        <div className="flex items-center justify-end gap-1 mt-1">
                          <p
                            className={`text-[10px] ${
                              isMyMessage ? 'text-gray-600' : 'text-gray-500'
                            }`}
                          >
                            {formatMessageTime(m.createdAt)}
                          </p>
                          {isMyMessage && (
                            <svg
                              width="16"
                              height="11"
                              viewBox="0 0 16 11"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M15.5 1L5 10.5L0.5 6"
                                stroke="#4fc3f7"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <path
                                d="M11.5 1L5 7.5"
                                stroke="#4fc3f7"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    {/* Spacer for my messages (right side) */}
                    {isMyMessage && <div className="w-8 flex-shrink-0"></div>}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
        </div>
      </div>

      {/* File Preview */}
      {selectedFile && filePreview && (
        <div className="border-t bg-gray-100 px-4 py-2">
          <div className="relative inline-block">
            {fileType === 'image' ? (
              <img
                src={filePreview}
                alt="Preview"
                className="h-20 w-20 rounded-lg object-cover"
              />
            ) : fileType === 'video' ? (
              <video
                src={filePreview}
                className="h-20 w-20 rounded-lg object-cover"
              />
            ) : null}
            <button
              onClick={handleRemoveFile}
              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
            >
              <FiX size={14} />
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-600">{selectedFile.name}</p>
        </div>
      )}

      {/* WhatsApp-like Input */}
      <div className="border-t bg-[#f0f0f0] px-4 py-2">
        <form onSubmit={handleSend} className="flex items-end gap-2">
          {/* Attachment Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <FiPaperclip size={20} />
            </button>
            
            {/* Attachment Menu */}
            {showAttachmentMenu && (
              <div
                ref={attachmentMenuRef}
                className="absolute bottom-full left-0 z-50 mb-2 rounded-lg bg-white shadow-xl border border-gray-200 p-2 min-w-[150px]"
              >
                <label className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 hover:bg-gray-100">
                  <FiImage className="text-green-600" size={18} />
                  <span className="text-sm">Photo</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 hover:bg-gray-100">
                  <FiVideo className="text-purple-600" size={18} />
                  <span className="text-sm">Video</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 hover:bg-gray-100">
                  <FiFile className="text-blue-600" size={18} />
                  <span className="text-sm">Document</span>
                  <input
                    type="file"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Message Input */}
          <div className="flex-1">
            <Input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type a message"
              className="w-full rounded-full border-0 bg-white px-4 py-2.5 text-sm focus:ring-0"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
          </div>

          {/* Send Button */}
          {newMessage.trim() || selectedFile ? (
            <button
              type="submit"
              disabled={sendMessageMutation.isPending}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25d366] text-white hover:bg-[#20ba5a] transition-colors disabled:opacity-50"
            >
              {sendMessageMutation.isPending ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                <FiSend size={18} />
              )}
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}
