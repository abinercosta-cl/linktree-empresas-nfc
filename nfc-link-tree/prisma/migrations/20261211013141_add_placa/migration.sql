-- CreateTable
CREATE TABLE "Placa" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "destinoUrl" TEXT,
    "empresaId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Placa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Placa_codigo_key" ON "Placa"("codigo");

-- CreateIndex
CREATE INDEX "Placa_empresaId_idx" ON "Placa"("empresaId");

-- AddForeignKey
ALTER TABLE "Placa" ADD CONSTRAINT "Placa_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

