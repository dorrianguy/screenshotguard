import { SecretPattern, SensitiveDataType, PatternCategory } from '../shared/types';

// ============================================================================
// CLOUD PROVIDER PATTERNS
// ============================================================================
export const cloudPatterns: SecretPattern[] = [
  // Azure Connection String
  {
    id: 'azure-connection-string',
    name: 'Azure Connection String',
    type: 'connection_string',
    regex: 'DefaultEndpointsProtocol=https?;AccountName=[^;]+;AccountKey=[a-zA-Z0-9+/=]{88}',
    description: 'Azure Storage Account connection string',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  // GCP Service Account Key
  {
    id: 'gcp-service-account-key',
    name: 'GCP Service Account Key',
    type: 'api_key',
    regex: '"type"\\s*:\\s*"service_account"[\\s\\S]*"private_key"\\s*:\\s*"-----BEGIN',
    description: 'Google Cloud Platform service account JSON key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  // DigitalOcean Token
  {
    id: 'digitalocean-token',
    name: 'DigitalOcean Token',
    type: 'token',
    regex: 'dop_v1_[a-f0-9]{64}',
    description: 'DigitalOcean Personal Access Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  // Heroku API Key (more specific pattern)
  {
    id: 'heroku-api-key-specific',
    name: 'Heroku API Key',
    type: 'api_key',
    regex: 'heroku[_\\-\\s]*(api[_\\-\\s]*)?key[\\s:=]+["\']?[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}["\']?',
    description: 'Heroku API key with context',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  // Cloudflare API Key
  {
    id: 'cloudflare-api-key',
    name: 'Cloudflare API Key',
    type: 'api_key',
    regex: 'cloudflare[_\\-\\s]*(api[_\\-\\s]*)?key[\\s:=]+["\']?[a-zA-Z0-9_-]{37,}["\']?',
    description: 'Cloudflare API key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  // Cloudflare Global API Key
  {
    id: 'cloudflare-global-api-key',
    name: 'Cloudflare Global API Key',
    type: 'api_key',
    regex: '[a-f0-9]{37}',
    description: 'Cloudflare Global API Key (37 hex chars)',
    enabled: false, // Disabled by default - can match other hex strings
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
];

// ============================================================================
// CI/CD PATTERNS
// ============================================================================
export const cicdPatterns: SecretPattern[] = [
  // CircleCI Token
  {
    id: 'circleci-token',
    name: 'CircleCI Token',
    type: 'token',
    regex: 'circle[_\\-]?token[\\s:=]+["\']?[a-f0-9]{40}["\']?',
    description: 'CircleCI Personal API Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  // Travis CI Token
  {
    id: 'travis-ci-token',
    name: 'Travis CI Token',
    type: 'token',
    regex: 'travis[_\\-]?(ci[_\\-]?)?(api[_\\-]?)?token[\\s:=]+["\']?[a-zA-Z0-9_-]{22}["\']?',
    description: 'Travis CI API Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  // GitHub Actions Secret Reference
  {
    id: 'github-actions-secret',
    name: 'GitHub Actions Secret',
    type: 'token',
    regex: '\\$\\{\\{\\s*secrets\\.[A-Z_][A-Z0-9_]*\\s*\\}\\}',
    description: 'GitHub Actions secret reference',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'cicd',
  },
  // Jenkins Credentials
  {
    id: 'jenkins-credentials',
    name: 'Jenkins Credentials',
    type: 'password',
    regex: 'jenkins[_\\-\\s]*(api[_\\-\\s]*)?(token|password|secret|key)[\\s:=]+["\']?[^\\s"\']{16,}["\']?',
    description: 'Jenkins API token or credentials',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  // GitLab Token
  {
    id: 'gitlab-token',
    name: 'GitLab Token',
    type: 'token',
    regex: 'glpat-[a-zA-Z0-9_-]{20,}',
    description: 'GitLab Personal Access Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  // GitLab Runner Token
  {
    id: 'gitlab-runner-token',
    name: 'GitLab Runner Token',
    type: 'token',
    regex: 'GR1348941[a-zA-Z0-9_-]{20}',
    description: 'GitLab Runner Registration Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
];

// ============================================================================
// DATABASE PATTERNS
// ============================================================================
export const databasePatterns: SecretPattern[] = [
  // MongoDB Connection String (moved from original)
  {
    id: 'mongodb-connection-string',
    name: 'MongoDB Connection String',
    type: 'connection_string',
    regex: 'mongodb(\\+srv)?://[a-zA-Z0-9_-]+:[^@\\s]+@[^\\s]+',
    description: 'MongoDB connection string with credentials',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  // Redis URL
  {
    id: 'redis-url',
    name: 'Redis URL',
    type: 'connection_string',
    regex: 'redis(s)?://[^:\\s]*:[^@\\s]+@[^\\s]+',
    description: 'Redis connection URL with password',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  // Redis Password
  {
    id: 'redis-password',
    name: 'Redis Password',
    type: 'password',
    regex: 'redis[_\\-\\s]*(password|auth)[\\s:=]+["\']?[^\\s"\']{8,}["\']?',
    description: 'Redis authentication password',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  // Elasticsearch Credentials
  {
    id: 'elasticsearch-credentials',
    name: 'Elasticsearch Credentials',
    type: 'connection_string',
    regex: 'https?://[a-zA-Z0-9_-]+:[^@\\s]+@[^\\s]*elastic[^\\s]*',
    description: 'Elasticsearch URL with credentials',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  // Firebase Config
  {
    id: 'firebase-config',
    name: 'Firebase Config',
    type: 'api_key',
    regex: 'firebase[_\\-\\s]*(api[_\\-\\s]*)?key[\\s:=]+["\']?AIza[0-9A-Za-z_-]{35}["\']?',
    description: 'Firebase API key configuration',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'database',
  },
  // Supabase Keys
  {
    id: 'supabase-key',
    name: 'Supabase Key',
    type: 'api_key',
    regex: 'sbp_[a-f0-9]{40}',
    description: 'Supabase service role or anon key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  // Supabase JWT
  {
    id: 'supabase-jwt',
    name: 'Supabase JWT',
    type: 'token',
    regex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\\.[a-zA-Z0-9_-]+\\.[a-zA-Z0-9_-]+',
    description: 'Supabase JWT token (service role)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
];

// ============================================================================
// COMMUNICATION PATTERNS
// ============================================================================
export const communicationPatterns: SecretPattern[] = [
  // Twilio Auth Token
  {
    id: 'twilio-auth-token',
    name: 'Twilio Auth Token',
    type: 'token',
    regex: 'twilio[_\\-\\s]*(auth[_\\-\\s]*)?(token|secret)[\\s:=]+["\']?[a-f0-9]{32}["\']?',
    description: 'Twilio Auth Token (32 hex chars)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
  // Twilio Account SID
  {
    id: 'twilio-account-sid',
    name: 'Twilio Account SID',
    type: 'api_key',
    regex: 'AC[a-f0-9]{32}',
    description: 'Twilio Account SID',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'communication',
  },
  // SendGrid API Key (already exists, adding to category)
  {
    id: 'sendgrid-api-key-v2',
    name: 'SendGrid API Key',
    type: 'api_key',
    regex: 'SG\\.[a-zA-Z0-9_-]{22}\\.[a-zA-Z0-9_-]{43}',
    description: 'SendGrid API key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
  // Mailgun API Key
  {
    id: 'mailgun-api-key',
    name: 'Mailgun API Key',
    type: 'api_key',
    regex: 'key-[a-f0-9]{32}',
    description: 'Mailgun API key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
  // Mailgun Private Key
  {
    id: 'mailgun-private-key',
    name: 'Mailgun Private Key',
    type: 'api_key',
    regex: 'pubkey-[a-f0-9]{32}',
    description: 'Mailgun public validation key',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'communication',
  },
  // Zoom JWT Token
  {
    id: 'zoom-jwt-token',
    name: 'Zoom JWT Token',
    type: 'token',
    regex: 'zoom[_\\-\\s]*(jwt[_\\-\\s]*)?(token|secret)[\\s:=]+["\']?[a-zA-Z0-9_-]{32,}["\']?',
    description: 'Zoom JWT or API token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
  // Discord Webhook
  {
    id: 'discord-webhook',
    name: 'Discord Webhook',
    type: 'webhook',
    regex: 'https://discord(?:app)?\\.com/api/webhooks/[0-9]+/[a-zA-Z0-9_-]+',
    description: 'Discord webhook URL',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
];

// ============================================================================
// PAYMENT PATTERNS
// ============================================================================
export const paymentPatterns: SecretPattern[] = [
  // Square Access Token
  {
    id: 'square-access-token',
    name: 'Square Access Token',
    type: 'token',
    regex: 'sq0atp-[a-zA-Z0-9_-]{22}',
    description: 'Square OAuth Access Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // Square Application Secret
  {
    id: 'square-app-secret',
    name: 'Square Application Secret',
    type: 'api_key',
    regex: 'sq0csp-[a-zA-Z0-9_-]{43}',
    description: 'Square Application Secret',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // PayPal Client ID
  {
    id: 'paypal-client-id',
    name: 'PayPal Client ID',
    type: 'api_key',
    regex: 'paypal[_\\-\\s]*(client[_\\-\\s]*)?id[\\s:=]+["\']?[A-Za-z0-9_-]{80}["\']?',
    description: 'PayPal Client ID',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // PayPal Secret
  {
    id: 'paypal-client-secret',
    name: 'PayPal Client Secret',
    type: 'api_key',
    regex: 'paypal[_\\-\\s]*(client[_\\-\\s]*)?secret[\\s:=]+["\']?[A-Za-z0-9_-]{80}["\']?',
    description: 'PayPal Client Secret',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // Braintree Merchant ID
  {
    id: 'braintree-merchant-id',
    name: 'Braintree Merchant ID',
    type: 'api_key',
    regex: 'braintree[_\\-\\s]*(merchant[_\\-\\s]*)?id[\\s:=]+["\']?[a-z0-9]{16}["\']?',
    description: 'Braintree Merchant ID',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // Crypto Wallet Seed Phrase
  {
    id: 'crypto-seed-phrase',
    name: 'Crypto Seed Phrase',
    type: 'wallet',
    regex: '(seed|mnemonic|recovery)[_\\-\\s]*(phrase)?[\\s:=]+["\']?([a-z]+\\s+){11,23}[a-z]+["\']?',
    description: 'Cryptocurrency wallet seed/recovery phrase (12-24 words)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // Ethereum Private Key
  {
    id: 'ethereum-private-key',
    name: 'Ethereum Private Key',
    type: 'wallet',
    regex: '(0x)?[a-fA-F0-9]{64}',
    description: 'Ethereum/EVM private key (64 hex chars)',
    enabled: false, // Disabled by default - matches many hex strings
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  // Bitcoin Private Key (WIF)
  {
    id: 'bitcoin-private-key',
    name: 'Bitcoin Private Key',
    type: 'wallet',
    regex: '[5KL][1-9A-HJ-NP-Za-km-z]{50,51}',
    description: 'Bitcoin private key (WIF format)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
];

// ============================================================================
// HEALTHCARE PATTERNS
// ============================================================================
export const healthcarePatterns: SecretPattern[] = [
  // Medical Record Number (MRN)
  {
    id: 'medical-record-number',
    name: 'Medical Record Number',
    type: 'healthcare',
    regex: 'MRN[\\s:#-]*[0-9]{6,12}',
    description: 'Medical Record Number (HIPAA identifier)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'healthcare',
  },
  // Patient ID
  {
    id: 'patient-id',
    name: 'Patient ID',
    type: 'healthcare',
    regex: 'patient[_\\-\\s]*(id|number)[\\s:#=]+["\']?[A-Z0-9]{6,15}["\']?',
    description: 'Patient identifier',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'healthcare',
  },
  // DEA Number (Drug Enforcement Administration)
  {
    id: 'dea-number',
    name: 'DEA Number',
    type: 'healthcare',
    regex: '[A-Z][A-Z9][0-9]{7}',
    description: 'DEA Registration Number',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'healthcare',
  },
];

// ============================================================================
// FINANCE PATTERNS
// ============================================================================
export const financePatterns: SecretPattern[] = [
  // IBAN Number
  {
    id: 'iban-number',
    name: 'IBAN Number',
    type: 'financial',
    regex: '[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}',
    description: 'International Bank Account Number',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'finance',
  },
  // SWIFT/BIC Code
  {
    id: 'swift-bic-code',
    name: 'SWIFT/BIC Code',
    type: 'financial',
    regex: '[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?',
    description: 'SWIFT/BIC bank identifier code',
    enabled: false, // Disabled by default - can match other codes
    builtIn: true,
    severity: 'medium',
    category: 'finance',
  },
  // US EIN (Employer Identification Number)
  {
    id: 'us-ein',
    name: 'US EIN',
    type: 'identity',
    regex: '[0-9]{2}-[0-9]{7}',
    description: 'US Employer Identification Number',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'finance',
  },
  // VAT Number (EU)
  {
    id: 'eu-vat-number',
    name: 'EU VAT Number',
    type: 'financial',
    regex: '(AT|BE|BG|CY|CZ|DE|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)[A-Z0-9]{8,12}',
    description: 'European Union VAT identification number',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'finance',
  },
];

// ============================================================================
// IDENTITY PATTERNS
// ============================================================================
export const identityPatterns: SecretPattern[] = [
  // US Social Security Number (more specific)
  {
    id: 'us-ssn-formatted',
    name: 'US SSN (Formatted)',
    type: 'ssn',
    regex: '\\b(?!000|666|9\\d{2})\\d{3}-(?!00)\\d{2}-(?!0000)\\d{4}\\b',
    description: 'US Social Security Number (formatted with validation)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'identity',
  },
  // US Passport Number
  {
    id: 'us-passport',
    name: 'US Passport Number',
    type: 'identity',
    regex: 'passport[\\s:#-]*[0-9]{9}',
    description: 'US Passport Number',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'identity',
  },
  // UK National Insurance Number
  {
    id: 'uk-nino',
    name: 'UK National Insurance Number',
    type: 'identity',
    regex: '[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z][0-9]{6}[A-D]',
    description: 'UK National Insurance Number',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'identity',
  },
  // Canadian SIN
  {
    id: 'canadian-sin',
    name: 'Canadian SIN',
    type: 'identity',
    regex: '\\b[0-9]{3}[\\s-]?[0-9]{3}[\\s-]?[0-9]{3}\\b',
    description: 'Canadian Social Insurance Number',
    enabled: false, // Disabled by default - can match phone numbers
    builtIn: true,
    severity: 'high',
    category: 'identity',
  },
];

// ============================================================================
// LEGACY/GENERAL PATTERNS (Original patterns, now with categories)
// ============================================================================
export const generalPatterns: SecretPattern[] = [
  // AWS Keys
  {
    id: 'aws-access-key',
    name: 'AWS Access Key',
    type: 'api_key',
    regex: 'AKIA[0-9A-Z]{16}',
    description: 'AWS Access Key ID (starts with AKIA)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },
  {
    id: 'aws-secret-key',
    name: 'AWS Secret Key',
    type: 'api_key',
    regex: '[0-9a-zA-Z/+]{40}',
    description: 'AWS Secret Access Key (40 character base64)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },

  // GitHub Tokens
  {
    id: 'github-pat',
    name: 'GitHub Personal Access Token',
    type: 'token',
    regex: 'ghp_[a-zA-Z0-9]{36}',
    description: 'GitHub Personal Access Token (ghp_)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  {
    id: 'github-oauth',
    name: 'GitHub OAuth Token',
    type: 'token',
    regex: 'gho_[a-zA-Z0-9]{36}',
    description: 'GitHub OAuth Access Token (gho_)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },
  {
    id: 'github-app',
    name: 'GitHub App Token',
    type: 'token',
    regex: 'ghu_[a-zA-Z0-9]{36}|ghs_[a-zA-Z0-9]{36}',
    description: 'GitHub App Tokens (ghu_, ghs_)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },

  // Stripe Keys
  {
    id: 'stripe-secret',
    name: 'Stripe Secret Key',
    type: 'api_key',
    regex: 'sk_live_[a-zA-Z0-9]{24,}',
    description: 'Stripe Live Secret Key',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'payment',
  },
  {
    id: 'stripe-public',
    name: 'Stripe Publishable Key',
    type: 'api_key',
    regex: 'pk_live_[a-zA-Z0-9]{24,}',
    description: 'Stripe Live Publishable Key',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'payment',
  },
  {
    id: 'stripe-test-secret',
    name: 'Stripe Test Secret Key',
    type: 'api_key',
    regex: 'sk_test_[a-zA-Z0-9]{24,}',
    description: 'Stripe Test Secret Key',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'payment',
  },

  // JWT Tokens
  {
    id: 'jwt-token',
    name: 'JWT Token',
    type: 'token',
    regex: 'eyJ[a-zA-Z0-9_-]*\\.eyJ[a-zA-Z0-9_-]*\\.[a-zA-Z0-9_-]*',
    description: 'JSON Web Token',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'general',
  },

  // Private Keys
  {
    id: 'private-key',
    name: 'Private Key',
    type: 'private_key',
    regex: '-----BEGIN[A-Z ]* PRIVATE KEY-----',
    description: 'PEM encoded private key header',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'general',
  },

  // Database Connection Strings
  {
    id: 'postgres-url',
    name: 'PostgreSQL URL',
    type: 'connection_string',
    regex: 'postgres(ql)?://[^\\s]+:[^\\s]+@[^\\s]+',
    description: 'PostgreSQL connection string with credentials',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },
  {
    id: 'mongodb-url',
    name: 'MongoDB URL',
    type: 'connection_string',
    regex: 'mongodb(\\+srv)?://[^\\s]+:[^\\s]+@[^\\s]+',
    description: 'MongoDB connection string with credentials',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'database',
  },

  // API Keys (Generic patterns)
  {
    id: 'api-key-generic',
    name: 'Generic API Key',
    type: 'api_key',
    regex: '[aA][pP][iI][_-]?[kK][eE][yY][\\s:=]+["\']?[a-zA-Z0-9_-]{20,}["\']?',
    description: 'Generic API key assignment patterns',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'general',
  },

  // Password patterns
  {
    id: 'password-assignment',
    name: 'Password Assignment',
    type: 'password',
    regex: '[pP][aA][sS][sS][wW][oO][rR][dD][\\s:=]+["\']?[^\\s"\']{8,}["\']?',
    description: 'Password assignment in code/config',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'general',
  },

  // Personal Data
  {
    id: 'email-address',
    name: 'Email Address',
    type: 'email',
    regex: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}',
    description: 'Email addresses',
    enabled: true,
    builtIn: true,
    severity: 'low',
    category: 'identity',
  },
  {
    id: 'phone-number',
    name: 'Phone Number',
    type: 'phone',
    regex: '\\b(\\+?1?[-.]?)?\\(?[0-9]{3}\\)?[-.]?[0-9]{3}[-.]?[0-9]{4}\\b',
    description: 'US phone numbers',
    enabled: true,
    builtIn: true,
    severity: 'medium',
    category: 'identity',
  },
  {
    id: 'ssn',
    name: 'Social Security Number',
    type: 'ssn',
    regex: '\\b[0-9]{3}[-]?[0-9]{2}[-]?[0-9]{4}\\b',
    description: 'Social Security Numbers',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'identity',
  },

  // Financial
  {
    id: 'credit-card',
    name: 'Credit Card Number',
    type: 'credit_card',
    regex: '\\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})\\b',
    description: 'Credit card numbers (Visa, MC, Amex, Discover)',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'finance',
  },

  // Slack Tokens
  {
    id: 'slack-token',
    name: 'Slack Token',
    type: 'token',
    regex: 'xox[baprs]-[0-9]{10,13}-[0-9]{10,13}-[a-zA-Z0-9]{24}',
    description: 'Slack API tokens',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },

  // Google API Key
  {
    id: 'google-api-key',
    name: 'Google API Key',
    type: 'api_key',
    regex: 'AIza[0-9A-Za-z_-]{35}',
    description: 'Google API keys',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },

  // Discord Token
  {
    id: 'discord-token',
    name: 'Discord Token',
    type: 'token',
    regex: '[MN][A-Za-z\\d]{23,}\\.[\\w-]{6}\\.[\\w-]{27}',
    description: 'Discord bot/user tokens',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },

  // Heroku API Key
  {
    id: 'heroku-api-key',
    name: 'Heroku API Key',
    type: 'api_key',
    regex: '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}',
    description: 'Heroku API keys (UUID format)',
    enabled: false, // Disabled by default as UUIDs are common
    builtIn: true,
    severity: 'high',
    category: 'cloud',
  },

  // NPM Token
  {
    id: 'npm-token',
    name: 'NPM Token',
    type: 'token',
    regex: 'npm_[a-zA-Z0-9]{36}',
    description: 'NPM access tokens',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'cicd',
  },

  // SendGrid API Key
  {
    id: 'sendgrid-api-key',
    name: 'SendGrid API Key',
    type: 'api_key',
    regex: 'SG\\.[a-zA-Z0-9_-]{22}\\.[a-zA-Z0-9_-]{43}',
    description: 'SendGrid API keys',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },

  // Twilio Keys
  {
    id: 'twilio-api-key',
    name: 'Twilio API Key',
    type: 'api_key',
    regex: 'SK[a-f0-9]{32}',
    description: 'Twilio API keys',
    enabled: true,
    builtIn: true,
    severity: 'high',
    category: 'communication',
  },
];

// ============================================================================
// COMBINED EXPORTS
// ============================================================================

/**
 * All built-in patterns combined into a single array
 * This is the main export for backward compatibility
 */
export const builtInPatterns: SecretPattern[] = [
  ...cloudPatterns,
  ...cicdPatterns,
  ...databasePatterns,
  ...communicationPatterns,
  ...paymentPatterns,
  ...healthcarePatterns,
  ...financePatterns,
  ...identityPatterns,
  ...generalPatterns,
];

/**
 * Patterns organized by category for easy filtering
 */
export const patternsByCategory: Record<PatternCategory, SecretPattern[]> = {
  cloud: cloudPatterns,
  cicd: cicdPatterns,
  database: databasePatterns,
  communication: communicationPatterns,
  payment: paymentPatterns,
  healthcare: healthcarePatterns,
  finance: financePatterns,
  identity: identityPatterns,
  general: generalPatterns,
  // Additional categories from types (empty by default, can be extended)
  security: [],
  personal: [],
  custom: [],
};

/**
 * Get patterns filtered by category
 */
export function getPatternsByCategory(category: PatternCategory): SecretPattern[] {
  return patternsByCategory[category] || [];
}

/**
 * Get patterns filtered by severity
 */
export function getPatternsBySeverity(severity: 'low' | 'medium' | 'high'): SecretPattern[] {
  return builtInPatterns.filter(p => p.severity === severity);
}

/**
 * Get only high severity patterns (for strict mode)
 */
export function getHighSeverityPatterns(): SecretPattern[] {
  return builtInPatterns.filter(p => p.severity === 'high');
}

/**
 * Get enabled patterns only
 */
export function getEnabledPatterns(): SecretPattern[] {
  return builtInPatterns.filter(p => p.enabled);
}

// Get confidence based on pattern type and context
export function getPatternConfidence(pattern: SecretPattern, matchText: string): number {
  let confidence = 0.7; // Base confidence

  // Boost for longer matches
  if (matchText.length > 30) confidence += 0.1;

  // Boost for specific types
  switch (pattern.type) {
    case 'api_key':
      if (matchText.includes('sk_live') || matchText.includes('AKIA')) {
        confidence = 0.95;
      }
      break;
    case 'token':
      if (matchText.startsWith('ghp_') || matchText.startsWith('gho_')) {
        confidence = 0.95;
      }
      break;
    case 'private_key':
      confidence = 0.98;
      break;
    case 'connection_string':
      confidence = 0.9;
      break;
    case 'credit_card':
      // Luhn check could be added here
      confidence = 0.85;
      break;
    case 'email':
      confidence = 0.6; // Lower for emails as they're often intentionally shown
      break;
  }

  return Math.min(confidence, 1.0);
}
