-- CreateTable
CREATE TABLE `Donation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(20) NOT NULL,
    `donorName` VARCHAR(150) NOT NULL,
    `donorPhone` VARCHAR(30) NULL,
    `arrivedAt` DATE NOT NULL,
    `note` VARCHAR(1000) NULL,
    `status` ENUM('MENUNGGU', 'DISETUJUI', 'DITOLAK', 'SELESAI') NOT NULL DEFAULT 'MENUNGGU',
    `version` INTEGER NOT NULL DEFAULT 1,
    `rejectReason` VARCHAR(500) NULL,
    `createdById` INTEGER NOT NULL,
    `verifiedById` INTEGER NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Donation_number_key`(`number`),
    INDEX `Donation_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DonationLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `donationId` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unit` VARCHAR(30) NOT NULL,
    `condition` ENUM('BAIK', 'RUSAK') NOT NULL,
    `expiresAt` DATE NULL,
    `declinedReason` VARCHAR(500) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Receipt` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(20) NOT NULL,
    `source` ENUM('DONASI', 'PEMBELIAN', 'SALDO_AWAL', 'LAINNYA') NOT NULL,
    `sourceName` VARCHAR(150) NULL,
    `donationLineId` INTEGER NULL,
    `itemId` INTEGER NOT NULL,
    `warehouseId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `allocation` ENUM('UMUM', 'DONASI', 'EVENT') NOT NULL,
    `condition` ENUM('BAIK', 'RUSAK') NOT NULL,
    `receivedAt` DATE NOT NULL,
    `expiresAt` DATE NULL,
    `note` VARCHAR(1000) NULL,
    `createdById` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Receipt_number_key`(`number`),
    UNIQUE INDEX `Receipt_donationLineId_key`(`donationLineId`),
    INDEX `Receipt_receivedAt_idx`(`receivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockLot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `itemId` INTEGER NOT NULL,
    `warehouseId` INTEGER NOT NULL,
    `receiptId` INTEGER NOT NULL,
    `allocation` ENUM('UMUM', 'DONASI', 'EVENT') NOT NULL,
    `condition` ENUM('BAIK', 'RUSAK') NOT NULL,
    `expiresAt` DATE NULL,
    `onHand` INTEGER NOT NULL,
    `unitCode` VARCHAR(30) NULL,
    `serialNumber` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `StockLot_unitCode_key`(`unitCode`),
    INDEX `StockLot_itemId_warehouseId_allocation_idx`(`itemId`, `warehouseId`, `allocation`),
    INDEX `StockLot_expiresAt_idx`(`expiresAt`),
    UNIQUE INDEX `StockLot_itemId_serialNumber_key`(`itemId`, `serialNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockMovement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` ENUM('MASUK', 'KELUAR', 'PINJAM', 'KEMBALI', 'HILANG') NOT NULL,
    `itemId` INTEGER NOT NULL,
    `lotId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `balance` INTEGER NOT NULL,
    `reason` VARCHAR(300) NOT NULL,
    `outgoingId` INTEGER NULL,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StockMovement_itemId_id_idx`(`itemId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Outgoing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(20) NOT NULL,
    `kind` ENUM('KELUAR', 'PINJAM') NOT NULL,
    `status` ENUM('DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN', 'DIPINJAM', 'SELESAI') NOT NULL DEFAULT 'DIAJUKAN',
    `itemId` INTEGER NOT NULL,
    `warehouseId` INTEGER NOT NULL,
    `allocation` ENUM('UMUM', 'DONASI', 'EVENT') NOT NULL,
    `quantity` INTEGER NOT NULL,
    `personName` VARCHAR(150) NOT NULL,
    `personPhone` VARCHAR(30) NULL,
    `personPosition` VARCHAR(100) NULL,
    `institution` VARCHAR(150) NULL,
    `relation` VARCHAR(200) NULL,
    `purpose` VARCHAR(500) NOT NULL,
    `startDate` DATE NOT NULL,
    `dueDate` DATE NULL,
    `note` VARCHAR(1000) NULL,
    `decisionNote` VARCHAR(500) NULL,
    `conditionBefore` VARCHAR(500) NULL,
    `conditionAfter` VARCHAR(1000) NULL,
    `createdById` INTEGER NOT NULL,
    `decidedById` INTEGER NULL,
    `decidedAt` DATETIME(3) NULL,
    `handedAt` DATETIME(3) NULL,
    `returnedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Outgoing_number_key`(`number`),
    INDEX `Outgoing_kind_status_idx`(`kind`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OutgoingLot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `outgoingId` INTEGER NOT NULL,
    `lotId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `returnedGood` INTEGER NOT NULL DEFAULT 0,
    `returnedDamaged` INTEGER NOT NULL DEFAULT 0,
    `lost` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `OutgoingLot_outgoingId_lotId_key`(`outgoingId`, `lotId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Attachment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` ENUM('FOTO', 'STRUK') NOT NULL,
    `file` VARCHAR(80) NOT NULL,
    `mime` VARCHAR(40) NOT NULL,
    `donationId` INTEGER NULL,
    `receiptId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Attachment_file_key`(`file`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Donation` ADD CONSTRAINT `Donation_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Donation` ADD CONSTRAINT `Donation_verifiedById_fkey` FOREIGN KEY (`verifiedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DonationLine` ADD CONSTRAINT `DonationLine_donationId_fkey` FOREIGN KEY (`donationId`) REFERENCES `Donation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Receipt` ADD CONSTRAINT `Receipt_donationLineId_fkey` FOREIGN KEY (`donationLineId`) REFERENCES `DonationLine`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Receipt` ADD CONSTRAINT `Receipt_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Receipt` ADD CONSTRAINT `Receipt_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Receipt` ADD CONSTRAINT `Receipt_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockLot` ADD CONSTRAINT `StockLot_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockLot` ADD CONSTRAINT `StockLot_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockLot` ADD CONSTRAINT `StockLot_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `Receipt`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `StockLot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_outgoingId_fkey` FOREIGN KEY (`outgoingId`) REFERENCES `Outgoing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Outgoing` ADD CONSTRAINT `Outgoing_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Outgoing` ADD CONSTRAINT `Outgoing_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `Warehouse`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Outgoing` ADD CONSTRAINT `Outgoing_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Outgoing` ADD CONSTRAINT `Outgoing_decidedById_fkey` FOREIGN KEY (`decidedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OutgoingLot` ADD CONSTRAINT `OutgoingLot_outgoingId_fkey` FOREIGN KEY (`outgoingId`) REFERENCES `Outgoing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OutgoingLot` ADD CONSTRAINT `OutgoingLot_lotId_fkey` FOREIGN KEY (`lotId`) REFERENCES `StockLot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_donationId_fkey` FOREIGN KEY (`donationId`) REFERENCES `Donation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `Receipt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

