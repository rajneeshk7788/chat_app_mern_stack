'use client';

import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { RootState } from '@/store/store';
import Sidebar from '@/components/chat/Sidebar';
import ChatWindow from '@/components/chat/ChatWindow';

export default function HomePage() {
  const [selectedConversation, setSelectedConversation] = useState<any>(null);
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
    }
  }, [router]);

  if (!isAuthenticated && !user) {
    return null; // Or loading spinner
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-gray-100">
      <Sidebar
        onSelectConversation={setSelectedConversation}
        selectedConversationId={selectedConversation?._id}
      />
      {selectedConversation ? (
        <ChatWindow conversation={selectedConversation} />
      ) : (
        <div className="flex flex-1 items-center justify-center bg-gray-50">
          <div className="text-center text-gray-500">
            <h2 className="mb-2 text-2xl font-bold text-gray-700">
              Welcome to Tree Chat
            </h2>
            <p>Select a conversation or start a new chat to begin messaging.</p>
          </div>
        </div>
      )}
    </div>
  );
}
