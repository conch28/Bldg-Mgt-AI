-- CreateTable
CREATE TABLE "Filing" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'FILED',
    "amount" DECIMAL(14,2),
    "reference" TEXT,
    "filedBy" TEXT NOT NULL,
    "filedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    CONSTRAINT "Filing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorBill" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "vendorName" TEXT NOT NULL,
    "vendorTin" TEXT,
    "vendorVat" BOOLEAN NOT NULL DEFAULT true,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "ewtRate" DECIMAL(5,4) NOT NULL DEFAULT 0,
    "ewt" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPay" DECIMAL(14,2) NOT NULL,
    "prNumber" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'FOR_APPROVAL',
    "approvals" JSONB NOT NULL DEFAULT '[]',
    "enteredBy" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3),
    "paidRef" TEXT,
    "form2307At" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VendorBill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Filing_buildingId_key_period_key" ON "Filing"("buildingId", "key", "period");
CREATE UNIQUE INDEX "VendorBill_number_key" ON "VendorBill"("number");
CREATE INDEX "VendorBill_status_dueDate_idx" ON "VendorBill"("status", "dueDate");
