require('dotenv').config();

const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const MongoStore = require('connect-mongo').MongoStore;
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const mongoUri = process.env.MONGODB_URI;
const hasMongoConfig = Boolean(
  mongoUri &&
  mongoUri !== 'mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/DATABASE_NAME' &&
  !mongoUri.includes('USERNAME') &&
  !mongoUri.includes('PASSWORD')
);

if (isProduction && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is required in production');
  process.exit(1);
}

if (isProduction && !hasMongoConfig) {
  console.error('A valid MONGODB_URI is required in production');
  process.exit(1);
}

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '64kb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'local-development-session-secret',
  resave: false,
  saveUninitialized: false,
  ...(hasMongoConfig ? { store: MongoStore.create({ mongoUrl: mongoUri }) } : {}),
  cookie: {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    secure: isProduction
  }
}));
app.use(express.static(path.join(__dirname)));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, default: null },
  createdAt: { type: Date, default: Date.now }
});

const conversationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'New chat' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const messageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
  sender: { type: String, enum: ['user', 'bot'], required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Conversation = mongoose.model('Conversation', conversationSchema);
const Message = mongoose.model('Message', messageSchema);

async function connectDB() {
  if (!hasMongoConfig) {
    throw new Error('MONGODB_URI is missing or still contains placeholders');
  }
  await mongoose.connect(mongoUri);

  console.log('Connected to MongoDB');
}

function generateLocalFallback(userText) {
  const text = userText.toLowerCase();
  if (text.includes('hello') || text.includes('hi')) return 'Hi there! How can I help you?';
  if (text.includes('help')) return 'Sure! Tell me what you would like help with.';
  if (text.includes('thank')) return "You're welcome!";
  if (text.includes('bye')) return 'Goodbye! Have a great day!';
  if (text.includes('time')) return `The current time is ${new Date().toLocaleTimeString()}.`;
  return "I'm getting a lot of traffic right now—try sending that again in a few seconds!";
}

async function generateGeminiReply(text, history = []) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is missing from .env');

  const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.8-flash';
  const contents = history.slice(-12).map(message => ({
    role: message.sender === 'user' ? 'user' : 'model',
    parts: [{ text: message.text }]
  }));
  contents.push({ role: 'user', parts: [{ text }] });

  async function requestModel(model) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents })
    });
    const data = await response.json();
    return { response, data };
  }

  try {
    let result = await requestModel(primaryModel);

    if (!result.response.ok && (result.response.status === 429 || result.response.status === 503)) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      result = await requestModel(fallbackModel);
    }

    if (result.response.ok) {
      const reply = result.data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
      if (reply) return reply;
    }
  } catch (error) {
    console.error('Gemini request failed:', error.message);
  }

  return generateLocalFallback(text);
}

const authChatLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'You are sending messages too quickly. Please wait a moment.' }
});

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in' });
  next();
}

app.get('/api/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({ status: isConnected ? 'ok' : 'error', database: isConnected ? 'connected' : 'disconnected' });
});

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many signup attempts. Please try again later.' }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' }
});

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const weakPasswords = new Set(['password', '12345678', '123456789', 'qwerty123', 'admin123']);

app.post('/api/auth/signup', signupLimiter, async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || typeof confirmPassword !== 'string') {
      return res.status(400).json({ error: 'Name, email, password, and password confirmation must be text' });
    }

    const cleanName = name.trim();
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanName || !emailPattern.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid name and email address' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be 8 to 128 characters' });
    }
    if (weakPasswords.has(password.toLowerCase())) {
      return res.status(400).json({ error: 'Choose a stronger password' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: cleanName, email: cleanEmail, passwordHash });

    req.session.regenerate(error => {
      if (error) return res.status(500).json({ error: 'Unable to create session' });
      req.session.userId = user._id;
      req.session.userName = user.name;
      res.status(201).json({ id: user._id, name: user.name, email: user.email });
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Unable to create account' });
  }
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const cleanEmail = email.toLowerCase().trim();
    if (!emailPattern.test(cleanEmail)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    req.session.regenerate(error => {
      if (error) return res.status(500).json({ error: 'Unable to create session' });
      req.session.userId = user._id;
      req.session.userName = user.name;
      res.json({ id: user._id, name: user.name, email: user.email });
    });
  } catch (error) {
    res.status(500).json({ error: 'Unable to log in' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ user: null });
  res.json({ user: { id: req.session.userId, name: req.session.userName } });
});

app.get('/api/chats', requireAuth, async (req, res) => {
  try {
    const chats = await Conversation.find({ userId: req.session.userId }).sort({ updatedAt: -1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ error: 'Unable to retrieve chats' });
  }
});

app.post('/api/chats', requireAuth, async (req, res) => {
  try {
    const chat = await Conversation.create({ userId: req.session.userId, title: req.body.title || 'New chat' });
    res.status(201).json(chat);
  } catch (error) {
    res.status(500).json({ error: 'Unable to create chat' });
  }
});

app.delete('/api/chats/:id', requireAuth, async (req, res) => {
  try {
    const chat = await Conversation.findOne({ _id: req.params.id, userId: req.session.userId });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    await Message.deleteMany({ conversationId: chat._id });
    await chat.deleteOne();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Unable to delete chat' });
  }
});

app.get('/api/chats/:id/messages', requireAuth, async (req, res) => {
  try {
    const chat = await Conversation.findOne({ _id: req.params.id, userId: req.session.userId });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    const messages = await Message.find({ conversationId: chat._id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: 'Unable to retrieve messages' });
  }
});

app.post('/api/chat', requireAuth, authChatLimit, async (req, res) => {
  try {
    const { text, conversationId } = req.body;
    if (typeof text !== 'string' || text.trim() === '') return res.status(400).json({ error: 'Message cannot be empty' });
    if (text.length > 4000) return res.status(400).json({ error: 'Message must be 4000 characters or fewer' });

    let conversation;
    if (typeof conversationId === 'string' && mongoose.isValidObjectId(conversationId)) {
      conversation = await Conversation.findOne({ _id: conversationId, userId: req.session.userId });
    }
    if (!conversation) {
      conversation = await Conversation.create({ userId: req.session.userId, title: 'New chat' });
    }

    const shouldNameConversation = conversation.title === 'New chat';

    const history = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1 });
    const userMessage = await Message.create({ conversationId: conversation._id, sender: 'user', text: text.trim() });

    let botMessage;
    let replyText;
    try {
      replyText = await generateGeminiReply(text.trim(), history);
      botMessage = await Message.create({ conversationId: conversation._id, sender: 'bot', text: replyText });
    } catch (error) {
      await userMessage.deleteOne();
      throw error;
    }

    if (shouldNameConversation) {
      try {
        const title = await generateConversationTitle(text.trim(), replyText);
        conversation.title = title;
        await conversation.save();
      } catch (error) {
        console.error('Failed to generate conversation title:', error.message);
      }
    }

    conversation.updatedAt = new Date();
    await conversation.save();
    res.status(201).json({ conversationId: conversation._id, userMessage, botMessage });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Unable to save message' });
  }
});

function createFallbackTitle(text) {
  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/^[^\w]*(hello|hi|hey)[,!\s]*/i, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/^([?.!]+\s*)/, '')
    .trim();

  if (!cleaned) return 'New conversation';

  const words = cleaned.split(' ');
  let title = '';
  for (const word of words) {
    if ((title + ' ' + word).trim().length > 48) break;
    title = `${title} ${word}`.trim();
  }

  title = title.replace(/[?.!,;:\s]+$/g, '').trim();
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : 'New conversation';
}

async function generateConversationTitle(userText, botText) {
  const fallbackTitle = createFallbackTitle(userText);
  if (!process.env.GEMINI_API_KEY) return fallbackTitle;

  const prompt = `Create a concise conversation title of 3-6 words based on this exchange. Use a natural title style, omit punctuation and filler words, and do not include quotes or prefixes.\n\nUser: ${userText.slice(0, 1500)}\nAssistant: ${botText.slice(0, 1500)}\n\nTitle:`;
  const models = [
    process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.5-flash-lite'
  ];

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 24 }
        })
      });

      const data = await response.json();
      if (!response.ok) continue;

      const title = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim()
        .replace(/^["']|["']$/g, '')
        .replace(/^title:\s*/i, '')
        .replace(/\s+/g, ' ')
        .replace(/[?.!,;:]+$/g, '')
        .trim();

      if (title) return title.slice(0, 60);
    } catch (error) {
      console.error('Conversation title generation failed:', error.message);
    }
  }

  return fallbackTitle;
}

app.post('/api/conversation/title', requireAuth, async (req, res) => {
  try {
    const { userText, botText } = req.body;
    if (typeof userText !== 'string' || typeof botText !== 'string') {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const title = await generateConversationTitle(userText, botText);
    res.json({ title });
  } catch (error) {
    res.status(500).json({ error: 'Unable to generate title' });
  }
});

async function startServer() {
  app.listen(PORT, '0.0.0.0', () => console.log(`Server running on port ${PORT}`));

  try {
    await connectDB();
  } catch (error) {
    console.error('Database unavailable:', error.message);
  }
}

startServer();