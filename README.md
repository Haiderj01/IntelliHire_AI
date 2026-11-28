# IntelliHire AI 🤖

## AI-Powered Intelligent Interview Assessment Platform

IntelliHire AI is an AI-based interview platform that automates the recruitment and assessment process. The system conducts intelligent interviews, analyzes candidate responses, monitors candidates using face detection, and generates detailed AI-powered performance reports.

The platform combines **Artificial Intelligence, Large Language Models, and Computer Vision** to provide a realistic interview experience and assist recruiters in evaluating candidates efficiently.

---

# 🚀 Features

## 🔐 Authentication System

- Secure user registration and login
- JWT-based authentication
- Protected routes for authorized users
- Candidate profile management

---

## 📄 AI Resume Analysis

The system analyzes uploaded resumes and extracts important candidate information.

Supported formats:

- PDF
- DOCX
- TXT

AI extracts:

- Technical skills
- Projects
- Experience
- Education details
- Candidate strengths

Resume information is used to generate personalized interview questions.

---

# 📝 AI Aptitude Assessment

The platform includes an AI-generated aptitude test before the interview.

Features:

- Automatically generated aptitude questions
- Multiple-choice assessment
- Automatic score calculation
- Candidate evaluation before interview stage

Successful completion allows candidates to proceed to the AI interview.

---

# 🤖 AI Interview System

IntelliHire AI conducts a complete automated interview using AI.

### Interview Flow

```
Resume Analysis
        |
        ↓
Question Generation
        |
        ↓
AI Interview
        |
        ↓
Answer Evaluation
        |
        ↓
Performance Report
```

### Interview Features

- Resume-based questions
- Dynamic question generation
- Multiple difficulty levels:

```
Easy
  ↓
Medium
  ↓
Hard
  ↓
Expert
```

- Candidate response analysis
- Interview transcript storage

---

# 👁️ AI Face Detection & Interview Monitoring

The system includes computer vision-based monitoring using:

- face-api.js
- Tiny Face Detector Model

The model detects candidate presence during the interview.

## Face Detection Workflow

```
Start Interview
        |
        ↓
Activate Camera
        |
        ↓
Detect Face
        |
        ↓
One Face Detected
        |
        ↓
Continue Interview


Multiple Faces / No Face
        |
        ↓
Generate Warning
        |
        ↓
Pause Interview
```

### Monitoring Features

- Detects candidate face presence
- Detects multiple faces
- Prevents unfair interview practices
- Tracks proctoring violations

---

# 📊 AI Interview Report Generation

After completing the interview, the system generates an AI-powered report.

The report contains:

- Overall interview score
- Performance summary
- Technical evaluation
- Strengths
- Weaknesses
- Improvement suggestions
- Interview insights
- Proctoring violations

---

# 🏗️ System Architecture

```
                 Candidate
                     |
                     |
              React Frontend
                     |
                     |
              Express Backend
                     |
        +------------+-------------+
        |                          |
        ↓                          ↓
   MongoDB Database          Gemini AI API
        |                          |
        |                          |
        ↓                          ↓
 Candidate Data            AI Question Generation
 Interview Data            Answer Evaluation
                            Report Generation


              |
              ↓

        Face Detection Model
             |
             ↓
        face-api.js
             |
             ↓
     Interview Monitoring
```

---

# 🛠️ Tech Stack

## Frontend

- React.js
- Vite
- Tailwind CSS
- React Router
- Axios

## Backend

- Node.js
- Express.js
- REST APIs

## Database

- MongoDB
- Mongoose ODM

## Artificial Intelligence

- Google Gemini API
- AI Question Generation
- AI Response Evaluation
- AI Report Generation

## Computer Vision

- face-api.js
- Tiny Face Detector Model

## Development Tools

- Git
- GitHub
- VS Code

---

# 📂 Project Structure

```
IntelliHire_AI/

│
├── frontend/
│
│   ├── src/
│   │
│   ├── components/
│   ├── pages/
│   ├── assets/
│   └── App.jsx
│
│
├── backend/
│
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   └── server.js
│
│
├── README.md
└── package.json

```

---

# ⚙️ Installation & Setup

## 1. Clone Repository

```bash
git clone https://github.com/Haiderj01/IntelliHire_AI.git
```

Navigate into project:

```bash
cd IntelliHire_AI
```

---

# Backend Setup

Move to backend folder:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create `.env` file:

```
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_secret_key

GEMINI_API_KEY=your_gemini_api_key
```

Start backend:

```bash
npm start
```

---

# Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Application will start on:

```
http://localhost:5173
```

---

# 🔄 AI Workflow

```
Candidate Registration
          |
          ↓
Resume Upload
          |
          ↓
AI Resume Analysis
          |
          ↓
Aptitude Test
          |
          ↓
AI Interview
          |
          ↓
Face Detection Monitoring
          |
          ↓
Answer Evaluation
          |
          ↓
AI Generated Report
```

---

# 🌟 Key Highlights

✅ AI-driven interview automation  
✅ Resume-based personalized questions  
✅ Computer vision-based candidate monitoring  
✅ Automated performance evaluation  
✅ Detailed AI-generated reports  
✅ Full-stack MERN architecture  

---

# 🔮 Future Enhancements

- Voice-based AI interviews
- Advanced emotion analysis
- Real-time speech evaluation
- Recruiter dashboard
- Candidate ranking system
- Integration with job portals
- More advanced anti-cheating mechanisms

---

# 👨‍💻 Author

**Haider Jhalodwala**

Bachelor of Engineering - Computer Science Engineering  
Karnavati University

GitHub:

https://github.com/Haiderj01

---

# 📄 License

This project is developed for educational and academic purposes.