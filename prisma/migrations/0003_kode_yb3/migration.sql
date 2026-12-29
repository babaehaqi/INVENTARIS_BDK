-- Klasifikasi dan lokasi bawaan diganti susunan resmi YB3 (diisi ulang oleh db:seed).
-- Perintah ini gagal dengan sendirinya jika sudah ada barang, sehingga tidak ada data yang hilang.
DELETE FROM `ItemType`;
DELETE FROM `Category`;
DELETE FROM `Warehouse`;

-- DropForeignKey
ALTER TABLE `Item` DROP FOREIGN KEY `Item_categoryId_fkey`;

-- DropForeignKey
ALTER TABLE `ItemType` DROP FOREIGN KEY `ItemType_categoryId_fkey`;

-- DropIndex
DROP INDEX `Item_categoryId_fkey` ON `Item`;

-- DropIndex
DROP INDEX `Item_code_key` ON `Item`;

-- DropIndex
DROP INDEX `ItemType_categoryId_number_key` ON `ItemType`;

-- AlterTable
ALTER TABLE `Item` DROP COLUMN `categoryId`,
    DROP COLUMN `code`,
    DROP COLUMN `entryYear`;

-- AlterTable
ALTER TABLE `ItemType` DROP COLUMN `categoryId`,
    ADD COLUMN `kindId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `Receipt` ADD COLUMN `purchaseYear` INTEGER NULL;

-- AlterTable
ALTER TABLE `StockLot` ADD COLUMN `assetNumber` INTEGER NULL,
    ADD COLUMN `checkNote` VARCHAR(500) NULL,
    ADD COLUMN `label` VARCHAR(150) NULL,
    ADD COLUMN `note` VARCHAR(500) NULL,
    ADD COLUMN `oldCode` VARCHAR(40) NULL,
    ADD COLUMN `price` DECIMAL(15, 0) NULL;

-- CreateTable
CREATE TABLE `ItemKind` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `categoryId` INTEGER NOT NULL,
    `number` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `ItemKind_categoryId_number_key`(`categoryId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Item_typeId_name_key` ON `Item`(`typeId`, `name`);

-- CreateIndex
CREATE UNIQUE INDEX `ItemType_kindId_number_key` ON `ItemType`(`kindId`, `number`);

-- CreateIndex
CREATE INDEX `StockLot_oldCode_idx` ON `StockLot`(`oldCode`);

-- AddForeignKey
ALTER TABLE `ItemKind` ADD CONSTRAINT `ItemKind_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ItemType` ADD CONSTRAINT `ItemType_kindId_fkey` FOREIGN KEY (`kindId`) REFERENCES `ItemKind`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

