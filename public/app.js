const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const authName = document.getElementById('auth-name');
const nameField = document.getElementById('name-field');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const authConfirmPassword = document.getElementById('auth-confirm-password');
const confirmPasswordField = document.getElementById('confirm-password-field');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');
const authSwitch = document.getElementById('auth-switch');

const chatBox = document.getElementById('chat-box');
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const chatList = document.getElementById('chat-list');
const newChatButton = document.getElementById('new-chat');
const logoutButton = document.getElementById('logout-button');
const accountName = document.getElementById('account-name');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const mobileLayout = window.matchMedia('(max-width: 760px)');

let activeConversationId = null;
let isSignup = false;

function addMessage(sender, text) {
  const welcome = document.getElementById('welcome');
  if (welcome) welcome.remove();
  const row = document.createElement('div');
  row.className = `message-row ${sender === 'user' ? 'user-row' : 'bot-row'}`;
  const bubble = document.createElement('div');
  bubble.className = sender === 'user' ? 'user-msg' : 'bot-msg';
  bubble.textContent = sender === 'bot' ? cleanReplyText(text) : text;
  row.appendChild(bubble);
  chatBox.appendChild(row);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function cleanReplyText(text) {
  return String(text)
    .replace(/```[\w-]*\s*\n?/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!?\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/^\s*[-+]\s+/gm, '• ')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\*\*(.*?)\*\*/gs, '$1')
    .replace(/__(.*?)__/gs, '$1')
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '$1')
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, '$1')
    .replace(/~~(.*?)~~/gs, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function closeMobileSidebar() {
  appShell.classList.remove('sidebar-open');
  sidebarToggle.setAttribute('aria-expanded', 'false');
  sidebarToggle.setAttribute('aria-label', 'Open navigation');
}

function updateSidebarLayout() {
  if (mobileLayout.matches) {
    appShell.classList.remove('sidebar-collapsed');
    closeMobileSidebar();
  } else {
    appShell.classList.remove('sidebar-open');
    sidebarToggle.setAttribute('aria-expanded', String(!appShell.classList.contains('sidebar-collapsed')));
    sidebarToggle.setAttribute('aria-label', appShell.classList.contains('sidebar-collapsed') ? 'Open sidebar' : 'Collapse sidebar');
  }
}

sidebarToggle.addEventListener('click', () => {
  if (mobileLayout.matches) {
    const isOpen = appShell.classList.toggle('sidebar-open');
    sidebarToggle.setAttribute('aria-expanded', String(isOpen));
    sidebarToggle.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
    return;
  }

  const isCollapsed = appShell.classList.toggle('sidebar-collapsed');
  sidebarToggle.setAttribute('aria-expanded', String(!isCollapsed));
  sidebarToggle.setAttribute('aria-label', isCollapsed ? 'Open sidebar' : 'Collapse sidebar');
});

sidebarBackdrop.addEventListener('click', closeMobileSidebar);
mobileLayout.addEventListener('change', updateSidebarLayout);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMobileSidebar();
});
updateSidebarLayout();

function addLoadingMessage() {
  const row = document.createElement('div');
  row.className = 'message-row bot-row';
  row.id = 'loading-message';
  row.innerHTML = '<div class="bot-msg typing"><span></span><span></span><span></span></div>';
  chatBox.appendChild(row);
  chatBox.scrollTop = chatBox.scrollHeight;
  return row;
}

function removeLoadingMessage() {
  document.getElementById('loading-message')?.remove();
}

async function loadChats() {
  try {
    const response = await fetch('/api/chats');
    if (response.status === 401) return showAuth();
    if (!response.ok) throw new Error('Unable to reach the server');
    const chats = await response.json();
    chatList.innerHTML = '';

    chats.forEach(chat => {
      const item = document.createElement('div');
      item.className = `chat-item${chat._id === activeConversationId ? ' active' : ''}`;

      const title = document.createElement('button');
      title.className = 'chat-title';
      title.type = 'button';
      title.textContent = chat.title;
      title.addEventListener('click', () => openChat(chat._id));

      const menuButton = document.createElement('button');
      menuButton.className = 'delete-chat';
      menuButton.type = 'button';
      menuButton.textContent = '⋯';
      menuButton.title = 'Chat options';
      menuButton.setAttribute('aria-label', 'Chat options');

      const menu = document.createElement('div');
      menu.className = 'chat-options-menu';
      menu.innerHTML = '<button type="button" class="chat-option-delete">Delete conversation</button>';

      menuButton.addEventListener('click', event => {
        event.stopPropagation();
        document.querySelectorAll('.chat-options-menu.open').forEach(openMenu => {
          if (openMenu !== menu) openMenu.classList.remove('open');
        });
        menu.classList.toggle('open');
      });

      menu.querySelector('.chat-option-delete').addEventListener('click', async event => {
        event.stopPropagation();
        menu.classList.remove('open');
        await deleteChat(chat._id);
      });

      item.append(title, menuButton, menu);
      chatList.appendChild(item);
    });
  } catch (error) {
    authError.textContent = 'Server unavailable. Please refresh the page.';
  }
}

async function openChat(conversationId) {
  activeConversationId = conversationId;
  chatBox.innerHTML = '';
  const response = await fetch(`/api/chats/${conversationId}/messages`);
  if (!response.ok) return;
  const messages = await response.json();
  messages.forEach(message => addMessage(message.sender, message.text));
  await loadChats();
}

async function createChat() {
  activeConversationId = null;
  chatBox.innerHTML = '<div id="welcome" class="welcome"><div class="welcome-mark">✦</div><h1>How can I help you today?</h1></div>';
  userInput.focus();
  await loadChats();
}

async function deleteChat(conversationId) {
  if (!confirm('Delete this conversation and all of its messages?')) return;

  const response = await fetch(`/api/chats/${conversationId}`, { method: 'DELETE' });
  if (!response.ok) {
    authError.textContent = 'Unable to delete the conversation.';
    return;
  }

  if (activeConversationId === conversationId) await createChat();
  await loadChats();
}

function showAuth() {
  authScreen.classList.remove('hidden');
  appShell.classList.add('hidden');
}

async function showApp() {
  const response = await fetch('/api/auth/me');
  if (!response.ok) return showAuth();
  const data = await response.json();
  accountName.textContent = data.user.name;
  authScreen.classList.add('hidden');
  appShell.classList.remove('hidden');

  await loadChats();
  const chatsResponse = await fetch('/api/chats');
  const chats = await chatsResponse.json();
  if (chats.length) await openChat(chats[0]._id);
  else await createChat();
}

authSwitch.addEventListener('click', () => {
  isSignup = !isSignup;
  nameField.classList.toggle('hidden', !isSignup);
  confirmPasswordField.classList.toggle('hidden', !isSignup);
  authConfirmPassword.required = isSignup;
  authConfirmPassword.value = '';
  authTitle.textContent = isSignup ? 'Create your account' : 'Welcome back';
  authSubtitle.textContent = isSignup ? 'Create your account for Aibou: A Lite AI Chatbot Powered by Gemini' : 'Sign in to Aibou: A Lite AI Chatbot Powered by Gemini';
  authSubmit.textContent = isSignup ? 'Create account' : 'Sign in';
  authSwitch.textContent = isSignup ? 'Already have an account? Sign in' : 'New here? Create an account';
  authPassword.autocomplete = isSignup ? 'new-password' : 'current-password';
  authError.textContent = '';
});

authForm.addEventListener('submit', async event => {
  event.preventEvent?.();
  event.preventDefault();
  authError.textContent = '';
  const payload = {
    email: authEmail.value.trim(),
    password: authPassword.value,
    ...(isSignup ? {
      name: authName.value.trim(),
      confirmPassword: authConfirmPassword.value
    } : {})
  };

  if (isSignup && authPassword.value !== authConfirmPassword.value) {
    authError.textContent = 'Passwords do not match.';
    authConfirmPassword.focus();
    return;
  }

  try {
    const response = await fetch(isSignup ? '/api/auth/signup' : '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Authentication failed');
    authPassword.value = '';
    authConfirmPassword.value = '';
    await showApp();
  } catch (error) {
    if (error instanceof TypeError) {
      authError.textContent = 'Unable to reach the server. Start it with npm start, then try again.';
    } else {
      authError.textContent = error.message;
    }
  }
});

logoutButton.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  activeConversationId = null;
  showAuth();
});

newChatButton.addEventListener('click', createChat);

chatForm.addEventListener('submit', async event => {
  event.preventDefault();
  const text = userInput.value.trim();
  if (!text) return;

  userInput.value = '';
  userInput.disabled = true;
  userInput.placeholder = 'Aibou is thinking...';
  const sendButton = chatForm.querySelector('.send-button');
  sendButton.disabled = true;

  addMessage('user', text);
  addLoadingMessage();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, conversationId: activeConversationId })
    });
    const data = await response.json();
    removeLoadingMessage();
    if (!response.ok) throw new Error(data.error || 'Unable to get a reply');
    activeConversationId = data.conversationId;
    addMessage('bot', cleanReplyText(data.botMessage.text));
    await loadChats();
  } catch (error) {
    removeLoadingMessage();
    addMessage('bot', cleanReplyText(error.message));
  } finally {
    userInput.disabled = false;
    userInput.placeholder = 'Ask Aibou';
    sendButton.disabled = false;
    userInput.focus();
  }
});

document.addEventListener('DOMContentLoaded', showApp);
document.addEventListener('click', () => {
  document.querySelectorAll('.chat-options-menu.open').forEach(menu => menu.classList.remove('open'));
});