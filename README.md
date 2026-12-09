# Dewlane: Personal Care eCommerce System

**E-Commerce Intelligent Analytics & Personalization Suite** (Aptech eProject, Sem-4) by **Abdimalik Mohammed**.

Dewlane is an invented personal care store (skincare, haircare, body & bath, fragrance, men's grooming).
Customers get personal product recommendations; the admin sees which customers are likely to stop
buying (churn) and can send them a retention discount.

| Part | Where | Built with |
|---|---|---|
| Shop + admin pages | http://localhost:3001 | Next.js 16, React 19, Tailwind CSS 4 |
| REST API | http://localhost:8082/api | Java 17, Spring Boot 4.1 |
| AI service | http://127.0.0.1:8002/docs | Python, pandas, scikit-learn, FastAPI |
| Users, orders, transactions | MySQL `dewlane` | |
| Products, reviews, clickstream | MongoDB `dewlane` | |

## Quick start (Windows, PowerShell)

Needs: Java 17+, Node 22 + pnpm, Python 3.14, MySQL 8+, MongoDB 7+.

```powershell
Copy-Item .env.example .env   # then fill in the secrets
pnpm install                  # Next.js + dev tools
pnpm ml:setup                 # Python virtual environment
pnpm db:setup                 # once: database + app user (asks for the MySQL root password)
pnpm db:restore               # loads the exported databases with the practice data
pnpm ml:train                 # trains the churn model and the recommender
pnpm dev                      # starts web, api and ml together
```

Open http://localhost:3001 (shop) or http://localhost:3001/admin (admin). Demo logins are in the
[User Guide](docs/user-guide.md#12-demo-accounts); the full setup is in the [Developer's Guide](docs/developer-guide.md#3-setting-up-a-development-machine-windows).

## Documentation

| Document | What it covers |
|---|---|
| [User Guide](docs/user-guide.md) | how customers and the administrator use Dewlane |
| [Developer's Guide](docs/developer-guide.md) | install, run, every module, how to extend and test |
| [Architecture](docs/diagrams/architecture.md) · [ER diagram](docs/diagrams/er-diagram.md) · [Use cases](docs/diagrams/use-case.md) · [Sequence diagrams](docs/diagrams/sequence-diagrams.md) | system design |
| [Algorithm rationale](docs/algorithm-rationale.md) · [Churn definition](docs/churn-definition.md) | why these models, with the numbers |
| [Test cases](docs/test-cases.md) | 21 Java and 56 Python tests, a 27-check smoke test and 40+ end-to-end cases, all passing |
| [Database export](database/export/README.md) | SQL dump + MongoDB schemas and documents |
| [Product photos](database/photos/README.md) | adding photos one by one in the admin, or all at once with `pnpm photos:load` |

## Folders
```
apps/web/   Next.js shop and admin pages
apps/api/   Spring Boot REST API
ml/         Python AI: data generator, churn model, recommender, FastAPI
database/   MySQL and MongoDB scripts
docs/       brand guide, diagrams, report material
```
