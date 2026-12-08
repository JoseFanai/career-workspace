CareerDeck — Career Workspace

CareerDeck is a full-stack career management web application that helps job seekers build resumes, track applications on a Kanban board, and practice for interviews with AI-generated quizzes.

Built with vanilla HTML, CSS, and JavaScript, backed by Supabase (Auth, PostgreSQL, Storage), Google Gemini API, and deployed on Cloudflare Pages with Pages Functions.

Features

Authentication: Secure email sign-up and login powered by Supabase Auth.

Dashboard: Overview of your career progress, including quiz performance averages.

Resume Builder: Create, save, reopen from your profile, and download resumes.

Kanban Job Tracker: Organize job applications across columns with drag-and-drop persistence.

AI Interview Prep: Generate interactive interview quizzes using the Google Gemini API via a serverless Cloudflare Pages Function.

User Profile: Manage account details and upload profile avatars to Supabase Storage.

Tech Stack

Frontend: HTML5, CSS3, Vanilla JavaScript (ES Modules)

Backend / Serverless API: Cloudflare Pages Functions (/functions/api/generate-quiz.js)

Database, Auth & Storage: Supabase (PostgreSQL with Row Level Security & Storage buckets)

AI Integration: Google Gemini API

Hosting: Cloudflare Pages

Project Structure

career-workspace/
├── css/
│   ├── auth.css
│   ├── global.css
│   ├── interview.css
│   ├── kanban.css
│   └── resume.css
├── functions/
│   └── api/
│       └── generate-quiz.js    # Cloudflare Pages Function for Gemini AI quizzes
├── js/
│   ├── aiQuiz.js
│   ├── animations.js
│   ├── auth.js
│   ├── dashboard.js
│   ├── kanban.js
│   ├── profile.js
│   ├── resumeBuilder.js
│   └── supabaseClient.js       # Supabase client configuration
├── dashboard.html
├── index.html
├── interview.html
├── kanban.html
├── profile.html
├── resume.html
└── supabase_schema.sql         # Database tables, RLS policies, and storage setup


Getting Started

Prerequisites

Node.js (LTS version)

Git

Accounts on Supabase, Google AI Studio, and Cloudflare

1. Set up Supabase

Create a new project in Supabase.

Open the SQL Editor, paste the contents of supabase_schema.sql, and click Run.

Verify that the tables are created in Table Editor and the avatars bucket exists in Storage.

Go to Project Settings → API Keys and copy your Project URL and Publishable key (sb_publishable_...).

Update js/supabaseClient.js with your credentials:

const SUPABASE_URL = 'https://your-project-id.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_your_key_here';


Note: Never place your Supabase secret key (sb_secret_...) or your Gemini API key in frontend code.

2. Local Development (Optional)

Create a .dev.vars file in the project root (make sure .dev.vars is listed in .gitignore):

GEMINI_API_KEY=your-gemini-api-key
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=sb_publishable_your_key_here


Run the local development server with Wrangler:

npx wrangler pages dev .


Open http://localhost:8788 in your browser.

In Supabase Authentication → URL Configuration, add http://localhost:8788 as your Site URL and http://localhost:8788/** to Redirect URLs for local testing.

Deployment (Cloudflare Pages)

Push this repository to GitHub.

In the Cloudflare Dashboard, go to Workers & Pages → Create → Pages → Import an existing Git repository.

Select your repository and configure the build settings:

Framework preset: None

Build command: (leave empty)

Build output directory: /

Add the following Environment Variables (encrypt GEMINI_API_KEY as a secret):

GEMINI_API_KEY

SUPABASE_URL

SUPABASE_ANON_KEY

Click Save and Deploy.

Once live, update your Supabase Authentication → URL Configuration with your Cloudflare Pages URL (https://your-project.pages.dev and https://your-project.pages.dev/**).

License

This project is open source and available under the MIT License.
