-- Creator page concept: up to 3 highlights on the page (JSON) and offers (relational rows with
-- stable ids, click counts and an optional uploaded image media cleanup must keep).

-- ── Highlights ──────────────────────────────────────────────────────────────
ALTER TABLE "BioPage" ADD COLUMN "highlights" JSONB NOT NULL DEFAULT '[]';

-- ── Offers ──────────────────────────────────────────────────────────────────
CREATE TABLE "BioOffer" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "code" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT,
    "imageMediaId" TEXT,
    "expiresAt" DATE,
    "position" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BioOffer_pkey" PRIMARY KEY ("id")
);

-- "Get offer" clicks per UTC day (Analytics top items); page totals stay in PageDayStat.
CREATE TABLE "OfferDayStat" (
    "offerId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OfferDayStat_pkey" PRIMARY KEY ("offerId","day")
);

CREATE INDEX "BioOffer_pageId_position_idx" ON "BioOffer"("pageId", "position");
CREATE INDEX "BioOffer_imageMediaId_idx" ON "BioOffer"("imageMediaId");

ALTER TABLE "BioOffer" ADD CONSTRAINT "BioOffer_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "BioPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BioOffer" ADD CONSTRAINT "BioOffer_imageMediaId_fkey" FOREIGN KEY ("imageMediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OfferDayStat" ADD CONSTRAINT "OfferDayStat_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "BioOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
