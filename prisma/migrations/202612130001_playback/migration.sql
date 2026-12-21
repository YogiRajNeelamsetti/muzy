CREATE TABLE "PlaybackCommand" (
 "userId" TEXT NOT NULL,
 "commandId" TEXT NOT NULL,
 "streamId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("userId", "commandId")
);
