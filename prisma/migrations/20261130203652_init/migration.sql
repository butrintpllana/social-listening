-- CreateTable
CREATE TABLE "Search" (
    "id" SERIAL NOT NULL,
    "keywords" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Search_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" SERIAL NOT NULL,
    "platform" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "community" TEXT,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "likeCount" INTEGER,
    "replyCount" INTEGER,
    "repostCount" INTEGER,
    "relevant" BOOLEAN,
    "eventType" TEXT,
    "sensitivity" TEXT,
    "aiReason" TEXT,
    "draft" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "searchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_platform_externalId_key" ON "Lead"("platform", "externalId");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_searchId_fkey" FOREIGN KEY ("searchId") REFERENCES "Search"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
