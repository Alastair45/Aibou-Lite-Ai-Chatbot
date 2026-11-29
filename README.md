# Aibou: A Lite AI Chatbot Powered by Gemini

**Aibou** is a full-stack, responsive AI chatbot web application developed as a Final Project for a Platform Technologies subject. It integrates the Google Gemini API, stores users and conversations in MongoDB, and provides secure authentication, persistent chat history, rate limiting, and a Gemini-inspired dark interface.

> Repository: [Nathaniel Tabion/Aibou-A-Lite-AI-Chatbot-Powered-by-Gemini](https://github.com/2368292-stack/Nathaniel-Tabion-Aibou-A-Lite-AI-Chatbot-Powered-by-Gemini)

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Google OAuth Setup](#google-oauth-setup)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Database Collections](#database-collections)
- [Security Implementation](#security-implementation)
- [Chat and Gemini Behavior](#chat-and-gemini-behavior)
- [Testing](#testing)
- [Deployment](#deployment)
- [Limitations](#limitations)
- [Future Enhancements](#future-enhancements)
- [Author](#author)
- [Acknowledgments](#acknowledgments)
- [License](#license)

## Project Overview

Aibou allows an authenticated user to create multiple conversations, exchange messages with Gemini, reopen previous conversations, and delete conversations and their related messages. A separate conversation list is maintained for each account, and conversation data is persisted in MongoDB.

The application demonstrates several Platform Technologies concepts, including:

- Client-server communication
- REST API development
- Database integration
- Session management
- Authentication and authorization
- HTTP security
- Request throttling
- External AI API integration
- Responsive web application design
- Environment-based configuration

## Features

### Authentication

- Email and password signup
- Email and password login
- Google SSO sign-in support
- MongoDB-backed persistent sessions
- Password hashing with bcrypt
- Session regeneration after authentication
- Sign-out functionality
- Per-user conversation ownership

### Chat

- Multiple saved conversations
- Persistent chat history
- New chat creation
- Conversation selection from a Recent panel
- Conversation deletion
- Gemini AI responses
- Primary model and lite fallback model
- Graceful local fallback during API capacity problems
- Loading animation while the AI is responding
- Disabled text input and send button during an active request
- Markdown-style formatting cleanup
- Responsive Gemini-inspired interface

### Interface

- Dark theme by default
- Blue, green, and teal gradient accents
- Animated page and message transitions
- Desktop sidebar
- Responsive mobile layout
- Conversation options menu
- Login/signup card layout
- Reduced-motion accessibility support

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | Express Session, Passport, bcryptjs |
| Google SSO | Passport Google OAuth 2.0 |
| AI | Google Gemini API |
| Security | Helmet, express-rate-limit |
| Session Store | connect-mongo |
| Configuration | dotenv |

## System Architecture

```text
Browser
  │
  ├── HTML / CSS / JavaScript
  │
  ▼
Express.js Server
  ├── Authentication and sessions
  ├── REST API routes
  ├── Gemini API communication
  ├── Validation and rate limiting
  │
  ├──────────────► MongoDB
  │                 ├── Users
  │                 ├── Conversations
  │                 ├── Messages
  │                 └── Sessions
  │
  └──────────────► Google Gemini API
```

## Project Structure

```text
Aibou-A-Lite-AI-Chatbot-Powered-by-Gemini/
├── public/
│   ├── app.js
│   ├── index.html
│   ├── server.js
│   └── style.css
├── node_modules/          # Installed dependencies
├── .env                   # Private environment variables
├── .gitignore
├── package-lock.json
├── package.json
└── README.md
```

## Prerequisites

Install the following before running the project:

- [Node.js](https://nodejs.org/) version 18 or newer
- [MongoDB Atlas](https://www.mongodb.com/atlas) account or local MongoDB installation
- [Google AI Studio](https://aistudio.google.com/) account and Gemini API key
- Optional: Google Cloud account for Google OAuth SSO
- Modern browser such as Chrome, Edge, or Firefox

## Installation and Setup

### 1. Clone the Repository

```powershell
 git clone https://github.com/2368292-stack/Nathaniel-Tabion-Aibou-A-Lite-AI-Chatbot-Powered-by-Gemini.git
 cd Nathaniel-Tabion-Aibou-A-Lite-AI-Chatbot-Powered-by-Gemini
```

### 2. Install Dependencies

```powershell
npm install
```

### 3. Create the Environment File

Create a `.env` file in the project root:

```env
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/DATABASE_NAME
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
SESSION_SECRET=replace_with_a_long_random_secret
PORT=3000
NODE_ENV=development

# Optional Google SSO configuration
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

Do not commit `.env` or any real API key to GitHub. The project `.gitignore` is intended to exclude `.env`.

### 4. Start the Application

```powershell
npm start
```

Open:

```text
http://localhost:3000
```

## Environment Variables

| Variable | Required | Description |
|---|---:|---|
| `MONGODB_URI` | Yes | MongoDB Atlas or local database connection string |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `GEMINI_MODEL` | No | Primary Gemini model |
| `GEMINI_FALLBACK_MODEL` | No | Lite model used after API capacity/rate-limit failure |
| `SESSION_SECRET` | Yes | Secret used to sign and protect session cookies |
| `PORT` | No | Server port; defaults to `3000` |
| `NODE_ENV` | No | Set to `production` on hosted platforms |
| `GOOGLE_CLIENT_ID` | No | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth client secret |

## Google OAuth Setup

Google SSO is optional. To enable it:

1. Open the Google Cloud Console.
2. Create or select a project.
3. Configure the OAuth consent screen.
4. Create an **OAuth 2.0 Client ID** with an application type of **Web application**.
5. Add the following local redirect URI:

```text
http://localhost:3000/api/auth/google/callback
```

6. Add the client ID and secret to `.env`.
7. Restart the server.

For deployment, add the deployed callback URI as well:

```text
https://YOUR-DOMAIN/api/auth/google/callback
```

## API Endpoints

### Health

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/api/health` | No | Reports server and database status |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Create a local account |
| POST | `/api/auth/login` | Sign in with email and password |
| POST | `/api/auth/logout` | End the current session |
| GET | `/api/auth/me` | Retrieve the current authenticated user |
| GET | `/api/auth/google` | Start Google SSO |
| GET | `/api/auth/google/callback` | Google OAuth callback |

### Conversations

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/chats` | List the signed-in user's conversations |
| POST | `/api/chats` | Create a conversation |
| GET | `/api/chats/:id/messages` | Get messages in a conversation |
| DELETE | `/api/chats/:id` | Delete a conversation and all of its messages |

### Chat

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | Send a user message and receive a Gemini response |

Example request:

```json
{
  "text": "Explain artificial intelligence simply",
  "conversationId": "MongoDBConversationId"
}
```

Example response:

```json
{
  "conversationId": "MongoDBConversationId",
  "userMessage": {
    "sender": "user",
    "text": "Explain artificial intelligence simply"
  },
  "botMessage": {
    "sender": "bot",
    "text": "Artificial intelligence is..."
  }
}
```

## Database Collections

The application uses the following MongoDB collections:

### `users`

Stores account name, normalized email address, bcrypt password hash, optional Google ID, and creation date.

### `conversations`

Stores conversation title and ownership using `userId`. It also tracks creation and update timestamps.

### `messages`

Stores each user or bot message with its parent `conversationId`, sender, text, and creation date.

### `sessions`

Managed by `connect-mongo`, storing server-side Express session data for persistent login state.

## Security Implementation

Aibou includes the following protections:

- bcrypt password hashing with cost factor 12
- Minimum password length of 8 characters
- Blocking common weak passwords
- Backend email format validation
- Trimmed and lowercase email normalization
- Strict string checks to reduce NoSQL injection risk
- Generic login failure message
- Per-IP signup and login rate limiting
- Per-user chat request limiting
- MongoDB-backed persistent sessions
- HTTP-only session cookies
- Secure session cookies in production
- SameSite cookie protection
- Session regeneration after successful authentication
- Helmet security headers
- Conversation ownership checks
- API keys and credentials stored in `.env`
- `.env` excluded through `.gitignore`

## Chat and Gemini Behavior

Conversation history is sent with recent messages to Gemini so the model can maintain context. The application also:

- Uses `GEMINI_MODEL` as the primary model.
- Uses `GEMINI_FALLBACK_MODEL` after 429 or 503 capacity/rate-limit responses.
- Waits approximately 1.5 seconds before the fallback attempt.
- Returns a friendly local response if the Gemini request remains unavailable.
- Removes common Markdown bold markers before displaying bot text.
- Shows a three-dot typing animation while a response is pending.
- Disables the input field and send button while a request is in progress.

## Testing

### Manual Tests

Test the following features before submission:

1. Open the application and verify the login screen appears.
2. Switch to the signup form.
3. Test signup with invalid and valid passwords.
4. Verify the account is stored in MongoDB.
5. Log in and confirm conversations are private to that account.
6. Create a new chat.
7. Send a message and verify the typing animation appears.
8. Confirm the Gemini or fallback response appears.
9. Reload the page and confirm chat history remains saved.
10. Open another conversation from the Recent panel.
11. Delete a conversation and confirm its messages are removed.
12. Log out and verify the chat cannot be accessed.
13. Test invalid login credentials.
14. Test rate limits by sending repeated authentication requests.

### Health Check

```powershell
Invoke-RestMethod -Uri http://localhost:3000/api/health
```

## Deployment

For deployment on a platform such as Render:

1. Push the project to GitHub.
2. Create a Web Service.
3. Use `npm install` as the build command.
4. Use `npm start` as the start command.
5. Configure environment variables from `.env` in the hosting dashboard.
6. Set `NODE_ENV=production`.
7. Set `PORT` to the platform-provided port when required.
8. Add MongoDB Atlas Network Access for the hosting provider.
9. Add the production Google OAuth callback URI when SSO is enabled.
10. Verify the production HTTPS URL and health endpoint.

Session cookies are automatically configured as secure when `NODE_ENV=production`.

## Limitations

- Gemini availability depends on API quotas and provider capacity.
- Google OAuth requires valid external credentials.
- Email/password accounts do not currently include email verification or password recovery.
- The app may require internet access for Gemini API requests.
- The fallback response is rule-based and not an AI-generated answer.
- API model names can change as Google updates its AI platform.

## Future Enhancements

- Email verification for signup
- Forgot-password and reset-token flow
- Profile settings and avatar support
- Conversation renaming
- Message search
- Markdown rendering with safe HTML sanitization
- Export conversation history
- Voice input and text-to-speech
- Multiple AI model selection
- PWA/offline support
- Automated test suite
- Docker deployment
- Admin dashboard
- Role-based access control

## Author

**Nathaniel Joe Tabion**

BS Computer Science / Platform Technologies Final Project

## Acknowledgments

- Google Gemini API
- Google AI Studio
- MongoDB Atlas
- Express.js and Node.js communities
- Open-source packages used in this project

## License

This project is developed for educational purposes. Add or change the license according to the course and institutional requirements before public distribution.
