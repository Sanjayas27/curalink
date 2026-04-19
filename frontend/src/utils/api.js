import axios from 'axios';

// Try multiple ways to reach the backend
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const api = axios.create({ 
  baseURL: API_URL,
  timeout: 60000  // 60 seconds - AI takes time
});

export const sendMessage = async ({ message, sessionId, patientContext }) => {
  const res = await api.post('/api/chat/message', { message, sessionId, patientContext });
  return res.data;
};

export const getHistory = async (sessionId) => {
  try {
    const res = await api.get(`/api/chat/history/${sessionId}`);
    return res.data;
  } catch {
    return { messages: [], patientContext: {} };
  }
};

export const newSession = async (patientContext) => {
  try {
    const res = await api.post('/api/chat/new', { patientContext });
    return res.data;
  } catch {
    return { sessionId: crypto.randomUUID() };
  }
};
