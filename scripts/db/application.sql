-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ProjectCategory" AS ENUM ('BINARY_TREE', 'LINKED_LIST', 'BST', 'GRAPH', 'GRID', 'ARRAY', 'HEAP', 'STACK', 'TWO_POINTERS', 'BINARY_SEARCH', 'SLIDING_WINDOW', 'BACKTRACKING', 'DYNAMIC_PROGRAMMING', 'TRIE', 'BIT_MANIPULATION', 'MATH');

-- CreateEnum
CREATE TYPE "ProjectDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "CodeLanguage" AS ENUM ('JavaScript', 'Python');

-- CreateTable
CREATE TABLE "Problem" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "solved" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Problem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "bucketImage" TEXT,
    "usesLightMode" BOOLEAN NOT NULL DEFAULT false,
    "leetCodeUsername" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "LeetCodeUser" (
    "username" TEXT NOT NULL,
    "token" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userAvatar" TEXT NOT NULL,

    CONSTRAINT "LeetCodeUser_pkey" PRIMARY KEY ("username")
);

-- CreateTable
CREATE TABLE "PlaygroundProject" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT,
    "title" TEXT NOT NULL,
    "category" "ProjectCategory" NOT NULL,
    "difficulty" "ProjectDifficulty",
    "lcLink" TEXT,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "isExample" BOOLEAN NOT NULL DEFAULT false,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlaygroundProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaygroundSolution" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "timeComplexity" TEXT,
    "spaceComplexity" TEXT,
    "description" TEXT,
    "code" TEXT,
    "pythonCode" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlaygroundSolution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaygroundTestCase" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "slug" TEXT NOT NULL,
    "input" TEXT,
    "args" JSONB,
    "description" TEXT,

    CONSTRAINT "PlaygroundTestCase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_leetCodeUsername_key" ON "User"("leetCodeUsername");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE INDEX "PlaygroundProject_userId_idx" ON "PlaygroundProject"("userId");

-- CreateIndex
CREATE INDEX "PlaygroundProject_category_idx" ON "PlaygroundProject"("category");

-- CreateIndex
CREATE INDEX "PlaygroundProject_difficulty_idx" ON "PlaygroundProject"("difficulty");

-- CreateIndex
CREATE INDEX "PlaygroundProject_createdAt_idx" ON "PlaygroundProject"("createdAt");

-- CreateIndex
CREATE INDEX "PlaygroundProject_title_idx" ON "PlaygroundProject"("title");

-- CreateIndex
CREATE UNIQUE INDEX "PlaygroundProject_slug_key" ON "PlaygroundProject"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PlaygroundProject_title_userId_key" ON "PlaygroundProject"("title", "userId");

-- CreateIndex
CREATE INDEX "PlaygroundSolution_projectId_idx" ON "PlaygroundSolution"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "PlaygroundSolution_projectId_slug_key" ON "PlaygroundSolution"("projectId", "slug");

-- CreateIndex
CREATE INDEX "PlaygroundTestCase_projectId_idx" ON "PlaygroundTestCase"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "PlaygroundTestCase_projectId_slug_key" ON "PlaygroundTestCase"("projectId", "slug");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_leetCodeUsername_fkey" FOREIGN KEY ("leetCodeUsername") REFERENCES "LeetCodeUser"("username") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaygroundProject" ADD CONSTRAINT "PlaygroundProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaygroundSolution" ADD CONSTRAINT "PlaygroundSolution_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "PlaygroundProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaygroundTestCase" ADD CONSTRAINT "PlaygroundTestCase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "PlaygroundProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
