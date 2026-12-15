-- CreateTable
CREATE TABLE "DynamicQR" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "targetUrl" TEXT,
    "label" TEXT,
    "claimToken" TEXT NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "scans" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DynamicQR_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DynamicQR_slug_key" ON "DynamicQR"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "DynamicQR_claimToken_key" ON "DynamicQR"("claimToken");

