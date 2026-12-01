/**
 * OpenAPI 3 / Swagger Configuration (`backend/src/config/swagger.js`)
 *
 * Purpose:
 *   Generates the OpenAPI 3.0.3 specification for the INVESTRA AI backend using
 *   `swagger-jsdoc` so interactive Swagger UI documentation can be served at
 *   `GET /api-docs` (and raw OpenAPI JSON at `GET /api-docs.json`).
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerJsdoc from 'swagger-jsdoc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const swaggerDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'INVESTRA AI — Backend API',
    version: '1.0.0',
    description:
      'Interactive OpenAPI 3 documentation for the INVESTRA AI Node.js + Express + MongoDB backend. Includes public system & claim-analysis endpoints and JWT-protected user endpoints (Auth, Paper Trading Portfolio, Watchlist, Trade Journal, and Workspace Sync).',
  },
  servers: [
    {
      url: 'http://localhost:5001',
      description: 'Local Development Server',
    },
    {
      url: 'https://pbl-investra-api.vercel.app',
      description: 'Production Server (Vercel)',
    },
  ],
  tags: [
    { name: 'System', description: 'Server status and MongoDB health checks (Public)' },
    { name: 'Claims', description: 'Deterministic Finfluencer Claim Analyzer (Public)' },
    { name: 'Auth', description: 'User registration, login, verification, and account management' },
    { name: 'Portfolio', description: 'Paper trading portfolio, orders, and transactions (JWT Protected)' },
    { name: 'Watchlist', description: 'User stock watchlist management (JWT Protected)' },
    { name: 'Journal', description: 'Personal trade journal notes (JWT Protected)' },
    { name: 'Workspace', description: 'Full-slice workspace state sync (JWT Protected)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Paste a valid JWT token to authorize protected endpoints via the `Authorization: Bearer <token>` header.',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'investra_token',
        description:
          'HTTP-only JWT session cookie automatically set by `POST /api/auth/login` or `POST /api/auth/signup`.',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          ok: { type: 'boolean', example: false },
          error: { type: 'string', example: 'Validation error message.' },
        },
      },
      HealthResponse: {
        type: 'object',
        properties: {
          ok: { type: 'boolean', example: true },
          service: { type: 'string', example: 'investra-backend' },
          db: {
            type: 'object',
            properties: {
              readyState: { type: 'integer', example: 1 },
              connected: { type: 'boolean', example: true },
              mode: { type: 'string', example: 'mongodb_uri' },
              dbName: { type: 'string', example: 'investra' },
            },
          },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      ClaimAnalyzeRequest: {
        type: 'object',
        required: ['text'],
        properties: {
          text: {
            type: 'string',
            minLength: 8,
            maxLength: 3000,
            example:
              'Buy RELIANCE now! Guaranteed 50% return in 2 weeks, target 1800. Sure shot multibagger!',
          },
          symbol: {
            type: 'string',
            description: 'Optional NSE stock symbol override',
            example: 'RELIANCE',
          },
          callDate: {
            type: 'string',
            description: 'Optional historical call date (YYYY-MM-DD) for backtesting',
            example: '2026-08-01',
          },
        },
      },
      SignupRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 60, example: 'Aarav Sharma' },
          email: { type: 'string', format: 'email', example: 'aarav.demo@example.com' },
          password: { type: 'string', minLength: 8, example: 'StrongPass123' },
          experienceLevel: {
            type: 'string',
            enum: ['Beginner', 'Learner', 'Student / Project', 'Experienced'],
            example: 'Beginner',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'aarav.demo@example.com' },
          password: { type: 'string', example: 'StrongPass123' },
        },
      },
      PortfolioOrderRequest: {
        type: 'object',
        required: ['symbol', 'quantity'],
        properties: {
          symbol: { type: 'string', example: 'RELIANCE' },
          quantity: { type: 'integer', minimum: 1, maximum: 1000000, example: 5 },
          price: {
            type: 'number',
            description: 'Optional execution price (validated within ±15% of server reference price)',
            example: 1386,
          },
        },
      },
      WatchlistAddRequest: {
        type: 'object',
        required: ['symbol'],
        properties: {
          symbol: { type: 'string', example: 'TCS' },
        },
      },
      JournalCreateRequest: {
        type: 'object',
        required: ['notes'],
        properties: {
          symbol: { type: 'string', example: 'INFY' },
          sentiment: {
            type: 'string',
            enum: ['Bullish', 'Neutral', 'Bearish'],
            example: 'Bullish',
          },
          tradeType: {
            type: 'string',
            enum: ['BUY', 'SELL', 'OBSERVATION'],
            example: 'OBSERVATION',
          },
          notes: {
            type: 'string',
            maxLength: 600,
            example: 'Watching quarterly earnings support levels before taking a paper position.',
          },
        },
      },
    },
  },
  paths: {
    '/': {
      get: {
        tags: ['System'],
        summary: 'Backend root status',
        description: 'Returns service metadata, health link, docs link, and live MongoDB status.',
        responses: {
          200: {
            description: 'Service is running',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
        },
      },
    },
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Health check & MongoDB connection status',
        description: 'Public endpoint to verify that the Express API and MongoDB database are live.',
        responses: {
          200: {
            description: 'Backend health payload',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
        },
      },
    },
    '/api/claims/analyze': {
      post: {
        tags: ['Claims'],
        summary: 'Analyze a finfluencer stock claim (Public)',
        description:
          'Rule-based scanner that extracts stock symbols, action, prices, hype words, missing stop-loss/SEBI disclosures, transparency score (0–100), risk level, and historical market context.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ClaimAnalyzeRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Claim analyzed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean', example: true },
                    analysis: { type: 'object' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Missing, too short (<8 chars), or too long (>3000 chars) claim text',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/auth/signup': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SignupRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Account created and HTTP-only session cookie set' },
          400: { description: 'Validation failed' },
          409: { description: 'Email already registered' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account (alias of /api/auth/signup)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SignupRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Account created and HTTP-only session cookie set' },
          400: { description: 'Validation failed' },
          409: { description: 'Email already registered' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with email and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated successfully and session cookie set' },
          400: { description: 'Email or password missing' },
          401: { description: 'Invalid credentials' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Clear active session cookie',
        responses: {
          200: { description: 'Logged out successfully' },
        },
      },
    },
    '/api/auth/verify-email': {
      get: {
        tags: ['Auth'],
        summary: 'Verify email address via query token',
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: true,
            schema: { type: 'string' },
            description: 'Verification token from email link',
          },
        ],
        responses: {
          200: { description: 'Email verified successfully' },
          400: { description: 'Missing or invalid token' },
          410: { description: 'Verification token expired' },
        },
      },
      post: {
        tags: ['Auth'],
        summary: 'Verify email address via JSON body token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: {
                  token: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Email verified successfully' },
          400: { description: 'Missing or invalid token' },
          410: { description: 'Verification token expired' },
        },
      },
    },
    '/api/auth/resend-verification': {
      post: {
        tags: ['Auth'],
        summary: 'Resend email verification link',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Verification email resent (or already verified)' },
          400: { description: 'Email required' },
          404: { description: 'Account not found' },
          429: { description: 'Cooldown or rate limit active' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user and workspace',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: { description: 'Authenticated user profile and workspace' },
          401: { description: 'Authentication required or session expired' },
        },
      },
    },
    '/api/auth/profile': {
      patch: {
        tags: ['Auth'],
        summary: 'Update authenticated user profile',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 60 },
                  experienceLevel: {
                    type: 'string',
                    enum: ['Beginner', 'Learner', 'Student / Project', 'Experienced'],
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Profile updated' },
          400: { description: 'Validation error' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change authenticated user password',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password updated successfully' },
          400: { description: 'Validation error' },
          401: { description: 'Invalid current password or unauthorized' },
        },
      },
    },
    '/api/portfolio': {
      get: {
        tags: ['Portfolio'],
        summary: 'Get user virtual portfolio and P&L summary',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: { description: 'Portfolio cash, holdings, transactions, and computed summary' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/portfolio/transactions': {
      get: {
        tags: ['Portfolio'],
        summary: 'List user paper-trading transactions',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'type',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['BUY', 'SELL'] },
          },
          {
            name: 'symbol',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            example: 'RELIANCE',
          },
        ],
        responses: {
          200: { description: 'Filtered list of transactions' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/portfolio/buy': {
      post: {
        tags: ['Portfolio'],
        summary: 'Execute a virtual BUY order',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PortfolioOrderRequest' },
            },
          },
        },
        responses: {
          201: { description: 'BUY order executed and saved to MongoDB' },
          400: { description: 'Invalid quantity or insufficient virtual balance' },
          401: { description: 'Authentication required' },
          404: { description: 'Unknown stock symbol' },
        },
      },
    },
    '/api/portfolio/sell': {
      post: {
        tags: ['Portfolio'],
        summary: 'Execute a virtual SELL order',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PortfolioOrderRequest' },
            },
          },
        },
        responses: {
          201: { description: 'SELL order executed and realized P&L recorded' },
          400: { description: 'Invalid quantity or insufficient owned shares' },
          401: { description: 'Authentication required' },
          404: { description: 'Unknown stock symbol' },
        },
      },
    },
    '/api/portfolio/reset': {
      post: {
        tags: ['Portfolio'],
        summary: 'Reset virtual portfolio to ₹10,00,000',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: { description: 'Portfolio reset to initial capital' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/watchlist': {
      get: {
        tags: ['Watchlist'],
        summary: 'Get user stock watchlist',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: { description: 'List of starred NSE symbols' },
          401: { description: 'Authentication required' },
        },
      },
      post: {
        tags: ['Watchlist'],
        summary: 'Add a stock symbol to watchlist',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/WatchlistAddRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Stock added to watchlist' },
          400: { description: 'Missing symbol or watchlist limit reached' },
          401: { description: 'Authentication required' },
          404: { description: 'Unknown NSE symbol' },
        },
      },
    },
    '/api/watchlist/{symbol}': {
      delete: {
        tags: ['Watchlist'],
        summary: 'Remove a stock symbol from watchlist',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'TCS',
          },
        ],
        responses: {
          200: { description: 'Stock removed from watchlist' },
          400: { description: 'Missing symbol' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/journal': {
      get: {
        tags: ['Journal'],
        summary: 'List user trade journal entries',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'symbol',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            example: 'TCS',
          },
        ],
        responses: {
          200: { description: 'List of journal entries' },
          401: { description: 'Authentication required' },
        },
      },
      post: {
        tags: ['Journal'],
        summary: 'Create a trade journal entry',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/JournalCreateRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Journal entry saved' },
          400: { description: 'Missing or over-length (>600 chars) notes' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/journal/{id}': {
      delete: {
        tags: ['Journal'],
        summary: 'Delete a trade journal entry by ID',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Journal entry deleted' },
          401: { description: 'Authentication required' },
          404: { description: 'Journal entry not found' },
        },
      },
    },
    '/api/workspace': {
      get: {
        tags: ['Workspace'],
        summary: 'Fetch full user workspace document',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: { description: 'Complete isolated user workspace' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/workspace/portfolio': {
      put: {
        tags: ['Workspace'],
        summary: 'Sync full portfolio slice',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['portfolio'],
                properties: { portfolio: { type: 'object' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Portfolio synced' },
          400: { description: 'Invalid portfolio payload' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/workspace/watchlist': {
      put: {
        tags: ['Workspace'],
        summary: 'Sync watchlist symbols array',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['watchlist'],
                properties: {
                  watchlist: { type: 'array', items: { type: 'string' }, example: ['RELIANCE', 'TCS'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Watchlist synced' },
          400: { description: 'watchlist must be an array' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/workspace/compare': {
      put: {
        tags: ['Workspace'],
        summary: 'Sync compare stock symbols (up to 3)',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['compareSymbols'],
                properties: {
                  compareSymbols: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['TCS', 'INFY'],
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Compare symbols synced' },
          400: { description: 'compareSymbols must be an array' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/workspace/finfluencers': {
      put: {
        tags: ['Workspace'],
        summary: 'Sync user-entered finfluencer profiles and calls',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  finfluencerProfiles: { type: 'array', items: { type: 'object' } },
                  finfluencerCalls: { type: 'array', items: { type: 'object' } },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Finfluencer workspace synced' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/workspace/journal': {
      put: {
        tags: ['Workspace'],
        summary: 'Sync trade journal entries array',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tradeJournal'],
                properties: {
                  tradeJournal: { type: 'array', items: { type: 'object' } },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Trade journal synced' },
          400: { description: 'tradeJournal must be an array' },
          401: { description: 'Authentication required' },
        },
      },
    },
  },
};

export const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: [path.resolve(__dirname, '../routes/*.js')],
});

export default swaggerSpec;
