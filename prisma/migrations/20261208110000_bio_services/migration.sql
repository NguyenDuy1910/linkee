-- Services: bookable cards under the Links | Services | Offers switch (relational rows with
-- stable ids, click counts and an optional uploaded image media cleanup must keep).
CREATE TABLE "BioService" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "price" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT,
    "imageMediaId" TEXT,
    "position" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BioService_pkey" PRIMARY KEY ("id")
);

-- "Book" clicks per UTC day (Analytics top items); page totals stay in PageDayStat.
CREATE TABLE "ServiceDayStat" (
    "serviceId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ServiceDayStat_pkey" PRIMARY KEY ("serviceId","day")
);

CREATE INDEX "BioService_pageId_position_idx" ON "BioService"("pageId", "position");
CREATE INDEX "BioService_imageMediaId_idx" ON "BioService"("imageMediaId");

ALTER TABLE "BioService" ADD CONSTRAINT "BioService_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "BioPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BioService" ADD CONSTRAINT "BioService_imageMediaId_fkey" FOREIGN KEY ("imageMediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceDayStat" ADD CONSTRAINT "ServiceDayStat_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "BioService"("id") ON DELETE CASCADE ON UPDATE CASCADE;
