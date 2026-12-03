import "dotenv/config";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { Conversation } from "../models/Conversation.js";
import { DEMO_PRODUCTS, DEMO_SELLERS } from "./demoCatalog.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Seul DemoSeller sert aux démonstrations : son mot de passe est connu.
// Les autres vendeurs reçoivent un mot de passe aléatoire jamais affiché.
const DEMO_SELLER_PASSWORD = "Demo-Seller-2026!";

// "DemoSeller" donne demo-seller@antunes.local, l'adresse utilisée en démo.
export function demoSellerEmail(pseudo) {
  const slug = pseudo
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return `${slug}@antunes.local`;
}

export function buildDemoProducts(sellerIdsByPseudo, now = Date.now()) {
  return DEMO_PRODUCTS.map(({ slug, seller, daysAgo, ...fields }) => {
    const createdAt = new Date(now - daysAgo * DAY_MS);

    return {
      ...fields,
      imageUrl: `/products/${slug}.webp`,
      seller: sellerIdsByPseudo.get(seller),
      createdAt,
      updatedAt: createdAt,
    };
  });
}

async function seed() {
  await connectDB(process.env.MONGO_URI);
  const now = Date.now();

  // Les commandes et conversations pointent vers les annonces : on repart
  // de zéro pour ne garder aucune référence vers une annonce supprimée.
  // Les comptes des membres (dont DemoAcheteur) sont conservés.
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Conversation.deleteMany({}),
  ]);
  await User.updateMany({}, { $set: { favorites: [] } });
  await User.deleteMany({
    email: { $in: DEMO_SELLERS.map(({ pseudo }) => demoSellerEmail(pseudo)) },
  });

  const sellerIdsByPseudo = new Map();

  for (const { pseudo, firstName, lastName, memberForDays } of DEMO_SELLERS) {
    const password =
      pseudo === "DemoSeller"
        ? DEMO_SELLER_PASSWORD
        : randomBytes(24).toString("base64url");
    const createdAt = new Date(now - memberForDays * DAY_MS);
    const seller = await User.create({
      pseudo,
      email: demoSellerEmail(pseudo),
      passwordHash: await User.hashPassword(password),
      firstName,
      lastName,
      // Comptes de démonstration : adresses fictives, considérées comme
      // confirmées pour pouvoir publier des annonces.
      emailVerifiedAt: createdAt,
      createdAt,
    });
    sellerIdsByPseudo.set(pseudo, seller._id);
  }

  // timestamps: false pour garder les dates de publication étalées.
  await Product.insertMany(buildDemoProducts(sellerIdsByPseudo, now), {
    timestamps: false,
  });

  console.log(
    `Base réinitialisée : ${DEMO_PRODUCTS.length} annonces, ${DEMO_SELLERS.length} vendeurs.`,
  );

  await disconnectDB();
}

// Le module est aussi importé par les tests : on ne lance le seed que
// lorsqu'il est exécuté directement (npm run seed).
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  seed().catch((error) => {
    console.error("Échec du seed :", error);
    process.exit(1);
  });
}
