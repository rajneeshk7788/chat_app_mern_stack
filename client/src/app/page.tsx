'use client';

import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { FiMessageCircle, FiUsers } from 'react-icons/fi';
import { RootState } from '@/store/store';
import Sidebar from '@/components/chat/Sidebar';
import ChatWindow from '@/components/chat/ChatWindow';

export default function HomePage() {
  const [selectedConversation, setSelectedConversation] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
    
    // Check if user is authenticated
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    if (!token || !storedUser) {
      router.push('/login');
      return;
    }
    
    setHasToken(true);
  }, [router]);

  // Wait for component to mount and check auth
  if (!mounted) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  // If no token, redirect will happen (show nothing)
  if (!hasToken) {
    return null;
  }

  // Show UI even if Redux hasn't loaded user yet (it will load soon)
  // The components will handle the case when user is not available

  return (
    <div className="flex h-screen w-full overflow-hidden bg-gray-100">
      <Sidebar
        onSelectConversation={setSelectedConversation}
        selectedConversationId={selectedConversation?._id}
      />
      {selectedConversation ? (
        <ChatWindow conversation={selectedConversation} />
      ) : (
        <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
          <div className="text-center text-gray-600 max-w-md px-6">
            <div className="mb-6 flex justify-center">
              <div className="rounded-full bg-gradient-to-br from-blue-500 to-blue-600 p-6 shadow-lg">
                <FiMessageCircle className="h-16 w-16 text-white" />
              </div>
            </div>
            <h2 className="mb-3 text-3xl font-bold text-gray-800">
              Welcome to Tree Chat
            </h2>
            <p className="mb-6 text-lg text-gray-600">
              Select a conversation from the sidebar or start a new chat to begin messaging.
            </p>
            <div className="flex flex-col gap-3 text-left">
              <div className="flex items-start gap-3 rounded-lg bg-white p-4 shadow-sm">
                <div className="rounded-full bg-blue-100 p-2">
                  <FiMessageCircle className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">Start a Conversation</h3>
                  <p className="text-sm text-gray-600">
                    Click on the "Users" tab to find and chat with other users
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg bg-white p-4 shadow-sm">
                <div className="rounded-full bg-green-100 p-2">
                  <FiUsers className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">Quick Chat</h3>
                  <p className="text-sm text-gray-600">
                    Use the "Quick Chat" button to start chatting between two users instantly
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
