# Aibou: A Lite AI Chatbot Powered by Gemini

Aibou is a responsive AI chatbot that provides email/password accounts, persistent conversations, and Gemini-powered responses. Aibou partially fulfills the Platform Technology subject requirements by demonstrating client-server communication, REST APIs, MongoDB integration, authentication, session management, security, rate limiting, and Google Gemini AI integration.

**Live application:** https://aibou-lite-ai-chatbot.onrender.com/

## Features

- Email and password authentication
- MongoDB-backed accounts and chat sessions
- Multiple saved conversations
- Persistent user and assistant messages
- Automatic Gemini-generated conversation titles
- Conversation selection and deletion
- Loading animation and responsive Gemini-inspired interface
- Password confirmation and password hashing with bcrypt
- Session regeneration, HTTP-only cookies, Helmet, and rate limiting

## How It Works

Users sign in or create an account, create or reopen conversations, and send messages through the web interface. The Express server authenticates each request, retrieves the conversation history, sends the message context to Google Gemini, saves the response in MongoDB, and updates the conversation title after the first exchange.

The application also limits frequent requests and uses a fallback response when the Gemini API is unavailable.

## Technology Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js and Express
- **Database:** MongoDB and Mongoose
- **Authentication:** Express Session and bcryptjs
- **AI:** Google Gemini API
- **Security:** Helmet and express-rate-limit
