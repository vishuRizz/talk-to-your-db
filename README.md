postgresql://postgres.xdiysbhczbixcnzugphh:6eWREcsmcgc3k7t5@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres

postgresql://postgres.ahbutvbqhnccwgfwohfx:pirrEb-wyjsig-kavvo0@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres

mongodb+srv://avi:avi@cluster0.bjgti.mongodb.net/paperless

# PostgreSQL Database Analyzer SaaS

A modern Next.js 14 application that provides a comprehensive PostgreSQL database analysis platform with AI-powered natural language querying capabilities.

## Features

- 🔐 **Secure Database Connection**: Connect to PostgreSQL databases with SSL support for cloud providers
- 📊 **Database Schema Analysis**: View all tables, columns, and data types
- 🔍 **Custom SQL Queries**: Execute SELECT queries with real-time results
- 🤖 **AI-Powered Queries**: Ask questions in natural language and get SQL results
- 📈 **Data Visualization**: View query results in paginated tables with CSV export
- 🛡️ **Security**: SQL injection prevention and query validation
- 📱 **Modern UI**: Responsive design with Tailwind CSS

## Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Database**: PostgreSQL with `pg` package
- **AI**: OpenAI GPT-3.5-turbo for natural language to SQL conversion
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **UI Components**: Custom components with Radix UI primitives

## Prerequisites

- Node.js 18+ 
- PostgreSQL database (local or cloud)
- OpenAI API key

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ttdb
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory:
   ```env
   # OpenAI API Key for natural language to SQL conversion
   OPENAI_API_KEY=your_openai_api_key_here
   
   # Session secret for secure storage (generate a random string)
   SESSION_SECRET=your_session_secret_here
   
   # Database connection timeout (in milliseconds)
   DB_CONNECTION_TIMEOUT=10000
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Usage

### 1. Connect to Database

1. Navigate to `/connect`
2. Enter your PostgreSQL connection string in one of these formats:
   - **URL format**: `postgresql://username:password@host:port/database?sslmode=require`
   - **Standard format**: `host=localhost port=5432 dbname=mydb user=myuser password=mypass`
3. Click "Connect to Database"

### 2. Dashboard Features

#### Tables View
- View all database tables with schema information
- See column counts and row counts
- Browse table structure

#### SQL Query Editor
- Write custom SELECT queries
- Execute queries and view results
- Export results to CSV

#### AI Assistant
- Ask questions in natural language
- Get AI-generated SQL queries
- View query results automatically

## Supported Database Providers

- **Local PostgreSQL**: Standard local installations
- **Supabase**: Cloud PostgreSQL with automatic SSL
- **Railway**: PostgreSQL hosting with SSL support
- **Heroku Postgres**: Cloud database with SSL
- **AWS RDS**: Amazon's managed PostgreSQL
- **Google Cloud SQL**: Google's managed PostgreSQL
- **Azure Database**: Microsoft's managed PostgreSQL

## Security Features

- **SQL Injection Prevention**: Only SELECT queries allowed
- **Query Validation**: Dangerous keywords are blocked
- **Connection Security**: SSL support for all cloud providers
- **Session Management**: Secure cookie-based sessions
- **Error Handling**: Graceful error handling without exposing sensitive data

## API Endpoints

### POST `/api/connect`
Connect to a PostgreSQL database
```json
{
  "connectionString": "postgresql://user:pass@host:port/db"
}
```

### GET `/api/tables`
Get all tables and their schema information

### POST `/api/query`
Execute a custom SQL query
```json
{
  "sql": "SELECT * FROM users LIMIT 10"
}
```

### POST `/api/ai`
Convert natural language to SQL and execute
```json
{
  "question": "Show me all users who signed up this month"
}
```

## Project Structure

```
app/
├── api/                    # API routes
│   ├── connect/           # Database connection
│   ├── tables/            # Table information
│   ├── query/             # SQL execution
│   └── ai/                # AI-powered queries
├── components/            # React components
│   ├── ConnectionForm.tsx # Database connection form
│   ├── DataTable.tsx      # Query results table
│   └── AIChat.tsx         # AI chat interface
├── lib/                   # Utility functions
│   ├── database.ts        # Database operations
│   └── openai.ts          # OpenAI integration
├── types/                 # TypeScript types
│   └── database.ts        # Database-related types
├── connect/               # Connection page
├── dashboard/             # Main dashboard
└── page.tsx               # Home page (redirects to connect)
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | OpenAI API key for AI features | Yes |
| `SESSION_SECRET` | Secret for session management | Yes |
| `DB_CONNECTION_TIMEOUT` | Database connection timeout (ms) | No |

## Development

### Running in Development
```bash
npm run dev
```

### Building for Production
```bash
npm run build
npm start
```

### Linting
```bash
npm run lint
```

## Deployment

### Vercel (Recommended)
1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy automatically

### Other Platforms
The app can be deployed to any platform that supports Next.js:
- Netlify
- Railway
- Heroku
- AWS Amplify
- Google Cloud Run

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the documentation
2. Search existing issues
3. Create a new issue with detailed information

## Roadmap

- [ ] Database schema visualization
- [ ] Query performance analysis
- [ ] Data export in multiple formats
- [ ] User authentication and multi-tenant support
- [ ] Query history and favorites
- [ ] Advanced AI features (query optimization suggestions)
- [ ] Real-time database monitoring
- [ ] Custom dashboard widgets
