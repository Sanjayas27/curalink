# ⚕ CuraLink — AI Medical Research Assistant

> Full-stack MERN application powered by Llama 3.3 70B (open-source) that searches PubMed, OpenAlex, and ClinicalTrials.gov to deliver structured, research-backed medical answers.

---

## 🏗 Architecture

```
React (Vercel)
    ↓
Node/Express (Render)
    ↓
┌─────────────────────────────────────┐
│  1. Query Expansion (Llama 3.3)     │
│  2. Parallel Retrieval:             │
│     - PubMed     (80 results)       │
│     - OpenAlex   (80 results)       │
│     - ClinicalTrials.gov (40)       │
│  3. Rank & Filter → Top 8          │
│  4. LLM Reasoning (Llama 3.3 70B)  │
│  5. Structured Response             │
└─────────────────────────────────────┘
    ↓
MongoDB Atlas (conversation history)
```

### LLM Choice: Llama 3.3 70B via Groq
- **Open-source**: Meta's Llama 3.3 is fully open-source (satisfies requirement)
- **Fast**: Groq's LPU inference delivers ~500 tokens/sec
- **Free**: Groq free tier supports this workload
- **Reliable**: Avoids hallucination via strict RAG grounding

### Retrieval Pipeline
- Retrieves **160+ candidate papers** from PubMed + OpenAlex combined
- Scoring factors: query term frequency (title weighted 3×), recency, abstract quality
- Deduplication by title fingerprinting
- Final output: top 8 publications + top 6 trials

---

## 🚀 Local Setup

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free)
- Groq API key (free at console.groq.com)

### 1. Clone & Install

```bash
# Backend
cd backend
npm install
cp .env.example .env
# Fill in your MONGODB_URI and GROQ_API_KEY in .env

# Frontend
cd ../frontend
npm install
cp .env.example .env
# Set REACT_APP_API_URL=http://localhost:5000
```

### 2. Run Locally

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm start
```

Visit: http://localhost:3000

---

## ☁️ Deployment

### Step 1: Push to GitHub
```bash
git init
git add .
git commit -m "Initial CuraLink commit"
git remote add origin https://github.com/YOUR_USERNAME/curalink.git
git push -u origin main
```

### Step 2: Deploy Backend to Render
1. Go to [render.com](https://curalink-backend-7tgk.onrender.com) → New → Web Service
2. Connect your GitHub repo
3. Set **Root Directory**: `backend`
4. Set **Build Command**: `npm install`
5. Set **Start Command**: `node server.js`
6. Add Environment Variables:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `GROQ_API_KEY` = your Groq API key
   - `FRONTEND_URL` = your Vercel URL (add after step 3)
7. Deploy → copy the backend URL (e.g., `https://curalink-backend.onrender.com`)

### Step 3: Deploy Frontend to Vercel
1. Go to [vercel.com](https://curalink-j753.vercel.app/) → New Project
2. Import your GitHub repo
3. Set **Root Directory**: `frontend`
4. Add Environment Variable:
   - `REACT_APP_API_URL` = your Render backend URL
5. Update `frontend/vercel.json` — replace `your-backend.onrender.com` with your actual Render URL
6. Deploy → copy your Vercel URL

### Step 4: Update CORS
Go back to Render → Environment → update `FRONTEND_URL` to your Vercel URL.

---

## 🗄 MongoDB Atlas Setup

1. Go to [mongodb.com/atlas](https://mongodb.com/atlas) → Create free cluster
2. Create a database user (username + password)
3. Whitelist IP: `0.0.0.0/0` (allow all, for Render)
4. Get connection string: Clusters → Connect → Drivers
5. Replace `<password>` in the string with your DB user password
6. Add `/curalink` before the `?` to set database name

Example:
```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/curalink?retryWrites=true&w=majority
```

---

## 📁 Project Structure

```
curalink/
├── backend/
│   ├── server.js              # Express entry point
│   ├── models/
│   │   └── Conversation.js    # MongoDB schema
│   ├── controllers/
│   │   └── chatController.js  # Main pipeline orchestrator
│   ├── routes/
│   │   ├── chat.js
│   │   └── search.js
│   └── services/
│       ├── pubmedService.js       # PubMed API
│       ├── openAlexService.js     # OpenAlex API
│       ├── clinicalTrialsService.js # ClinicalTrials.gov API
│       ├── rankingService.js      # Filter & re-rank pipeline
│       └── llmService.js          # Llama 3.3 via Groq
└── frontend/
    └── src/
        ├── App.js
        ├── components/
        │   ├── Header.js
        │   ├── PatientPanel.js    # Patient context form
        │   ├── ChatInterface.js   # Main chat UI
        │   └── SourceCard.js      # Publication/trial cards
        └── utils/
            └── api.js
```

---

## 🧪 Demo Queries

- "Latest treatment for lung cancer"
- "Clinical trials for diabetes type 2"
- "Top researchers in Alzheimer's disease"
- "Recent studies on heart disease and statins"
- Follow-up: "Can I take Vitamin D?" (uses lung cancer context)

---

## ⚙️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat/message` | Send message, get AI response + sources |
| GET | `/api/chat/history/:sessionId` | Load conversation history |
| POST | `/api/chat/new` | Start new session |
| GET | `/api/search?query=&disease=` | Direct search without chat |
| GET | `/api/health` | Health check |

---

## 🏆 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Markdown |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| LLM | Llama 3.3 70B (open-source, via Groq) |
| Publications | PubMed NCBI API + OpenAlex API |
| Trials | ClinicalTrials.gov API v2 |
| Frontend Deploy | Vercel |
| Backend Deploy | Render |
| DB Host | MongoDB Atlas |
