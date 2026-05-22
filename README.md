# 🎓 EduTrack CMS — Course & Campus Management System

[![Frontend - React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-blue?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Backend - Node/Express](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-green?style=for-the-badge&logo=node.js&logoColor=white)](https://expressjs.com/)
[![Database - Firebase](https://img.shields.io/badge/Database-Firebase%20%2B%20Firestore-orange?style=for-the-badge&logo=firebase&logoColor=white)](https://firebase.google.com/)
[![AI - Gemini & Groq](https://img.shields.io/badge/AI%20Engine-Gemini%20%2F%20Groq%20Llama%203-red?style=for-the-badge&logo=google-gemini&logoColor=white)](https://deepmind.google/technologies/gemini/)

EduTrack CMS is a state-of-the-art, full-stack, AI-augmented Educational & Campus Management System designed to streamline administrative workflows, simplify teaching operations for academic staff, and elevate the learning experience for students. 

Integrating real-time role-based dashboards, secure databases, automated cloud file parsing, and **Retrieval-Augmented Generation (RAG) AI Tutoring**, EduTrack brings modern efficiency to colleges and universities.

---

## 🗺️ System Architecture

EduTrack utilizes a modern decoupled architecture where a React single-page application (SPA) communicates with a specialized Express.js backend and leverages Firebase for authentication, unstructured storage, and real-time database capabilities.

```mermaid
graph TD
    %% User Portals
    A[Admin User] -->|Manages System| FE[React Frontend - Client]
    S[Staff User] -->|Enters Marks & Uploads Materials| FE
    ST[Student User] -->|Views Analytics & RAG Search| FE

    %% Frontend to Backend / Services
    FE -->|Authentication & DB Reads| FB[Firebase Auth & Firestore]
    FE -->|Uploads PDF Study Notes| FS[Firebase Cloud Storage]
    FE -->|Requests Heavy Operations| BE[Express.js API Server]

    %% Backend Services
    BE -->|1. Downloads Study Note PDF| FS
    BE -->|2. Extracts Text from Document| PDF[pdf-parse Engine]
    BE -->|3. Smart Query RAG Context| AI[Gemini / Groq LLM API]
    BE -->|4. Search Videos| YT[YouTube Search API]

    %% Response Flow
    AI -->|Returns Context-Aware Answer| BE
    YT -->|Returns Educational Lectures| BE
    BE -->|Returns AI Tutor Response + Videos| FE
```

---

## 🔑 Role-Based Portals & Action Guidelines

EduTrack CMS is segregated into three dedicated portals, each tailored with distinct capabilities and security levels:

| Portal | Intended User | Core Responsibilities | Key Actions & Capabilities |
| :--- | :--- | :--- | :--- |
| **👑 Admin Portal** | Registrar, Principal, HODs, Admins | Institution setup, user provisioning, finances, and exams | Course & branch setup, staff registration, student enrollment, fee structure definition, examination timetabling. |
| **👩‍🏫 Staff Portal** | Professors, Lecturers, Academic Staff | Daily classroom operations, grading, and material distribution | Student attendance marking, grading & marks entry, cloud study material uploads (PDFs) with auto-text extraction. |
| **🎓 Student Portal** | Enrolled Students | Academic tracking, resource retrieval, and AI tutoring | Self-profile analytics, attendance tracking, marks & results viewing, study material downloads, **AI Smart Search (RAG)**. |

---

### 👑 1. The Admin Portal

The administrative nerve center of the campus, designed for extensive institution customization and control.

```mermaid
graph LR
    Admin[Admin Home] --> Course[Course & Subject Setup]
    Admin --> Staff[Staff Provisioning]
    Admin --> Student[Student Enrollment]
    Admin --> Fees[Fee Structure & Billing]
    Admin --> Exams[Exam Timetables]
```

* **Course & Subject Setup (`CourseSetup.jsx`):**
  * Establish academic branches (e.g., Computer Science, Electrical Engineering).
  * Configure semesters, sections, and map specific subjects to their respective semesters.
* **Staff Provisioning & Management (`StaffCreation.jsx` / `StaffManagement.jsx`):**
  * Register academic staff members into the secure system.
  * Update employee profiles, assign teaching roles, and revoke system access.
* **Student Enrollment & Management (`StudentCreation.jsx` / `StudentManagement.jsx`):**
  * Onboard new students into specified branches, semesters, and sections.
  * Maintain the directory of all students, view academic profiles, and monitor database statistics.
* **Fee Structure & Billing (`FeeManagement.jsx`):**
  * Configure tuition fees and other billing items by branch and semester.
  * Monitor payment statuses (Paid, Pending, Overdue) and record transaction entries.
* **Exam Timetabling (`ExaminationTimetable.jsx`):**
  * Create comprehensive exam schedules, specifying subjects, dates, timings, and venues.

---

### 👩‍🏫 2. The Staff Portal

Empowers lecturers and academic coordinators with automated class-management tools.

* **Attendance Entry (`StaffAttendance.jsx`):**
  * Select target branches, semesters, and sections to mark daily student attendance in real time.
  * Edit historical attendance records with a single click.
* **Academic Grading (`StaffMarksEntry.jsx`):**
  * Enter, update, and manage assessment marks (mid-term, practicals, finals) for mapped subjects.
  * Seamlessly pushes grades to the centralized Firestore database for immediate student visibility.
* **Study Material Uploads & Parsing (`StaffStudyMaterial.jsx`):**
  * Upload academic PDF notes directly to Firebase Cloud Storage.
  * Once uploaded, the file triggers the Express backend to run a high-performance **PDF Text Extraction** routine (`pdf-parse`) so that the content is indexed and made ready for AI student tutoring.
* **Exam Schedules (`StaffExamSchedule.jsx`):**
  * View personal exam invigilation duties, dates, and locations.

---

### 🎓 3. The Student Portal

A personal, data-driven space that helps students excel academically and learn faster.

* **Academic Performance Analytics (`StudentAcademics.jsx` / `StudentDashboard.jsx`):**
  * Visually stunning charts tracking overall semester performance, SGPA trends, and assessment breakdown.
* **Real-time Attendance Tracker (`StudentAttendanceView.jsx`):**
  * Check overall attendance percentages against college requirements. Detailed calendars color-code present and absent days.
* **Tuition Fee Dashboard (`StudentFees.jsx`):**
  * Review outstanding balances, print previous payment receipts, and track due dates.
* **Study Materials Repository (`StudentMaterials.jsx`):**
  * Instantly view and download PDF notes, lecture slides, and assignments uploaded by professors.
* **🤖 AI Smart Search Tutor (`StudentSmartSearch.jsx`):**
  * A full-fledged AI study assistant powered by **Retrieval-Augmented Generation (RAG)**.
  * Students type any academic question. The system searches the text extracted from their uploaded PDFs, feeds the relevant context to Google Gemini / Groq Llama 3, and generates a precise, tailored tutoring response.
  * In addition, the AI automatically performs a YouTube API search to recommend the top 3 high-quality video lectures matching the concept.

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant UI as Student Portal UI
    participant Server as Express Backend
    participant Firebase as Cloud Firestore & Storage
    participant LLM as AI Engine (Gemini / Groq)
    participant YT as YouTube Search API

    Student->>UI: Types query (e.g., "Explain Dijkstra's Algorithm")
    UI->>Firebase: Fetch uploaded study materials text context
    Firebase-->>UI: Returns PDF texts
    UI->>Server: Post Query + Study Materials text context
    Note over Server: Server filters & cleans text (RAG context)
    Server->>LLM: Generate explanation based ONLY on context
    LLM-->>Server: Returns markdown tutoring answer
    Server->>YT: Search for "Dijkstra's Algorithm lecture tutorial"
    YT-->>Server: Returns top 3 relevant video metadata
    Server-->>UI: Returns AI Tutor Response + Video Recommendations
    UI->>Student: Displays beautiful interactive explanation + Video player
```

---

## 🛠️ Technology Stack & Services

### Frontend (Client)
* **Core Framework:** React 19 (Vite SPA template for blazing-fast loading speeds).
* **Styling & UI:** Modern Vanilla CSS + TailwindCSS (v4.0 PostCSS setup for beautiful layout utility tokens).
* **Animation & Icons:** Framer Motion (for fluid micro-interactions, page transitions, and card hovers) and Lucide React.
* **Data Visualization:** Recharts (for rendering dashboard progress, attendance analytics, and performance trackers).
* **Routing:** React Router DOM v7 (fully secured client-side routing).

### Backend (Server)
* **Runtime:** Node.js with Express.js.
* **Document Parser:** `pdf-parse` (efficient backend binary buffer parser for extracting text layers from PDF streams).
* **Search Integration:** `yt-search` (resolves real-time educational videos without requiring heavy YouTube Data API v3 quotas).

### Cloud Services & Database
* **Firebase Authentication:** Secure, email-password user registration, session handling, and portal role routing.
* **Cloud Firestore:** NoSQL database storing structure mappings for courses, subjects, timetables, grades, and student metadata.
* **Firebase Cloud Storage:** Highly-available binary storage for study notes (PDFs) uploaded by staff.

---

## 🚀 Installation & Local Launch Guide

### Prerequisites
* **Node.js** v18 or higher.
* A free **Gemini API Key** ([Google MakerSuite](https://aistudio.google.com/)) OR a **Groq API Key** ([Groq Console](https://console.groq.com/)).
* A **Firebase Project** setup with Auth, Firestore, and Storage active.

### 1. Clone the Codebase
```bash
git clone https://github.com/vamsi1426/Edutrack-CMS.git
cd Edutrack-CMS
```

### 2. Configure Environment Files (Secrets Safeguarded)
Create `.env` configuration files using the provided templates:

* **For the Server:**
  Create a file at `server/.env`:
  ```env
  PORT=5000
  GROQ_API_KEY=your_groq_api_key_here
  GEMINI_API_KEY=your_gemini_api_key_here
  ```

* **For the Client:**
  Create a file at `client/.env`:
  ```env
  VITE_FIREBASE_API_KEY=your_firebase_api_key
  VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
  VITE_FIREBASE_PROJECT_ID=your_project_id
  VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
  VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
  VITE_FIREBASE_APP_ID=your_app_id
  ```

### 3. Install Dependencies & Launch
Open two separate terminal shells:

* **Terminal 1: Express Server**
  ```bash
  cd server
  npm install
  npm run dev
  ```
  *The server will run on `http://localhost:5000`*

* **Terminal 2: React Frontend**
  ```bash
  cd client
  npm install
  npm run dev
  ```
  *The client will launch on `http://localhost:5173`*

---

## 🔒 Security Configuration & Safety

EduTrack is designed to be pushed to public source repositories securely:
* All local server-side keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) and client-side database connections are managed exclusively through local environment variables.
* The `.gitignore` files at the root, client, and server levels are optimized to **never** track `.env` configuration files or dependencies.
* Generic templates (`.env.example`) are provided in place of credentials to enable clean, risk-free public deployments.

---

## 📄 License & Credits

This project is licensed under the **MIT License**. 

* **Authored by:** Vamsi ([vamsi1426](https://github.com/vamsi1426))
* **Designed for:** Modern educational environments seeking smart AI integration and seamless administration workflows.
