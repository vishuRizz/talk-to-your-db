import ConnectionForm from '../components/ConnectionForm';

export default function ConnectPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            PostgreSQL Database Analyzer
          </h1>
          <p className="text-gray-600">
            Connect to your PostgreSQL database and start analyzing your data with AI
          </p>
        </div>
        
        <ConnectionForm />
        
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            Your connection string is stored securely and never logged.
            <br />
            SSL is automatically enabled for cloud databases like Supabase, Railway, and Heroku.
          </p>
        </div>
      </div>
    </div>
  );
}
