/*
  Warnings:

  - You are about to drop the `documents` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `items` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('TRAIN', 'ELEVATOR');

-- CreateEnum
CREATE TYPE "CapabilityType" AS ENUM ('POSITION', 'ELECTRICAL');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('PENDING', 'SUCCESS', 'PARTIAL', 'ERROR');

-- DropTable
DROP TABLE "documents";

-- DropTable
DROP TABLE "items";

-- CreateTable
CREATE TABLE "cfg_device" (
    "id" VARCHAR(10) NOT NULL,
    "idExternal" VARCHAR(50) NOT NULL,
    "resource" "ResourceType" NOT NULL,
    "capability" "CapabilityType" NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "cfg_device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_execution_batch" (
    "id" TEXT NOT NULL,
    "dateStart" TIMESTAMPTZ NOT NULL,
    "dateEnd" TIMESTAMPTZ,
    "nmDevicesDetected" INTEGER,
    "nmDevicesDeactivated" INTEGER,
    "deStatus" "BatchStatus" NOT NULL DEFAULT 'PENDING',
    "deError" TEXT,
    "dateCreated" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_execution_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_raw_data" (
    "id" TEXT NOT NULL,
    "idBatch" TEXT NOT NULL,
    "dateExecution" TIMESTAMPTZ NOT NULL,
    "payload" JSONB NOT NULL,
    "dateCreated" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_raw_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_device_snapshot" (
    "id" TEXT NOT NULL,
    "idDevice" VARCHAR(10) NOT NULL,
    "idBatch" TEXT NOT NULL,
    "resource" "ResourceType" NOT NULL,
    "capability" "CapabilityType" NOT NULL,
    "status" "DeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "dateCreated" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_device_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_train_position" (
    "id" TEXT NOT NULL,
    "idSnapshot" VARCHAR(36) NOT NULL,
    "idDepartureStation" VARCHAR(10),
    "idNextStation" VARCHAR(10),
    "minutesToNextStation" DOUBLE PRECISION,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,

    CONSTRAINT "job_train_position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rail_station" (
    "id" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "rail_station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rail_route" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "geoJson" JSONB NOT NULL,

    CONSTRAINT "rail_route_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_TrainRouteToTrainStation" (
    "A" TEXT NOT NULL,
    "B" VARCHAR(10) NOT NULL,

    CONSTRAINT "_TrainRouteToTrainStation_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "cfg_device_idExternal_idx" ON "cfg_device"("idExternal");

-- CreateIndex
CREATE INDEX "cfg_device_resource_idx" ON "cfg_device"("resource");

-- CreateIndex
CREATE INDEX "cfg_device_capability_idx" ON "cfg_device"("capability");

-- CreateIndex
CREATE UNIQUE INDEX "cfg_device_idExternal_resource_capability_key" ON "cfg_device"("idExternal", "resource", "capability");

-- CreateIndex
CREATE INDEX "job_execution_batch_dateStart_idx" ON "job_execution_batch"("dateStart");

-- CreateIndex
CREATE INDEX "job_execution_batch_deStatus_idx" ON "job_execution_batch"("deStatus");

-- CreateIndex
CREATE INDEX "job_raw_data_idBatch_idx" ON "job_raw_data"("idBatch");

-- CreateIndex
CREATE INDEX "job_raw_data_dateExecution_idx" ON "job_raw_data"("dateExecution");

-- CreateIndex
CREATE INDEX "job_device_snapshot_idDevice_dateCreated_idx" ON "job_device_snapshot"("idDevice", "dateCreated");

-- CreateIndex
CREATE INDEX "job_device_snapshot_idBatch_idx" ON "job_device_snapshot"("idBatch");

-- CreateIndex
CREATE INDEX "job_device_snapshot_resource_capability_idx" ON "job_device_snapshot"("resource", "capability");

-- CreateIndex
CREATE UNIQUE INDEX "job_train_position_idSnapshot_key" ON "job_train_position"("idSnapshot");

-- CreateIndex
CREATE INDEX "job_train_position_idSnapshot_idx" ON "job_train_position"("idSnapshot");

-- CreateIndex
CREATE INDEX "job_train_position_idDepartureStation_idx" ON "job_train_position"("idDepartureStation");

-- CreateIndex
CREATE INDEX "job_train_position_idNextStation_idx" ON "job_train_position"("idNextStation");

-- CreateIndex
CREATE INDEX "rail_station_name_idx" ON "rail_station"("name");

-- CreateIndex
CREATE INDEX "_TrainRouteToTrainStation_B_index" ON "_TrainRouteToTrainStation"("B");

-- AddForeignKey
ALTER TABLE "job_raw_data" ADD CONSTRAINT "job_raw_data_idBatch_fkey" FOREIGN KEY ("idBatch") REFERENCES "job_execution_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_device_snapshot" ADD CONSTRAINT "job_device_snapshot_idDevice_fkey" FOREIGN KEY ("idDevice") REFERENCES "cfg_device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_device_snapshot" ADD CONSTRAINT "job_device_snapshot_idBatch_fkey" FOREIGN KEY ("idBatch") REFERENCES "job_execution_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_train_position" ADD CONSTRAINT "job_train_position_idSnapshot_fkey" FOREIGN KEY ("idSnapshot") REFERENCES "job_device_snapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_train_position" ADD CONSTRAINT "job_train_position_idDepartureStation_fkey" FOREIGN KEY ("idDepartureStation") REFERENCES "rail_station"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_train_position" ADD CONSTRAINT "job_train_position_idNextStation_fkey" FOREIGN KEY ("idNextStation") REFERENCES "rail_station"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TrainRouteToTrainStation" ADD CONSTRAINT "_TrainRouteToTrainStation_A_fkey" FOREIGN KEY ("A") REFERENCES "rail_route"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TrainRouteToTrainStation" ADD CONSTRAINT "_TrainRouteToTrainStation_B_fkey" FOREIGN KEY ("B") REFERENCES "rail_station"("id") ON DELETE CASCADE ON UPDATE CASCADE;
