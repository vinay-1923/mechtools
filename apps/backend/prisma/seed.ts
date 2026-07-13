import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash(
    process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'ChangeMe@123',
    10,
  );

  const superAdmin = await prisma.user.upsert({
    where: { email: process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@mechforce.com' },
    update: {},
    create: {
      name: 'Super Admin',
      email: process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@mechforce.com',
      passwordHash: password,
      role: Role.SUPER_ADMIN,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'ops.admin@mechforce.com' },
    update: {},
    create: {
      name: 'Operations Admin',
      email: 'ops.admin@mechforce.com',
      passwordHash: password,
      role: Role.ADMIN,
    },
  });

  const salesExec = await prisma.user.upsert({
    where: { email: 'sales1@mechforce.com' },
    update: {},
    create: {
      name: 'Rahul Sharma',
      email: 'sales1@mechforce.com',
      phone: '+919000000001',
      passwordHash: password,
      role: Role.SALES_EXECUTIVE,
    },
  });

  const storeManager = await prisma.user.upsert({
    where: { email: 'store1@mechforce.com' },
    update: {},
    create: {
      name: 'Warehouse Manager',
      email: 'store1@mechforce.com',
      passwordHash: password,
      role: Role.STORE_MANAGER,
    },
  });

  const warehouse = await prisma.warehouse.upsert({
    where: { id: 'seed-main-warehouse' },
    update: {},
    create: { id: 'seed-main-warehouse', name: 'Main Warehouse', location: 'Pune, MH' },
  });

  const category = await prisma.category.upsert({
    where: { id: 'seed-category-fasteners' },
    update: {},
    create: { id: 'seed-category-fasteners', name: 'Fasteners' },
  });

  const product = await prisma.product.upsert({
    where: { sku: 'MF-BOLT-001' },
    update: {},
    create: {
      sku: 'MF-BOLT-001',
      barcode: '8901234567001',
      name: 'M10 Hex Bolt (Pack of 100)',
      description: 'High-tensile M10 hex bolts, zinc-plated.',
      unitPrice: 450.0,
      unit: 'BOX',
      categoryId: category.id,
    },
  });

  await prisma.stockItem.upsert({
    where: { productId_warehouseId: { productId: product.id, warehouseId: warehouse.id } },
    update: {},
    create: {
      productId: product.id,
      warehouseId: warehouse.id,
      currentStock: 500,
      reservedStock: 0,
      lowStockThreshold: 50,
    },
  });

  await prisma.customer.upsert({
    where: { phone: '+919876543210' },
    update: {},
    create: {
      customerCode: 'CUST-SEED-0001',
      name: 'Acme Fabricators',
      companyName: 'Acme Fabricators Pvt Ltd',
      phone: '+919876543210',
      email: 'purchase@acme-fab.example',
      billingAddress: 'Plot 12, MIDC Industrial Area, Pune',
      shippingAddress: 'Plot 12, MIDC Industrial Area, Pune',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411019',
      salesExecutiveId: salesExec.id,
      createdById: salesExec.id,
    },
  });

  // eslint-disable-next-line no-console
  console.log('Seed complete:');
  // eslint-disable-next-line no-console
  console.log({ superAdmin: superAdmin.email, admin: admin.email, salesExec: salesExec.email, storeManager: storeManager.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
