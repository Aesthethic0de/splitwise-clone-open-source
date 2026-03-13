# Splitwise Clone Open Source

A full-stack Splitwise clone — track shared expenses, manage groups, calculate balances with debt simplification, record settlements, and get notified.

## Tech Stack

| Layer      | Technology                                   |
|------------|----------------------------------------------|
| Frontend   | React 18 + TypeScript + Vite + Tailwind CSS  |
| Backend    | Python FastAPI + SQLModel                    |
| Database   | SQLite (file-based, zero config)             |
| Auth       | JWT (python-jose) + bcrypt (passlib)         |
| Router     | React Router v6                              |

## Features

- **Authentication** — Sign up, login, JWT protected routes, bcrypt password hashing
- **Groups** — Create, view, delete groups; add/remove members; accent themes
- **Expenses** — Add, edit, delete expenses with 4 split types:
	- Equal split
	- Exact amounts
	- Percentage split
	- Weighted shares
- **Balance calculation** — Per-member net balances per group
- **Debt simplification** — Greedy algorithm minimises number of transactions needed to settle up
- **Settlements** — Record payments, view payment history per group
- **Notifications** — In-app notifications for expense added, settlement completed, added to group
- **Dashboard** — Total tracked, you owe, owed to you, recent expenses, group balance cards
- **Responsive UI** — Sidebar layout with mobile hamburger menu
- **Seed data** — 4 people, 3 groups, 5 expenses seeded automatically on first run

## Project Structure

```
splitwise-clone-open-source/
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py        # FastAPI app + all routes
│       ├── models.py      # SQLModel ORM models
│       ├── schemas.py     # Pydantic request/response schemas
│       ├── services.py    # Business logic
│       ├── auth.py        # JWT + bcrypt helpers
│       ├── database.py    # SQLite engine
│       └── seed.py        # Demo seed data
└── frontend/
		└── src/
				├── App.tsx            # Router root
				├── AuthContext.tsx    # Auth state provider
				├── api.ts             # All API calls
				├── types.ts           # TypeScript types
				├── utils.ts           # Formatting helpers
				├── components/
				│   └── AppLayout.tsx  # Sidebar + mobile nav
				└── pages/
						├── AuthPage.tsx
						├── DashboardPage.tsx
						├── GroupsPage.tsx
						├── GroupDetailPage.tsx
						├── ExpensesPage.tsx
						├── SettlementsPage.tsx
						└── NotificationsPage.tsx
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/signup` | Register a new user |
| POST | `/auth/login` | Login, returns JWT |
| GET | `/auth/me` | Current user info |
| GET | `/api/people` | List all people |
| GET | `/api/groups` | List all groups |
| POST | `/api/groups` | Create a group |
| POST | `/api/groups/{id}/members` | Add member to group |
| DELETE | `/api/groups/{id}/members/{pid}` | Remove member |
| DELETE | `/api/groups/{id}` | Delete group |
| GET | `/api/groups/{id}/expenses` | List group expenses |
| POST | `/api/expenses` | Create expense |
| PATCH | `/api/expenses/{id}` | Update expense |
| DELETE | `/api/expenses/{id}` | Delete expense |
| GET | `/api/groups/{id}/balances` | Group balances + suggestions |
| GET | `/api/groups/{id}/settlements` | Settlement history |
| POST | `/api/settle` | Record a settlement |
| GET | `/api/dashboard` | Full dashboard data |
| GET | `/api/notifications/{person_id}` | Notifications |
| POST | `/api/notifications/{person_id}/read` | Mark all read |

## Setup & Run

### Prerequisites

- Python 3.11+ (with `py` launcher on Windows)
- Node.js 18+ and npm

### Backend

```bash
# Create virtualenv
py -m venv backend/.venv                  # Windows
# python3 -m venv backend/.venv          # macOS/Linux

# Activate
backend\.venv\Scripts\activate            # Windows
# source backend/.venv/bin/activate      # macOS/Linux

# Install dependencies
pip install -r backend/requirements.txt

# Start the server (from repo root)
uvicorn backend.app.main:app --reload
# → API available at http://127.0.0.1:8000
# → Interactive docs at http://127.0.0.1:8000/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# → App available at http://localhost:5173
```

### Or use the start script (Git Bash / WSL)

```bash
bash start.sh
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SECRET_KEY` | `changeme-…` | JWT signing secret — **change in production** |
| `VITE_API_URL` | `http://127.0.0.1:8000` | Backend URL for frontend |

## Sample API Requests

```bash
# Sign up
curl -X POST http://localhost:8000/auth/signup \
	-H "Content-Type: application/json" \
	-d '{"name":"Alice","email":"alice@example.com","password":"secret123"}'

# Login
curl -X POST http://localhost:8000/auth/login \
	-H "Content-Type: application/json" \
	-d '{"email":"alice@example.com","password":"secret123"}'

# Create expense (with token)
curl -X POST http://localhost:8000/api/expenses \
	-H "Authorization: Bearer <token>" \
	-H "Content-Type: application/json" \
	-d '{"title":"Pizza","amount":900,"group_id":1,"paid_by_id":1,"split_between":[1,2,3]}'

# Get balances
curl http://localhost:8000/api/groups/1/balances

# Record settlement
curl -X POST http://localhost:8000/api/settle \
	-H "Content-Type: application/json" \
	-d '{"group_id":1,"payer_id":2,"payee_id":1,"amount":300,"note":"Cash"}'
```

## Seed Data

On first startup, the backend automatically seeds:

- **4 people**: Ariana, Marcus, Neha, Leo
- **3 groups**: Goa Escape, Household, Friends
- **5 expenses** across groups (villa deposit, groceries, flight tickets, dinner, electricity bill)

All seed people's passwords are empty — use the app's signup to create real accounts.
