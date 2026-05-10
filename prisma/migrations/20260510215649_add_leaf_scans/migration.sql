-- CreateTable
CREATE TABLE "leaf_scans" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "prediction" TEXT NOT NULL,
    "confidence" DECIMAL(5,2) NOT NULL,
    "imageNote" TEXT,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leaf_scans_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "leaf_scans" ADD CONSTRAINT "leaf_scans_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "crop_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
