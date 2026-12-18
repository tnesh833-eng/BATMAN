# 🌉 IdeaBridge-Mate

### Your Ideas. Our Bridge. Endless Possibilities.

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel)
![AI Powered](https://img.shields.io/badge/AI-Powered-8A2BE2?style=for-the-badge)


## 📖 About the Project

IDEA BRIDGE is an AI-powered digital agency and developer platform designed to connect students, developers, entrepreneurs, businesses and creative individuals with innovative digital solutions.

The platform brings together professional website development, software solutions, academic projects, student opportunities, community collaboration and AI-powered assistance within a unified digital ecosystem.

Our mission is to transform creative ideas into meaningful, practical and accessible technology solutions.

## 🎯 Project Objectives

- Bridge the gap between innovative ideas and technical implementation.
- Provide accessible digital development services.
- Support students with educational and career opportunities.
- Encourage innovation and community collaboration.
- Simplify project planning through artificial intelligence.
- Create a centralized platform for clients and developers.

## ✨ Key Features

### 💻 Digital Development Services

- Website development
- Portfolio website creation
- Custom software development
- Academic project development
- Technical presentations
- Professional documentation
- UI/UX design solutions

### 🤖 BridgeMate AI Assistant

An intelligent project and research assistant designed to help users with:

- Project idea generation
- Technical guidance
- Research assistance
- Project planning
- Technology recommendations
- Development-related questions

AI integrations include Google Gemini and optional OpenAI support.

### 🎓 Latest Programs & Opportunities

- Student competitions
- Hackathons
- Technology announcements
- Workshops and events
- Educational updates
- Career development opportunities

### 📋 Project Requirement System

Users can submit customized project requirements, including contact information, project categories, required services and development expectations.

The system is designed to generate unique requirement IDs for managing project requests.

### 🤝 Community & Showcase

- Community discussions
- Student project showcases
- Developer collaboration
- Portfolio projects
- Video content
- Likes and comments

### 📅 Consultation Booking

- Client consultation requests
- Project discussions
- Call booking
- Service inquiries

### 🔐 Authentication & Administration

- Firebase authentication integration
- LinkedIn OAuth integration
- Administrator dashboard
- Client inquiry management
- Announcement management
- Project requirement management
- Email notification support

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend | React.js, TypeScript |
| Styling | Tailwind CSS |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Database | Supabase PostgreSQL |
| ORM | Drizzle ORM |
| Authentication | Firebase, LinkedIn OAuth |
| Artificial Intelligence | Google Gemini, OpenAI |
| Email Services | Nodemailer, SMTP |
| Icons | Lucide React |
| Animations | Motion |
| Spreadsheet Processing | ExcelJS |
| PWA | Vite PWA Plugin |
| Deployment | Vercel |
| Version Control | Git & GitHub |

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Students and Clients] --> B[React Frontend]
    B --> C[Express Backend API]
    C --> D[Supabase PostgreSQL]
    B --> E[Firebase Authentication]
    C --> F[BridgeMate AI]
    F --> G[Google Gemini]
    F --> H[OpenAI]
    C --> I[SMTP Email Services]
    C --> J[Admin Management]
```

## 📁 Project Structure

```text
IBridge/
├── public/
│   └── assets/
├── src/
├── .env.example
├── .gitignore
├── firebase-applet-config.json
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
├── vercel.json
└── vite.config.ts
```

## ⚙️ Installation & Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/tnesh833-eng/IBridge.git
```

### 2. Open the project directory

```bash
cd IBridge
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

For Windows CMD:

```cmd
copy .env.example .env
```

Open the `.env` file and configure the required credentials.

```env
GEMINI_API_KEY=your_gemini_api_key

OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

APP_URL=http://localhost:3000
ADMIN_EMAIL=your_admin_email

DATABASE_URL=your_postgresql_connection_string

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email
SMTP_PASS=your_app_password
SMTP_FROM=your_email

LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
```

Configure Firebase using your own Firebase project settings.

### 5. Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal.

### 6. Check TypeScript

```bash
npm run lint
```

### 7. Build for production

```bash
npm run build
```

## 🗄️ Database Architecture

IDEA BRIDGE uses PostgreSQL through Supabase for persistent application data.

The database supports entities such as:

- Project requirements
- Client inquiries
- Contact messages
- Call bookings
- Announcements
- Student opportunities
- Opportunity categories
- Community posts
- Community interactions
- Portfolio projects
- Showcase projects
- LinkedIn users
- OAuth sessions
- Administrator notifications
- Video content
- Site settings
- Visitor logs

## 🚀 Vercel Deployment

1. Sign in to Vercel.
2. Import the IBridge GitHub repository.
3. Select the Vite application preset.
4. Configure the required environment variables.
5. Review the existing `vercel.json` routing configuration.
6. Deploy the application.
7. Verify backend API responses, database connectivity and authentication.

| Configuration | Value |
|---|---|
| Framework | Vite |
| Root Directory | `./` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |

## 🔒 Security

- Keep database credentials and AI API keys on the server.
- Never commit the `.env` file to GitHub.
- Configure appropriate database access policies.
- Validate user inputs and API requests.
- Protect administrative routes.
- Configure authorized authentication domains.
- Rotate exposed credentials immediately.

## 🔮 Future Enhancements

- AI-powered project recommendation engine
- Advanced student opportunity discovery
- Real-time project tracking
- Integrated payment gateway
- Automated project quotations
- Developer marketplace
- Mobile application
- Advanced analytics dashboard
- Multilingual AI assistance
- Automated project report generation

## 🤝 Contributing

Contributions, suggestions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Commit your changes.
5. Submit a pull request.

## 👨‍💻 Founder & Developer

**Tharunesh S**

B.E. – Computer Science and Engineering

- GitHub: https://github.com/tnesh833-eng
- LinkedIn: https://www.linkedin.com/in/tharunesh-s-37891a333
- Website: https://ideabridge-two.vercel.app/

## 📄 License

No explicit open-source license has been specified. Contact the repository owner regarding reuse and distribution.

---

### 🌉 IDEA BRIDGE

**Connecting Ideas. Creating Solutions. Building the Future.**

⭐ If you find this project useful, consider starring the repository.

**Designed & Developed by Tharunesh S**