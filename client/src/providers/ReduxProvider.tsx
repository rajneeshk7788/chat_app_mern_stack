'use client';

import { Provider } from 'react-redux';
import { store } from '../store/store';
import { useEffect } from 'react';
import { loadUser } from '../store/slices/authSlice';

function AuthLoader({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    store.dispatch(loadUser());
  }, []);

  return <>{children}</>;
}

export function ReduxProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <AuthLoader>{children}</AuthLoader>
    </Provider>
  );
}
