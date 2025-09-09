'use client';

import { useState, useEffect } from 'react';
import { clientSessionValidation } from '../lib/session-middleware';

export default function SessionDebug() {
  const [sessionInfo, setSessionInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const checkSession = async () => {
    try {
      const sessionCheck = await clientSessionValidation.checkSession();
      setSessionInfo(sessionCheck);
    } catch (error) {
      console.error('Session debug error:', error);
      setSessionInfo({ error: 'Failed to check session' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  if (loading) {
    return <div className="p-4 bg-yellow-100 text-yellow-800">Checking session...</div>;
  }

  return (
    <div className="p-4 bg-gray-100 text-sm">
      <h3 className="font-bold mb-2">Session Debug Info:</h3>
      <pre className="text-xs overflow-auto">
        {JSON.stringify(sessionInfo, null, 2)}
      </pre>
      <button 
        onClick={checkSession}
        className="mt-2 px-2 py-1 bg-blue-500 text-white rounded text-xs"
      >
        Refresh Session Info
      </button>
    </div>
  );
}
