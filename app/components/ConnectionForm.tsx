'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { DatabaseType } from '../types/database';

interface ConnectionFormProps {
  onSuccess?: () => void;
}

export default function ConnectionForm({ onSuccess }: ConnectionFormProps) {
  const [databaseType, setDatabaseType] = useState<DatabaseType>('postgresql');
  const [connectionString, setConnectionString] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess(false);

    try {
      const response = await fetch('/api/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connectionString, databaseType }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to connect');
      }

      setSuccess(true);
      onSuccess?.();
      
      // Redirect to dashboard after a short delay
      setTimeout(() => {
        router.push('/dashboard');
      }, 1000);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="flex items-center gap-3 mb-6">
        <Database className="w-8 h-8 text-blue-600" />
        <h1 className="text-2xl font-bold text-gray-900">Connect to Database</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="databaseType" className="block text-sm font-medium text-gray-700 mb-2">
            Database Type
          </label>
          <select
            id="databaseType"
            value={databaseType}
            onChange={(e) => setDatabaseType(e.target.value as DatabaseType)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="postgresql">PostgreSQL</option>
            <option value="mongodb">MongoDB</option>
          </select>
        </div>
        <div>
          <label htmlFor="connectionString" className="block text-sm font-medium text-gray-700 mb-2">
            Database Connection String
          </label>
          <textarea
            id="connectionString"
            value={connectionString}
            onChange={(e) => setConnectionString(e.target.value)}
            placeholder={
              databaseType === 'postgresql' 
                ? "postgresql://username:password@host:port/database?sslmode=require"
                : "mongodb://username:password@host:port/database"
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            rows={4}
            required
          />
          <p className="mt-2 text-sm text-gray-500">
            {databaseType === 'postgresql' ? (
              <>
                Supports both URL format and standard PostgreSQL connection strings.
                <br />
                Example: postgresql://user:pass@localhost:5432/mydb?sslmode=require
              </>
            ) : (
              <>
                MongoDB connection string format.
                <br />
                Example: mongodb://user:pass@localhost:27017/mydb
              </>
            )}
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-md">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="text-red-700">{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-md">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-green-700">Connected successfully! Redirecting to dashboard...</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !connectionString.trim()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <Database className="w-5 h-5" />
              Connect to Database
            </>
          )}
        </button>
      </form>

      <div className="mt-8 p-4 bg-gray-50 rounded-md">
        <h3 className="font-medium text-gray-900 mb-2">Supported Connection Formats:</h3>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• URL format: postgresql://user:pass@host:port/db</li>
          <li>• Standard format: host=localhost port=5432 dbname=mydb user=myuser password=mypass</li>
          <li>• Cloud databases (Supabase, Railway, etc.) with SSL support</li>
        </ul>
      </div>
    </div>
  );
}
