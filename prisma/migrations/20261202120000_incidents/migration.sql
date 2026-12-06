-- CreateTable
CREATE TABLE "Incident" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "buildingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "amount" DECIMAL(14,2),
    "employer" TEXT NOT NULL DEFAULT 'US',
    "discoveredAt" TIMESTAMP(3) NOT NULL,
    "flaggedBy" TEXT NOT NULL,
    "reportedAt" TIMESTAMP(3),
    "action" TEXT,
    "rootCause" TEXT,
    "fix" TEXT,
    "rootCauseAt" TIMESTAMP(3),
    "outcome" TEXT,
    "status" TEXT NOT NULL DEFAULT 'FLAGGED',
    "closedAt" TIMESTAMP(3),
    "closedBy" TEXT,
    "timeline" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Incident_number_key" ON "Incident"("number");

-- CreateIndex
CREATE INDEX "Incident_buildingId_status_idx" ON "Incident"("buildingId", "status");

