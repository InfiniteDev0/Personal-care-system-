# Dewlane — Personal Care eCommerce System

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
pnpm dev                      # starts web, api and ml together
```

Open http://localhost:3001. The home page shows whether the Java API and Python AI are running.

## Folders
```
apps/web/   Next.js shop and admin pages
apps/api/   Spring Boot REST API
ml/         Python AI: data generator, churn model, recommender, FastAPI
database/   MySQL and MongoDB scripts
docs/       brand guide, diagrams, report material
```
