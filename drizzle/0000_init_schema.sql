CREATE TABLE "admin_notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"reference_id" integer DEFAULT 0 NOT NULL,
	"reference_code" text NOT NULL,
	"person_name" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"organization_name" text DEFAULT '' NOT NULL,
	"content" text NOT NULL,
	"category" text NOT NULL,
	"eligibility" text DEFAULT '' NOT NULL,
	"important_dates" text DEFAULT '' NOT NULL,
	"link_url" text DEFAULT '' NOT NULL,
	"youtube_url" text DEFAULT '' NOT NULL,
	"last_verified_date" text DEFAULT '' NOT NULL,
	"published_date" text NOT NULL,
	"expires_at" text DEFAULT '' NOT NULL,
	"author_sub" text DEFAULT '' NOT NULL,
	"author_name" text DEFAULT 'IDEA BRIDGE Admin' NOT NULL,
	"author_email" text DEFAULT '' NOT NULL,
	"author_linkedin_url" text DEFAULT '' NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aptitude_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_name" text DEFAULT 'General' NOT NULL,
	"topic" text DEFAULT 'Quantitative Aptitude' NOT NULL,
	"difficulty" text DEFAULT 'Intermediate' NOT NULL,
	"question_text" text NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"correct_option_index" integer DEFAULT 0 NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "call_bookings" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_code" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"whatsapp_number" text DEFAULT '' NOT NULL,
	"call_topic" text NOT NULL,
	"meeting_mode" text DEFAULT 'Google Meet' NOT NULL,
	"preferred_date" text NOT NULL,
	"preferred_time_slot" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Requested' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "call_bookings_booking_code_unique" UNIQUE("booking_code")
);
--> statement-breakpoint
CREATE TABLE "client_inquiries" (
	"id" serial PRIMARY KEY NOT NULL,
	"inquiry_code" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"education_background" text DEFAULT '' NOT NULL,
	"linkedin_sub" text DEFAULT '' NOT NULL,
	"linkedin_profile_url" text DEFAULT '' NOT NULL,
	"github_url" text DEFAULT '' NOT NULL,
	"portfolio_url" text DEFAULT '' NOT NULL,
	"other_links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"project_title" text NOT NULL,
	"website_category" text NOT NULL,
	"project_description" text NOT NULL,
	"additional_requirements" text DEFAULT '' NOT NULL,
	"required_pages" text DEFAULT '' NOT NULL,
	"required_functionality" text DEFAULT '' NOT NULL,
	"required_features" text DEFAULT '' NOT NULL,
	"reference_websites" text DEFAULT '' NOT NULL,
	"reference_files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ppt_topic" text DEFAULT '' NOT NULL,
	"slide_count" integer DEFAULT 0 NOT NULL,
	"preferred_delivery_date" text DEFAULT '' NOT NULL,
	"is_first_project" boolean DEFAULT true NOT NULL,
	"order_number_for_customer" integer DEFAULT 1 NOT NULL,
	"pricing_tier" text DEFAULT 'FREE_FIRST_ORDER' NOT NULL,
	"calculated_price_inr" integer DEFAULT 0 NOT NULL,
	"previous_project_ref" text DEFAULT '' NOT NULL,
	"project_summary" text DEFAULT '' NOT NULL,
	"email_delivery_status" text DEFAULT 'Pending' NOT NULL,
	"eligibility_status" text DEFAULT 'Pending Review' NOT NULL,
	"sheets_sync_status" text DEFAULT 'Pending' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "client_inquiries_inquiry_code_unique" UNIQUE("inquiry_code")
);
--> statement-breakpoint
CREATE TABLE "community_post_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"author_sub" text NOT NULL,
	"author_name" text NOT NULL,
	"author_avatar" text DEFAULT '' NOT NULL,
	"author_linkedin_url" text DEFAULT '' NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_post_likes" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"user_sub" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_sub" text NOT NULL,
	"author_name" text NOT NULL,
	"author_avatar" text DEFAULT '' NOT NULL,
	"author_headline" text DEFAULT 'IDEA BRIDGE Developer' NOT NULL,
	"author_linkedin_url" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'Project Update' NOT NULL,
	"content" text NOT NULL,
	"image_url" text DEFAULT '' NOT NULL,
	"share_count" integer DEFAULT 0 NOT NULL,
	"moderation_status" text DEFAULT 'Active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'Unread' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"inquiry_id" integer NOT NULL,
	"linkedin_sub" text DEFAULT '' NOT NULL,
	"normalized_linkedin_url" text DEFAULT '' NOT NULL,
	"normalized_email" text DEFAULT '' NOT NULL,
	"normalized_phone" text DEFAULT '' NOT NULL,
	"service_category" text NOT NULL,
	"order_number" integer DEFAULT 1 NOT NULL,
	"is_free_order" boolean DEFAULT true NOT NULL,
	"price_inr" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"linkedin_sub" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"normalized_email" text DEFAULT '' NOT NULL,
	"full_name" text DEFAULT '' NOT NULL,
	"headline" text DEFAULT 'IDEA BRIDGE Member' NOT NULL,
	"avatar_url" text DEFAULT '' NOT NULL,
	"linkedin_profile_url" text DEFAULT '' NOT NULL,
	"normalized_linkedin_url" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"normalized_phone" text DEFAULT '' NOT NULL,
	"is_authorized_publisher" boolean DEFAULT true NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "linkedin_users_linkedin_sub_unique" UNIQUE("linkedin_sub")
);
--> statement-breakpoint
CREATE TABLE "oauth_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"linkedin_sub" text NOT NULL,
	"access_token" text DEFAULT '' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "oauth_sessions_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
CREATE TABLE "opportunities" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"organization_name" text NOT NULL,
	"organization_logo" text DEFAULT '' NOT NULL,
	"category_id" integer,
	"category_slug" text NOT NULL,
	"short_description" text NOT NULL,
	"overview" text DEFAULT '' NOT NULL,
	"eligibility" text NOT NULL,
	"qualification" text DEFAULT '' NOT NULL,
	"required_skills" text DEFAULT '' NOT NULL,
	"application_process" text DEFAULT '' NOT NULL,
	"documents_required" text DEFAULT '' NOT NULL,
	"location" text NOT NULL,
	"application_mode" text DEFAULT 'Online' NOT NULL,
	"opening_date" text DEFAULT '' NOT NULL,
	"deadline" text DEFAULT '' NOT NULL,
	"official_application_url" text NOT NULL,
	"official_source_url" text NOT NULL,
	"last_verified_date" text NOT NULL,
	"status" text DEFAULT 'Open' NOT NULL,
	"publication_status" text DEFAULT 'Draft' NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "opportunities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "opportunity_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "opportunity_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "payment_milestones" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"milestone_number" integer NOT NULL,
	"title" text NOT NULL,
	"amount_inr" integer NOT NULL,
	"status" text DEFAULT 'Pending' NOT NULL,
	"due_date" text DEFAULT '' NOT NULL,
	"paid_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolio_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"client_name" text DEFAULT '' NOT NULL,
	"summary" text NOT NULL,
	"live_url" text DEFAULT '' NOT NULL,
	"demo_url" text DEFAULT '' NOT NULL,
	"image_url" text DEFAULT '' NOT NULL,
	"tech_stack" text DEFAULT '' NOT NULL,
	"delivery_year" text DEFAULT '' NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_projects_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text DEFAULT '' NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"designation" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"avatar_url" text DEFAULT '' NOT NULL,
	"social_links" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"public_email" text DEFAULT '' NOT NULL,
	"public_phone" text DEFAULT '' NOT NULL,
	"public_location" text DEFAULT '' NOT NULL,
	"show_contact_publicly" boolean DEFAULT false NOT NULL,
	"is_founder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
CREATE TABLE "project_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"requirement_code" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"normalized_email" text DEFAULT '' NOT NULL,
	"contact_number" text NOT NULL,
	"whatsapp_number" text DEFAULT '' NOT NULL,
	"project_name" text NOT NULL,
	"project_category" text NOT NULL,
	"project_description" text NOT NULL,
	"required_services" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"technologies" text DEFAULT '' NOT NULL,
	"project_features" text DEFAULT '' NOT NULL,
	"budget" text DEFAULT '' NOT NULL,
	"expected_delivery_date" text DEFAULT '' NOT NULL,
	"additional_requirements" text DEFAULT '' NOT NULL,
	"reference_files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'New' NOT NULL,
	"sheets_sync_status" text DEFAULT 'Pending' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "project_requirements_requirement_code_unique" UNIQUE("requirement_code")
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"base_price_inr" integer DEFAULT 900 NOT NULL,
	"eligible_for_free_first" boolean DEFAULT true NOT NULL,
	"deliverables" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "services_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "showcase_inquiries" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"sender_name" text NOT NULL,
	"sender_email" text NOT NULL,
	"organization" text DEFAULT '' NOT NULL,
	"message" text NOT NULL,
	"email_delivery_status" text DEFAULT 'Saved' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "showcase_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"submission_code" text DEFAULT '' NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"technologies_used" text DEFAULT '' NOT NULL,
	"display_name" text NOT NULL,
	"is_anonymous" boolean DEFAULT false NOT NULL,
	"institution_name" text DEFAULT '' NOT NULL,
	"college_name" text DEFAULT '' NOT NULL,
	"contact_email" text NOT NULL,
	"contact_number" text DEFAULT '' NOT NULL,
	"show_contact_email_publicly" boolean DEFAULT false NOT NULL,
	"author_sub" text DEFAULT '' NOT NULL,
	"linkedin_url" text DEFAULT '' NOT NULL,
	"github_url" text DEFAULT '' NOT NULL,
	"demo_url" text DEFAULT '' NOT NULL,
	"summary" text NOT NULL,
	"documentation" text DEFAULT '' NOT NULL,
	"documentation_files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"screenshots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"terms_accepted" boolean DEFAULT false NOT NULL,
	"risk_accepted" boolean DEFAULT false NOT NULL,
	"terms_version" text DEFAULT '1.0' NOT NULL,
	"moderation_status" text DEFAULT 'Approved' NOT NULL,
	"sheets_sync_status" text DEFAULT 'Pending' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "showcase_projects_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "video_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"author_sub" text NOT NULL,
	"author_name" text NOT NULL,
	"author_avatar" text DEFAULT '' NOT NULL,
	"author_linkedin_url" text DEFAULT '' NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video_likes" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"user_sub" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"youtube_url" text DEFAULT '' NOT NULL,
	"video_file_url" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"duration" text DEFAULT '' NOT NULL,
	"thumbnail_url" text DEFAULT '' NOT NULL,
	"opportunity_id" integer,
	"author_sub" text DEFAULT '' NOT NULL,
	"author_name" text DEFAULT 'IDEA BRIDGE' NOT NULL,
	"author_avatar" text DEFAULT '' NOT NULL,
	"author_linkedin_url" text DEFAULT '' NOT NULL,
	"share_count" integer DEFAULT 0 NOT NULL,
	"published_date" text DEFAULT '' NOT NULL,
	"publication_status" text DEFAULT 'Draft' NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "videos_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "visitor_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"page_path" text NOT NULL,
	"visited_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "website_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"inquiry_id" integer,
	"project_code" text NOT NULL,
	"client_name" text NOT NULL,
	"client_email" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"is_free_first_project" boolean DEFAULT false NOT NULL,
	"total_price_inr" integer DEFAULT 0 NOT NULL,
	"third_party_costs_note" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Discovery' NOT NULL,
	"target_delivery_date" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "website_projects_project_code_unique" UNIQUE("project_code")
);
--> statement-breakpoint
ALTER TABLE "community_post_comments" ADD CONSTRAINT "community_post_comments_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_post_likes" ADD CONSTRAINT "community_post_likes_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_orders" ADD CONSTRAINT "customer_orders_inquiry_id_client_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."client_inquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_category_id_opportunity_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."opportunity_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_milestones" ADD CONSTRAINT "payment_milestones_project_id_website_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."website_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "showcase_inquiries" ADD CONSTRAINT "showcase_inquiries_project_id_showcase_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."showcase_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_comments" ADD CONSTRAINT "video_comments_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_likes" ADD CONSTRAINT "video_likes_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "videos" ADD CONSTRAINT "videos_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_projects" ADD CONSTRAINT "website_projects_inquiry_id_client_inquiries_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."client_inquiries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "community_likes_post_user_idx" ON "community_post_likes" USING btree ("post_id","user_sub");--> statement-breakpoint
CREATE UNIQUE INDEX "video_likes_video_user_idx" ON "video_likes" USING btree ("video_id","user_sub");