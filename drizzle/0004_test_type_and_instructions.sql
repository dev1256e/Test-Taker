CREATE TYPE "public"."test_type" AS ENUM('MIXED', 'MCQ', 'DSA');--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "test_type" "test_type" DEFAULT 'MIXED' NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "instruction_points" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "instruction_preset" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
UPDATE "tests" SET "instruction_points" = '["g_timer","g_autosubmit","g_window","g_autosave","g_once","g_device","s_order","s_lock","s_timed","n_palette","n_review","m_scheme","m_multi","m_total","m_results","c_lang","c_norun","c_partial","c_switch","p_fullscreen","p_tabs","p_copy","p_one_device","p_honesty"]'::jsonb WHERE "instruction_points" = '[]'::jsonb;
