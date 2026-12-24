'use client';

import { useEffect } from 'react';
import { useUser, useFirestore, setDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';

export function PresenceHeartbeat() {
  const { user } = useUser();
  const db = useFirestore();

  useEffect(() => {
    if (!db || !user || user.isAnonymous) return;

    const updatePresence = () => {
      const userRef = doc(db, 'users', user.uid);
      setDocumentNonBlocking(userRef, {
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    };

    updatePresence();
    const interval = setInterval(updatePresence, 120000); // a cada 2 minutos

    const handleFocus = () => {
      updatePresence();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [db, user]);

  return null;
}
