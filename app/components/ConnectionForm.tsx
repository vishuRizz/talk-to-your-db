"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, CheckCircle, AlertCircle } from "lucide-react";
import { DatabaseType } from "../types/database";
import TechnicalLoading from "./TechnicalLoading";

interface ConnectionFormProps {
  onSuccess?: () => void;
}

export default function ConnectionForm({ onSuccess }: ConnectionFormProps) {
  const [databaseType, setDatabaseType] = useState<DatabaseType>("postgresql");
  const [connectionString, setConnectionString] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [showLoading, setShowLoading] = useState(false);
  const router = useRouter();

  const connectWithRetry = async (attempt: number = 1): Promise<boolean> => {
    try {
      const response = await fetch("/api/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ connectionString, databaseType }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to connect");
      }

      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Connection failed";
      console.log(`Connection attempt ${attempt} failed:`, errorMessage);

      if (attempt < 3) {
        // Wait before retry (exponential backoff: 1s, 2s, 4s)
        const delay = Math.pow(2, attempt - 1) * 1000;
        console.log(`Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return connectWithRetry(attempt + 1);
      }

      throw err;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess(false);
    setRetryCount(0);
    setShowLoading(true);

    try {
      const success = await connectWithRetry();

      if (success) {
        setSuccess(true);
        onSuccess?.();

        // Redirect to dashboard after loading completes
        setTimeout(() => {
          router.push("/dashboard");
        }, 1000);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Connection failed after 3 attempts";

      // Add specific guidance for MongoDB DNS issues
      if (
        errorMessage.includes("ENOTFOUND") &&
        errorMessage.includes("_mongodb._tcp")
      ) {
        setError(
          `DNS Resolution Failed: ${errorMessage}\n\n` +
            `💡 This usually means:\n` +
            `• The cluster name in your connection string is incorrect\n` +
            `• The MongoDB Atlas cluster doesn't exist or was deleted\n` +
            `• Network/firewall issues blocking DNS queries\n\n` +
            `🔧 To fix this:\n` +
            `1. Check your MongoDB Atlas dashboard for the correct cluster name\n` +
            `2. Copy the connection string directly from Atlas (Connect button)\n` +
            `3. Try using the direct connection string instead of SRV format\n` +
            `4. Verify your cluster is running and accessible`
        );
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
      setShowLoading(false);
    }
  };

  return (
    <>
      <TechnicalLoading
        isVisible={showLoading}
        databaseType={databaseType}
        onComplete={() => setShowLoading(false)}
      />

      <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
        <div className="flex items-center gap-3 mb-6">
          <Database className="w-8 h-8 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">
            Connect to Database
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="databaseType"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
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
            <label
              htmlFor="connectionString"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Database Connection String
            </label>
            <textarea
              id="connectionString"
              value={connectionString}
              onChange={(e) => setConnectionString(e.target.value)}
              placeholder={
                databaseType === "postgresql"
                  ? "postgresql://username:password@host:port/database?sslmode=require"
                  : "mongodb://username:password@host:port/database"
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={4}
              required
            />
            <p className="mt-2 text-sm text-gray-500">
              {databaseType === "postgresql" ? (
                <>
                  Supports both URL format and standard PostgreSQL connection
                  strings.
                  <br />
                  Example:
                  postgresql://user:pass@localhost:5432/mydb?sslmode=require
                </>
              ) : (
                <>
                  MongoDB connection string format. You can specify a database
                  or leave it empty to discover available databases.
                  <br />
                  Examples:
                  <br />
                  • With database: mongodb://user:pass@localhost:27017/mydb
                  <br />
                  • Without database: mongodb://user:pass@localhost:27017/
                  <br />• Cloud Atlas:
                  mongodb+srv://user:pass@cluster.mongodb.net/
                </>
              )}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div className="text-red-700 whitespace-pre-line text-sm">
                  {error}
                </div>
              </div>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-md">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="text-green-700">
                Connected successfully! Redirecting to dashboard...
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !connectionString.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Database className="w-5 h-5" />
            {isLoading ? "Connecting..." : "Connect to Database"}
          </button>
        </form>

        <div className="mt-8 p-4 bg-gray-50 rounded-md">
          <h3 className="font-medium text-gray-900 mb-2">
            Supported Connection Formats:
          </h3>
          <ul className="text-sm text-gray-600 space-y-1">
            {databaseType === "postgresql" ? (
              <>
                <li>• URL format: postgresql://user:pass@host:port/db</li>
                <li>
                  • Standard format: host=localhost port=5432 dbname=mydb
                  user=myuser password=mypass
                </li>
                <li>
                  • Cloud databases (Supabase, Railway, etc.) with SSL support
                </li>
              </>
            ) : (
              <>
                <li>
                  • Standard format: mongodb://user:pass@host:port/database
                </li>
                <li>
                  • Cloud Atlas:
                  mongodb+srv://user:pass@cluster.mongodb.net/database
                </li>
                <li>
                  • Without database: mongodb://user:pass@host:port/ (discovers
                  available databases)
                </li>
                <li>• Local MongoDB: mongodb://localhost:27017/database</li>
              </>
            )}
            <li>
              • Automatic retry mechanism (3 attempts) with exponential backoff
            </li>
          </ul>

          {databaseType === "mongodb" && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
              <h4 className="font-medium text-blue-900 mb-2">
                🔧 Getting MongoDB Atlas Connection String:
              </h4>
              <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                <li>Go to your MongoDB Atlas dashboard</li>
                <li>Click "Connect" on your cluster</li>
                <li>Choose "Connect your application"</li>
                <li>
                  Copy the connection string (replace &lt;password&gt; with your
                  actual password)
                </li>
                <li>
                  If SRV doesn't work, try "Connect with MongoDB Compass" for
                  direct connection
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
