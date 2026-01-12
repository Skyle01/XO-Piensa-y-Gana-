# XO — Think and Win

A complete platform for academic competition tournaments using a tic-tac-toe format with managed questions, simultaneous solving, real-time scoring, and persistent tournament state. Designed for in-venue events where student teams compete live while judges and audiences get an unobstructed experience.

---

## Tech Stack

| Technology | Purpose |
|---|---|
| **Node.js + Express** | Backend API and static file serving |
| **MySQL** | Question bank with approval workflow |
| **HTML5 + CSS3 + Vanilla JavaScript** | Dark-themed frontend (no frameworks) |
| **Tailwind CSS** | Utility-first styling for admin panel |
| **Multer** | In-memory image upload (≤1 MB per question) |
| **JWT + HMAC-SHA256** | Role-based authentication (Student / Teacher / Admin) |
| **Cloudflare Tunnel** | Deployment without port forwarding (ideal for CGNAT networks) |

---

## Key Features

**Tournament Management**
- Create and manage teams with optional team logos
- Persistent team state (localStorage) including scores, wins, draws, losses
- Live scoreboard with win/draw/loss tracking and point calculations

**Simultaneous Gameplay**
- Both students solve the same problem at the same time
- Bell/pause mechanism for judges to evaluate answers
- Judges manually select winning team and mark one square on the XO board
- Automatic win/draw detection with centered, extended-duration messages

**Question Bank & Admin Panel**
- Role-based access control: students submit, teachers approve, admins manage all
- Complete CRUD with search, filtering, pagination, and sorting
- Reject functionality: rejected questions remain visible for student resubmission
- Image preview and validation (MIME type checked, size limited to 1 MB)
- Rich text support with handy copy-paste character panel (√, ², π, etc.)

**Smart Question Display**
- Standardized image resolution for projector clarity
- Large typography (body text and options)
- Support for "options in image" questions (UI hides A/B/C/D when needed)
- Random question selection by category or across all questions

**Real-time Feedback**
- Visible countdown timer with progress bar and <15s animation
- Pause/Resume controls for judges
- Large, centered messages for win/draw/loss events
- Animated tic-tac-toe board (X in blue, O in red)

**Podium & Results**
- Animated three-tier podium with medal colors (gold, silver, bronze)
- Team logos displayed prominently
- Confetti animation on competition end
- Full ranking visible (not hidden)

**Deployment**
- No open ports required; uses Cloudflare Tunnel
- Works seamlessly behind CGNAT
- Accessible at https://app.ccymmceutec.org while server is running

---

## Architecture & Database

### Project Structure

```
Olimpiadas/
├── backend/
│   ├── index.js              # Express app entry point
│   ├── config/               # Configuration helpers
│   ├── data/                 # Database abstraction layer
│   │   ├── db.js             # Unified DB interface (MySQL)
│   │   ├── mysql.js          # MySQL connection pool
│   │   └── index.js
│   ├── routes/
│   │   ├── auth.js           # POST /api/auth/login
│   │   └── questions.js      # CRUD + image serving
│   └── schema.mysql.sql      # Database initialization
├── frontend/
│   ├── index.html            # Game interface (tournament + tic-tac-toe)
│   ├── admin.html            # Admin panel (question management)
│   ├── script.js             # Game logic
│   ├── admin.js              # Admin panel logic
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── assets/               # CSS/images
└── screenshots/              # Reference images for README
```

### Questions Table (MySQL)

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT PRIMARY KEY | Auto-increment |
| `category` | VARCHAR(120) | Free-text category name |
| `category_norm` | VARCHAR(120) | Normalized for search |
| `text` | TEXT | Question text (HTML safe) |
| `qtype` | ENUM('single','multiple') | Question type |
| `answer` | TEXT | Long-answer field |
| `opt_a`, `opt_b`, `opt_c`, `opt_d` | TEXT | Multiple choice options |
| `correct` | ENUM('a','b','c','d') | Correct answer |
| `opts_in_image` | TINYINT(1) | Hide A/B/C/D if true |
| `img_blob` | MEDIUMBLOB | Image data (≤1 MB) |
| `img_mime` | VARCHAR(128) | Image MIME type |
| `created_by` | VARCHAR(100) | Username |
| `owner_role` | ENUM('student','teacher','admin') | Role at creation |
| `status` | ENUM('submitted','approved','rejected') | Approval state |
| `created_at`, `updated_at` | DATETIME | Timestamps |

### API Endpoints

**Authentication**
- `POST /api/auth/login` — Emits JWT with role (student/teacher/admin)

**Questions**
- `GET /api/questions` — Paginated list with filters, search, sort
- `GET /api/questions/categories` — Unique normalized categories
- `GET /api/questions/random?category=...` — Random question (optional category)
- `POST /api/questions` — Create (validates type, image)
- `PUT /api/questions/:id` — Edit (replace/remove image)
- `PUT /api/questions/:id/status` — Approve/reject (role-based)
- `DELETE /api/questions/:id` — Permanent deletion
- `GET /api/questions/:id/image` — Serve BLOB image

**Health**
- `GET /api/health` — Server status

---

## Visual Gallery

### Login & Authentication
![Login Screen](screenshots/login.png)

### Admin Panel - Question Form
![Question Form](screenshots/form.png)

### Admin Panel - Pending Approval
![Pending Review](screenshots/toapprove.png)

### Admin Panel - Approved Questions
![Approved List](screenshots/approved.png)

### Admin Panel - Rejected Questions
![Rejected List](screenshots/pending.png)

### Live Game - Tic-Tac-Toe Board
![Game Panel](screenshots/gamepanel.png)

### Live Game - Scoreboard
![Scoreboard](screenshots/scoreboard.png)

---

## Installation & Setup

### Prerequisites
- Node.js (v16+)
- MySQL 5.7+ (or compatible server)
- npm or yarn

### Step 1: Clone & Install Dependencies

```bash
git clone https://github.com/your-username/olimpiadas.git
cd olimpiadas
npm install

cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### Step 2: Configure Environment

Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=3000
SERVER_SECRET=your_secret_key_here

DATABASE_HOST=localhost
DATABASE_USER=root
DATABASE_PASSWORD=your_mysql_password
DATABASE_NAME=xo_db

STUDENT_KEY=Estudiante2025
TEACHER_KEY=CEULCEMATH2025
ADMIN_KEY=ADMIN123
```

### Step 3: Initialize Database

```bash
mysql -u root -p < backend/schema.mysql.sql
```

This creates:
- Database: `xo_db` (UTF-8)
- Table: `questions` with all required columns and indices

### Step 4: Start the Server

```bash
npm start
```

The server will listen on `http://localhost:3000`:
- Game interface: `http://localhost:3000/`
- Admin panel: `http://localhost:3000/admin`
- API routes: `http://localhost:3000/api`
- Health check: `http://localhost:3000/api/health`

### Step 5: Set Up Cloudflare Tunnel (Optional, for Public Deployment)

Create a `config.yml` in your Cloudflare Tunnel directory:

```yaml
tunnel: your-tunnel-id
credentials-file: /path/to/credentials/your-tunnel-id.json

ingress:
  - hostname: app.ccymmceutec.org
    service: http://localhost:3000
  - service: http_status:404
```

Then run:

```bash
cloudflared tunnel run
```

---

## How It Works

### Tournament Day Workflow

1. **Setup**: Open the game interface and create teams (with optional logos)
2. **Select Matchup**: Choose two distinct teams to compete
3. **Start Match**: Timer begins, question displays with image and options
4. **Both Solve**: Students solve simultaneously; first to finish rings the bell
5. **Judge Evaluates**: Judge pauses timer and listens to the answer
6. **Mark Board**:
   - **Correct**: Navigate to Scoreboard, judge selects winning team, marks 1 square (X or O)
   - **Incorrect/Timeout**: Message appears; judge selects "New Question"
7. **Win Detection**: After each mark, system checks for three-in-a-row or draw
   - Victory: Large centered message, confetti animation
   - Draw: Similar feedback
   - Continue: Next question loads
8. **End Tournament**: Final podium displays with rankings, team logos, and animations

### Role-Based Access

- **Student**: Can only view and submit their own questions; see submissions in pending state
- **Teacher**: Can approve/reject student submissions; view/edit all questions
- **Admin**: Full control over all questions, users, and system settings

### Scoring Rules

- **Win**: `wins++`, `points++`
- **Draw**: `draws++`, `points++`
- **Loss**: `losses++`, `points = max(0, points - 1)`

---

## Performance & Security

**Image Handling**
- Multer in-memory processing (no disk writes for uploads)
- MIME type validation (image/* only)
- Size limit: 1 MB per image
- Stored as BLOB + MIME in MySQL for portability

**Authentication**
- JWT with HMAC-SHA256 signature
- Role-based access control (RBAC)
- Token expiration (7 days)
- No password storage; role keys defined in environment

**Frontend Persistence**
- Tournament state stored in localStorage
- Team logos converted to WebP dataURL format
- No sensitive data persisted; JWT handled as HTTP-only compatible

**Database Indices**
- `category_norm` for fast category filtering
- `status` for quick approval workflow queries
- `created_by` for owner-level filtering

---

## Future Extensions

- **Question Import/Export**: CSV or JSON bulk uploads
- **Analytics Dashboard**: Time-per-question, success rates, team performance trends
- **Practice Mode**: Play without tournament scoring
- **Backup & Restore**: Automated mysqldump workflows
- **Multi-language Support**: i18n framework for event in different regions
- **Custom Themes**: Editable color schemes for different tournaments

---

## License

This project is part of an academic tournament platform and is provided as-is for educational and competition use.

---

## Contact

**Author**: Richard Calderon
**GitHub**: https://github.com/Skyle01

For questions, issues, or contributions, please open a GitHub issue or reach out directly.

---

**Project Status**: Fully functional | Production-ready | Deployed via Cloudflare Tunnel
