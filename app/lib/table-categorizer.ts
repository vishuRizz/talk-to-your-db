import { TableInfo, TableCategory } from '../types/database';

/**
 * Categorize tables based on Supabase schema patterns
 */
export function categorizeTables(tables: TableInfo[]): TableInfo[] {
  return tables.map(table => {
    const category = getTableCategory(table);
    const description = getTableDescription(table);
    const isUserTable = category === 'user_data';

    return {
      ...table,
      category,
      description,
      is_user_table: isUserTable
    };
  });
}

/**
 * Determine table category based on schema and name patterns
 */
function getTableCategory(table: TableInfo): TableCategory {
  const { table_schema, table_name } = table;

  // User data tables (your actual application data)
  if (table_schema === 'public' && !table_name.startsWith('_')) {
    return 'user_data';
  }

  // Auth system tables
  if (table_schema === 'auth') {
    return 'auth_system';
  }

  // Storage system tables
  if (table_schema === 'storage') {
    return 'storage_system';
  }

  // Realtime system tables
  if (table_schema === 'realtime') {
    return 'realtime_system';
  }

  // Migration tables
  if (table_name.includes('migration') || table_name.includes('_prisma_migrations')) {
    return 'migration_system';
  }

  // Other system tables
  if (table_schema === 'vault' || table_name.startsWith('_')) {
    return 'system';
  }

  return 'unknown';
}

/**
 * Get human-readable description for each table
 */
function getTableDescription(table: TableInfo): string {
  const { table_schema, table_name } = table;

  // User data descriptions
  if (table_schema === 'public') {
    switch (table_name) {
      case 'waitlist_entries':
        return 'User waitlist registrations with name, email, and timestamps';
      case 'contact_submissions':
        return 'Contact form submissions with user details and messages';
      default:
        return 'Your application data table';
    }
  }

  // Auth system descriptions
  if (table_schema === 'auth') {
    switch (table_name) {
      case 'users':
        return 'User accounts and authentication data';
      case 'sessions':
        return 'Active user sessions and login states';
      case 'identities':
        return 'OAuth and social login identities';
      case 'refresh_tokens':
        return 'Token refresh data for authentication';
      case 'mfa_factors':
        return 'Multi-factor authentication settings';
      case 'mfa_challenges':
        return 'MFA challenge attempts and verification';
      case 'audit_log_entries':
        return 'Authentication and authorization audit logs';
      case 'flow_state':
        return 'OAuth flow state management';
      case 'one_time_tokens':
        return 'Temporary tokens for password reset, email verification';
      case 'saml_providers':
        return 'SAML authentication provider configurations';
      case 'sso_providers':
        return 'Single Sign-On provider settings';
      case 'sso_domains':
        return 'SSO domain configurations';
      case 'instances':
        return 'Supabase instance configuration';
      case 'schema_migrations':
        return 'Auth schema migration history';
      default:
        return 'Authentication system table';
    }
  }

  // Storage system descriptions
  if (table_schema === 'storage') {
    switch (table_name) {
      case 'buckets':
        return 'File storage buckets configuration';
      case 'objects':
        return 'Stored files and metadata';
      case 'migrations':
        return 'Storage schema migration history';
      case 's3_multipart_uploads':
        return 'Large file upload management';
      case 's3_multipart_uploads_parts':
        return 'Multipart upload file parts';
      default:
        return 'File storage system table';
    }
  }

  // Realtime system descriptions
  if (table_schema === 'realtime') {
    switch (table_name) {
      case 'subscription':
        return 'Real-time subscription configurations';
      case 'messages':
        return 'Real-time message queue';
      case 'schema_migrations':
        return 'Realtime schema migration history';
      default:
        return 'Real-time system table';
    }
  }

  // Migration system descriptions
  if (table_name.includes('migration') || table_name.includes('_prisma_migrations')) {
    return 'Database migration history and tracking';
  }

  // Vault system descriptions
  if (table_schema === 'vault') {
    return 'Encrypted secrets and key management';
  }

  return 'System table';
}

/**
 * Get category display information
 */
export function getCategoryInfo(category: TableCategory) {
  switch (category) {
    case 'user_data':
      return {
        name: 'Your Data',
        description: 'Tables containing your application data',
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: '📊'
      };
    case 'auth_system':
      return {
        name: 'Authentication',
        description: 'Supabase auth system tables',
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: '🔐'
      };
    case 'storage_system':
      return {
        name: 'File Storage',
        description: 'Supabase storage system tables',
        color: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: '📁'
      };
    case 'realtime_system':
      return {
        name: 'Real-time',
        description: 'Supabase realtime system tables',
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: '⚡'
      };
    case 'migration_system':
      return {
        name: 'Migrations',
        description: 'Database migration tracking',
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: '🔄'
      };
    case 'system':
      return {
        name: 'System',
        description: 'Other system tables',
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: '⚙️'
      };
    default:
      return {
        name: 'Unknown',
        description: 'Uncategorized tables',
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: '❓'
      };
  }
}
