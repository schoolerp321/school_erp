
from pathlib import Path

ROOT = Path("school_erp")

# Complete School ERP project structure
structure = [
    # Admin Web
    "apps/admin-web/public",
    "apps/admin-web/src/assets",
    "apps/admin-web/src/components/common",
    "apps/admin-web/src/components/forms",
    "apps/admin-web/src/components/layouts",
    "apps/admin-web/src/features/dashboard",
    "apps/admin-web/src/features/admissions",
    "apps/admin-web/src/features/students",
    "apps/admin-web/src/features/guardians",
    "apps/admin-web/src/features/staff",
    "apps/admin-web/src/features/academics",
    "apps/admin-web/src/features/attendance",
    "apps/admin-web/src/features/fees",
    "apps/admin-web/src/features/examinations",
    "apps/admin-web/src/features/reports",
    "apps/admin-web/src/hooks",
    "apps/admin-web/src/services",
    "apps/admin-web/src/routes",
    "apps/admin-web/src/contexts",
    "apps/admin-web/src/utils",

    # Mobile App
    "apps/mobile-app/src/components",
    "apps/mobile-app/src/features/authentication",
    "apps/mobile-app/src/features/parent",
    "apps/mobile-app/src/features/teacher",
    "apps/mobile-app/src/features/attendance",
    "apps/mobile-app/src/features/homework",
    "apps/mobile-app/src/features/timetable",
    "apps/mobile-app/src/features/fees",
    "apps/mobile-app/src/features/notifications",
    "apps/mobile-app/src/navigation",
    "apps/mobile-app/src/services",
    "apps/mobile-app/src/hooks",
    "apps/mobile-app/src/utils",
    "apps/mobile-app/src/theme",

    # Backend
    "apps/backend/src/common",
    "apps/backend/src/config",
    "apps/backend/src/database",

    "apps/backend/src/modules/auth",
    "apps/backend/src/modules/users",
    "apps/backend/src/modules/roles-permissions",
    "apps/backend/src/modules/students",
    "apps/backend/src/modules/guardians",
    "apps/backend/src/modules/staff",
    "apps/backend/src/modules/admissions",
    "apps/backend/src/modules/academics",
    "apps/backend/src/modules/attendance",
    "apps/backend/src/modules/homework",
    "apps/backend/src/modules/timetable",
    "apps/backend/src/modules/fees",
    "apps/backend/src/modules/payments",
    "apps/backend/src/modules/refunds",
    "apps/backend/src/modules/examinations",
    "apps/backend/src/modules/report-cards",
    "apps/backend/src/modules/notifications",
    "apps/backend/src/modules/announcements",
    "apps/backend/src/modules/reports",
    "apps/backend/src/modules/audit-logs",

    "apps/backend/src/integrations/firebase",
    "apps/backend/src/integrations/razorpay",
    "apps/backend/src/integrations/storage",
    "apps/backend/src/integrations/notifications",
    "apps/backend/src/jobs",
    "apps/backend/test",

    # Shared Packages
    "packages/shared-types",
    "packages/shared-constants",
    "packages/api-contracts",

    # Database
    "database/prisma/migrations",
    "database/scripts",

    # Documentation
    "docs",

    # Infrastructure
    "infrastructure/docker",
    "infrastructure/cloud-run",
    "infrastructure/scripts",

    # GitHub
    ".github/workflows",
]

# Files to create
files = [
    # Admin Web
    "apps/admin-web/index.html",
    "apps/admin-web/package.json",
    "apps/admin-web/src/main.tsx",

    # Mobile
    "apps/mobile-app/app.json",
    "apps/mobile-app/package.json",

    # Backend
    "apps/backend/package.json",
    "apps/backend/src/app.module.ts",
    "apps/backend/src/main.ts",

    # Database
    "database/prisma/schema.prisma",
    "database/prisma/seed.ts",

    # Documentation
    "docs/PRD.md",
    "docs/SYSTEM_DESIGN.md",
    "docs/DATABASE_DESIGN.md",
    "docs/API_DESIGN.md",
    "docs/ER_DIAGRAM.md",
    "docs/DEVELOPMENT_GUIDELINES.md",

    # Root files
    ".env.example",
    ".gitignore",
    "package.json",
    "package-lock.json",
    "README.md",
]


def create_project():
    print(f"\nCreating project: {ROOT.resolve()}\n")

    # Create root directory
    ROOT.mkdir(parents=True, exist_ok=True)

    # Create directories
    for folder in structure:
        path = ROOT / folder
        path.mkdir(parents=True, exist_ok=True)
        print(f"[DIR]  {folder}")

    # Create files
    for file in files:
        path = ROOT / file
        path.parent.mkdir(parents=True, exist_ok=True)

        if not path.exists():
            path.touch()
            print(f"[FILE] {file}")
        else:
            print(f"[SKIP] {file} (already exists)")

    print("\n" + "=" * 50)
    print("School ERP project structure created successfully!")
    print(f"Project location: {ROOT.resolve()}")
    print("=" * 50)


if __name__ == "__main__":
    create_project()
