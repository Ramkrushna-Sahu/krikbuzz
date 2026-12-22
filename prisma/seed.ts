import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // 1. Seed always-live demo match
  await prisma.match.upsert({
    where: { id: "demo" },
    update: {},
    create: {
      id: "demo",
      title: "IND vs AUS — Live Demo T20",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
      status: "live",
    },
  });

  // 2. Seed default admin user
  const adminEmail = process.env.ADMIN_EMAIL || "admin@krikbuzz.local";
  const adminPass = process.env.ADMIN_PASSWORD || "Admin@123";
  const passwordHash = await bcrypt.hash(adminPass, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: Role.admin },
    create: {
      email: adminEmail,
      name: "Match Admin",
      passwordHash,
      role: Role.admin,
    },
  });

  console.log("Seed complete: match 'demo' and admin user ready.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });