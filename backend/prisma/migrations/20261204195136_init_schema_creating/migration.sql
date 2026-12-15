-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "creating";

-- CreateEnum
CREATE TYPE "creating"."visibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "creating"."scenario_status" AS ENUM ('PUBLISHED', 'DELETED');

-- CreateEnum
CREATE TYPE "creating"."question_type" AS ENUM ('FREE_TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE');

-- CreateTable
CREATE TABLE "creating"."scenarios" (
    "id" UUID NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "synopsis" VARCHAR(1000) NOT NULL,
    "main_prompt" TEXT NOT NULL,
    "visibility" "creating"."visibility" NOT NULL DEFAULT 'PRIVATE',
    "status" "creating"."scenario_status" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "author_id" UUID,

    CONSTRAINT "scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creating"."questions" (
    "id" UUID NOT NULL,
    "type" "creating"."question_type" NOT NULL,
    "label" VARCHAR(255) NOT NULL,
    "variable_name" VARCHAR(50) NOT NULL,
    "position" INTEGER NOT NULL,
    "scenario_id" UUID NOT NULL,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creating"."question_options" (
    "id" UUID NOT NULL,
    "label" VARCHAR(255) NOT NULL,
    "position" INTEGER NOT NULL,
    "question_id" UUID NOT NULL,

    CONSTRAINT "question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creating"."author_contexts" (
    "id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "scenario_id" UUID NOT NULL,

    CONSTRAINT "author_contexts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creating"."tags" (
    "id" UUID NOT NULL,
    "name" VARCHAR(30) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creating"."scenario_tags" (
    "scenario_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,

    CONSTRAINT "scenario_tags_pkey" PRIMARY KEY ("scenario_id","tag_id")
);

-- CreateIndex
CREATE INDEX "scenarios_author_id_idx" ON "creating"."scenarios"("author_id");

-- CreateIndex
CREATE INDEX "scenarios_visibility_status_idx" ON "creating"."scenarios"("visibility", "status");

-- CreateIndex
CREATE UNIQUE INDEX "questions_scenario_id_variable_name_key" ON "creating"."questions"("scenario_id", "variable_name");

-- CreateIndex
CREATE INDEX "question_options_question_id_idx" ON "creating"."question_options"("question_id");

-- CreateIndex
CREATE INDEX "author_contexts_scenario_id_idx" ON "creating"."author_contexts"("scenario_id");

-- CreateIndex
CREATE UNIQUE INDEX "tags_name_key" ON "creating"."tags"("name");

-- CreateIndex
CREATE INDEX "scenario_tags_tag_id_idx" ON "creating"."scenario_tags"("tag_id");

-- AddForeignKey
ALTER TABLE "creating"."scenarios" ADD CONSTRAINT "scenarios_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "accounts"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creating"."questions" ADD CONSTRAINT "questions_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "creating"."scenarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creating"."question_options" ADD CONSTRAINT "question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "creating"."questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creating"."author_contexts" ADD CONSTRAINT "author_contexts_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "creating"."scenarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creating"."scenario_tags" ADD CONSTRAINT "scenario_tags_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "creating"."scenarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creating"."scenario_tags" ADD CONSTRAINT "scenario_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "creating"."tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;
