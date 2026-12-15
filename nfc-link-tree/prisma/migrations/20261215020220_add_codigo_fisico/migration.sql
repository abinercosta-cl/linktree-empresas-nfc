-- CreateEnum
CREATE TYPE "TipoCodigo" AS ENUM ('DEDICADO', 'CORINGA');

-- DropForeignKey
ALTER TABLE "Placa" DROP CONSTRAINT "Placa_empresaId_fkey";

-- DropTable
DROP TABLE "DynamicQR";

-- DropTable
DROP TABLE "Placa";

-- CreateTable
CREATE TABLE "CodigoFisico" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" "TipoCodigo" NOT NULL DEFAULT 'DEDICADO',
    "apelido" TEXT,
    "empresaId" TEXT,
    "linkGoogleAvaliacao" TEXT,
    "linkInstagram" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodigoFisico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CodigoFisico_codigo_key" ON "CodigoFisico"("codigo");

-- CreateIndex
CREATE INDEX "CodigoFisico_empresaId_idx" ON "CodigoFisico"("empresaId");

-- AddForeignKey
ALTER TABLE "CodigoFisico" ADD CONSTRAINT "CodigoFisico_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

